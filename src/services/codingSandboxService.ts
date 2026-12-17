import { execFile } from 'child_process';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import type { CodingExecutionResult, CodingTestCase } from '../db/schema.ts';
import { getGeminiClient, getGeminiModel } from './aiTutorService.ts';

const execFileAsync = promisify(execFile);

export interface SandboxCapability {
  isolationTier: 'docker_container' | 'external_sandbox_api' | 'dev_restricted_fallback';
  isolationNote: string;
  dockerAvailable: boolean;
  externalUrlConfigured: boolean;
  unshareNetSupported: boolean;
}

let cachedCapability: SandboxCapability | null = null;

const getConfiguredSandboxUrl = (): string | null => {
  const raw = process.env['SANDBOX_EXECUTOR_URL']?.trim();
  if (!raw || raw.startsWith('__AISTUDIO_SECRET_')) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return raw;
    }
  } catch {
    return null;
  }
  return null;
};

export async function probeSandboxCapability(): Promise<SandboxCapability> {
  if (cachedCapability) return cachedCapability;

  const externalUrl = getConfiguredSandboxUrl();
  if (externalUrl) {
    cachedCapability = {
      isolationTier: 'external_sandbox_api',
      isolationNote: `Running inside external containerized sandbox executor (${new URL(externalUrl).host}) with zero server secrets.`,
      dockerAvailable: false,
      externalUrlConfigured: true,
      unshareNetSupported: true,
    };
    return cachedCapability;
  }

  let dockerAvailable = false;
  try {
    await execFileAsync('docker', ['info'], { timeout: 1500 });
    dockerAvailable = true;
  } catch {
    dockerAvailable = false;
  }

  if (dockerAvailable) {
    cachedCapability = {
      isolationTier: 'docker_container',
      isolationNote:
        'Running inside ephemeral rootless Docker container (--network=none, --read-only, --cap-drop=ALL, --pids-limit=32, 128MB RAM).',
      dockerAvailable: true,
      externalUrlConfigured: false,
      unshareNetSupported: true,
    };
    return cachedCapability;
  }

  let unshareNetSupported = false;
  try {
    await execFileAsync('unshare', ['--net', 'true'], { timeout: 1000, uid: 65534, gid: 65534 });
    unshareNetSupported = true;
  } catch {
    unshareNetSupported = false;
  }

  cachedCapability = {
    isolationTier: 'dev_restricted_fallback',
    isolationNote:
      'Docker daemon unavailable in preview container. Executing in restricted non-root sandbox (UID 65534 nobody, prlimit CPU/RAM/fork caps, scrubbed env, static syscall guardrails). Configure SANDBOX_EXECUTOR_URL or Docker for full container isolation in multi-tenant production.',
    dockerAvailable: false,
    externalUrlConfigured: false,
    unshareNetSupported,
  };
  return cachedCapability;
}

function checkStaticSafetyGuardrails(language: 'c' | 'python', code: string): string | null {
  if (code.length > 25000) {
    return 'Code exceeds 25KB maximum submission size.';
  }
  if (language === 'c') {
    const blocked = [
      { re: /<\s*(sys\/socket|netinet|arpa\/inet|sys\/ptrace|unistd)\.h\s*>/i, msg: 'System/network headers are blocked inside the academic sandbox.' },
      { re: /\b(system|popen|fork|vfork|execv|execl|execve|dlopen)\s*\(/i, msg: 'Process spawning and shell execution calls are blocked in the academic sandbox.' },
    ];
    for (const rule of blocked) {
      if (rule.re.test(code)) return rule.msg;
    }
  } else {
    const blocked = [
      { re: /\b(import\s+(socket|subprocess|ctypes|multiprocessing|http|urllib|ftplib)|from\s+(socket|subprocess|ctypes)\s+import)\b/i, msg: 'Network, ctypes, and subprocess modules are blocked inside the academic sandbox.' },
      { re: /\b(os\.system|os\.popen|os\.fork|os\.exec|__import__\s*\(|eval\s*\(|exec\s*\()\b/i, msg: 'Dynamic OS/exec calls are blocked inside the academic sandbox.' },
    ];
    for (const rule of blocked) {
      if (rule.re.test(code)) return rule.msg;
    }
  }
  return null;
}

async function runViaExternalSandboxApi(params: {
  url: string;
  language: 'c' | 'python';
  code: string;
  stdin: string;
  timeLimitSeconds: number;
}): Promise<{ stdout: string; stderr: string; compileError: string | null; runtimeMs: number }> {
  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), (params.timeLimitSeconds + 4) * 1000);

  try {
    const resp = await fetch(params.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        language: params.language === 'c' ? 'c' : 'python3',
        version: '*',
        files: [{ name: params.language === 'c' ? 'main.c' : 'main.py', content: params.code }],
        stdin: params.stdin,
        run_timeout: params.timeLimitSeconds * 1000,
      }),
      signal: controller.signal,
    });
    const data = (await resp.json()) as {
      compile?: { code?: number; stderr?: string; output?: string };
      run?: { code?: number; stdout?: string; stderr?: string; output?: string };
      stdout?: string;
      stderr?: string;
      compileError?: string | null;
    };

    const compileError =
      data.compile && data.compile.code !== 0
        ? data.compile.stderr || data.compile.output || 'Compilation failed.'
        : data.compileError ?? null;

    return {
      stdout: data.run?.stdout ?? data.stdout ?? '',
      stderr: data.run?.stderr ?? data.stderr ?? '',
      compileError,
      runtimeMs: Date.now() - start,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function generatePostExecutionExplanation(params: {
  language: 'c' | 'python';
  prompt: string;
  code: string;
  passedCount: number;
  totalCount: number;
  compileError: string | null;
  firstFailure: string | null;
}): Promise<string | null> {
  const ai = getGeminiClient();
  if (!ai) {
    if (params.compileError) {
      return `Compilation failed: ${params.compileError.slice(0, 220)}. Check syntax, missing semicolons, or header declarations.`;
    }
    if (params.passedCount === params.totalCount) {
      return `All ${params.totalCount} test cases passed via live execution. Verify worst-case time complexity O(N) and edge inputs.`;
    }
    return `Passed ${params.passedCount}/${params.totalCount} test cases. Check boundary handling (single-element, negative, or empty inputs).`;
  }

  try {
    const interaction = await ai.interactions.create({
      model: getGeminiModel(),
      input: [
        `Problem: ${params.prompt}`,
        `Language: ${params.language.toUpperCase()}`,
        `Execution Result: ${params.compileError ? `Compile Error: ${params.compileError}` : `Passed ${params.passedCount}/${params.totalCount}`}`,
        params.firstFailure ? `First Failure Note: ${params.firstFailure}` : '',
        `Student Code:\n${params.code.slice(0, 2500)}`,
      ]
        .filter(Boolean)
        .join('\n\n'),
      system_instruction:
        'Provide a concise 2-3 sentence post-execution code review explaining the actual compiler or test-case outcome and complexity. Never pretend unexecuted code passed.',
      store: false,
    });
    return interaction.output_text?.trim() || null;
  } catch {
    return null;
  }
}

/**
 * Executes C or Python code against sample/hidden test cases using the highest available
 * isolation tier (external containerized API -> Docker container -> non-root prlimit sandbox).
 * NEVER simulates code output with an LLM.
 */
export async function executeCodingAssessment(params: {
  language: 'c' | 'python';
  code: string;
  prompt: string;
  testCases: CodingTestCase[];
  timeLimitSeconds?: number;
  memoryLimitMb?: number;
  includeHidden?: boolean;
}): Promise<CodingExecutionResult> {
  const {
    language,
    code,
    prompt,
    testCases,
    timeLimitSeconds = 3,
    memoryLimitMb = 128,
    includeHidden = true,
  } = params;

  const capability = await probeSandboxCapability();
  const activeCases = includeHidden ? testCases : testCases.filter((t) => !t.isHidden);

  const staticViolation = checkStaticSafetyGuardrails(language, code);
  if (staticViolation) {
    return {
      language,
      isolationTier: capability.isolationTier,
      isolationNote: capability.isolationNote,
      compiled: false,
      compileError: staticViolation,
      passedCount: 0,
      totalCount: activeCases.length,
      runtimeMs: 0,
      testResults: [],
      aiExplanation: staticViolation,
    };
  }

  const startTime = Date.now();
  const testResults: CodingExecutionResult['testResults'] = [];
  let compileError: string | null = null;
  let compiled = true;

  // Tier 1: External Sandbox Execution Service (SANDBOX_EXECUTOR_URL)
  const externalUrl = getConfiguredSandboxUrl();
  if (capability.isolationTier === 'external_sandbox_api' && externalUrl) {
    const url = externalUrl;
    for (const tc of activeCases) {
      const execOut = await runViaExternalSandboxApi({
        url,
        language,
        code,
        stdin: tc.input,
        timeLimitSeconds,
      });
      if (execOut.compileError) {
        compiled = false;
        compileError = execOut.compileError;
        break;
      }
      const actual = execOut.stdout.trim();
      const expected = tc.expectedOutput.trim();
      const passed = !execOut.stderr && actual === expected;
      testResults.push({
        testId: tc.id,
        isHidden: tc.isHidden,
        passed,
        inputPreview: tc.isHidden ? '[Hidden Input]' : tc.input,
        expectedPreview: tc.isHidden ? '[Hidden Expected]' : expected,
        actualOutput: tc.isHidden ? (passed ? '[Matched]' : '[Mismatch]') : actual,
        error: execOut.stderr || null,
      });
    }
  } else {
    // Tier 2 (Docker) or Tier 3 (Non-Root UID 65534 + prlimit + stripped env)
    const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'eduverse-exec-'));
    try {
      await fs.chown(workDir, 65534, 65534).catch(() => undefined);
      await fs.chmod(workDir, 0o700);
      const srcFile = path.join(workDir, language === 'c' ? 'main.c' : 'main.py');
      const binFile = path.join(workDir, 'main.out');
      await fs.writeFile(srcFile, code, { encoding: 'utf8', mode: 0o644 });
      await fs.chown(srcFile, 65534, 65534).catch(() => undefined);

      const cleanEnv = {
        PATH: '/usr/bin:/bin',
        HOME: workDir,
        TMPDIR: workDir,
      };

      // Compile C inside sandbox constraints before running tests
      if (language === 'c') {
        try {
          if (capability.isolationTier === 'docker_container') {
            await execFileAsync(
              'docker',
              [
                'run',
                '--rm',
                '--network=none',
                '--cap-drop=ALL',
                '--security-opt=no-new-privileges',
                `--memory=${memoryLimitMb}m`,
                '--cpus=0.5',
                '--pids-limit=32',
                '--user=65534:65534',
                '-v',
                `${workDir}:/work`,
                '-w',
                '/work',
                'eduverse-sandbox:latest',
                'gcc',
                '-O2',
                '-Wall',
                'main.c',
                '-o',
                'main.out',
                '-lm',
              ],
              { timeout: 6000, env: cleanEnv },
            );
          } else {
            await execFileAsync(
              'prlimit',
              [
                '--cpu=5',
                '--as=536870912',
                '--fsize=8388608',
                'gcc',
                '-O2',
                '-Wall',
                srcFile,
                '-o',
                binFile,
                '-lm',
              ],
              { cwd: workDir, timeout: 6000, env: cleanEnv, uid: 65534, gid: 65534 },
            );
          }
        } catch (compErr: unknown) {
          compiled = false;
          const errObj = compErr as { stderr?: string; message?: string };
          compileError = (errObj.stderr || errObj.message || 'C compilation failed.').slice(0, 1200);
        }
      }

      if (compiled) {
        for (const tc of activeCases) {
          const stdinPath = path.join(workDir, `in-${tc.id}.txt`);
          await fs.writeFile(stdinPath, tc.input, { encoding: 'utf8', mode: 0o644 });

          try {
            let stdout = '';
            let stderr = '';

            if (capability.isolationTier === 'docker_container') {
              const cmd = language === 'c' ? ['./main.out'] : ['python3', '-I', '-S', 'main.py'];
              const res = await execFileAsync(
                'docker',
                [
                  'run',
                  '--rm',
                  '-i',
                  '--network=none',
                  '--read-only',
                  '--cap-drop=ALL',
                  '--security-opt=no-new-privileges',
                  '--pids-limit=32',
                  `--memory=${memoryLimitMb}m`,
                  '--cpus=0.5',
                  '--user=65534:65534',
                  '-v',
                  `${workDir}:/work:ro`,
                  '-w',
                  '/work',
                  'eduverse-sandbox:latest',
                  'timeout',
                  '-k',
                  '1s',
                  `${timeLimitSeconds}s`,
                  ...cmd,
                ],
                { timeout: (timeLimitSeconds + 3) * 1000, env: cleanEnv },
              );
              stdout = res.stdout;
              stderr = res.stderr;
            } else {
              const execArgs =
                language === 'c'
                  ? [binFile]
                  : ['python3', '-I', 'main.py'];
              const prlimitArgs = [
                `--cpu=${timeLimitSeconds}`,
                `--as=${memoryLimitMb * 1024 * 1024}`,
                '--fsize=1048576',
                '--nproc=16',
                'timeout',
                '-k',
                '1s',
                `${timeLimitSeconds}s`,
                ...(capability.unshareNetSupported ? ['unshare', '--net'] : []),
                ...execArgs,
              ];

              const res = await new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
                const child = execFile(
                  'prlimit',
                  prlimitArgs,
                  {
                    cwd: workDir,
                    timeout: (timeLimitSeconds + 2) * 1000,
                    maxBuffer: 256 * 1024,
                    env: cleanEnv,
                    uid: 65534,
                    gid: 65534,
                  },
                  (error, out, errOut) => {
                    if (error) {
                      reject(Object.assign(error, { stdout: out, stderr: errOut }));
                    } else {
                      resolve({ stdout: out, stderr: errOut });
                    }
                  },
                );
                if (child.stdin) {
                  child.stdin.write(tc.input);
                  child.stdin.end();
                }
              });

              stdout = res.stdout;
              stderr = res.stderr;
            }

            const actual = stdout.trim();
            const expected = tc.expectedOutput.trim();
            const passed = actual === expected;
            testResults.push({
              testId: tc.id,
              isHidden: tc.isHidden,
              passed,
              inputPreview: tc.isHidden ? '[Hidden Input]' : tc.input,
              expectedPreview: tc.isHidden ? '[Hidden Expected]' : expected,
              actualOutput: tc.isHidden ? (passed ? '[Matched]' : '[Mismatch]') : actual,
              error: stderr ? stderr.slice(0, 400) : null,
            });
          } catch (runErr: unknown) {
            const errObj = runErr as { stderr?: string; message?: string; killed?: boolean };
            const msg = errObj.killed
              ? `Time Limit Exceeded (${timeLimitSeconds}s)`
              : (errObj.stderr || errObj.message || 'Runtime Error').slice(0, 400);
            testResults.push({
              testId: tc.id,
              isHidden: tc.isHidden,
              passed: false,
              inputPreview: tc.isHidden ? '[Hidden Input]' : tc.input,
              expectedPreview: tc.isHidden ? '[Hidden Expected]' : tc.expectedOutput.trim(),
              actualOutput: '',
              error: msg,
            });
          }
        }
      }
    } finally {
      await fs.rm(workDir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  const passedCount = testResults.filter((t) => t.passed).length;
  const runtimeMs = Date.now() - startTime;
  const firstFailed = testResults.find((t) => !t.passed);
  const firstFailure = firstFailed
    ? firstFailed.error || `Expected "${firstFailed.expectedPreview}", got "${firstFailed.actualOutput}"`
    : null;

  const aiExplanation = await generatePostExecutionExplanation({
    language,
    prompt,
    code,
    passedCount,
    totalCount: activeCases.length,
    compileError,
    firstFailure,
  });

  return {
    language,
    isolationTier: capability.isolationTier,
    isolationNote: capability.isolationNote,
    compiled,
    compileError,
    passedCount,
    totalCount: activeCases.length,
    runtimeMs,
    testResults,
    aiExplanation,
  };
}
