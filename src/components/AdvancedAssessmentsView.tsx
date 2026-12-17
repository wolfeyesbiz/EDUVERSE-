import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  FileCheck2,
  Flag,
  Play,
  Send,
  Shield,
  Sparkles,
  Terminal,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/firebase.ts';
import type {
  AssessmentSubmissionItem,
  CodingExecutionResult,
  GeneratedQuestionItem,
  SandboxCapability,
} from '../types/eduverse.ts';

export function AdvancedAssessmentsView() {
  const [questions, setQuestions] = useState<GeneratedQuestionItem[]>([]);
  const [submissions, setSubmissions] = useState<AssessmentSubmissionItem[]>([]);
  const [capability, setCapability] = useState<SandboxCapability | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedQId, setSelectedQId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'all' | 'objective' | 'theory' | 'coding'>('all');

  // Objective / Theory Answer state
  const [textAnswer, setTextAnswer] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Coding IDE state
  const [codeLanguage, setCodeLanguage] = useState<'python' | 'c'>('python');
  const [codeText, setCodeText] = useState('');
  const [runningCode, setRunningCode] = useState(false);
  const [liveExecution, setLiveExecution] = useState<CodingExecutionResult | null>(null);

  // Challenge Modal/Inline state
  const [challengingSubId, setChallengingSubId] = useState<string | null>(null);
  const [challengeReason, setChallengeReason] = useState('');
  const [challenging, setChallenging] = useState(false);

  // Quick Generator & Calibration suite
  const [quickTopic, setQuickTopic] = useState('Stacks, Queues & Dynamic Programming');
  const [generatingQuick, setGeneratingQuick] = useState(false);
  const [calibrationResult, setCalibrationResult] = useState<{
    paraphraseTest: { passed: boolean; scorePercent: number };
    partialTest: { passed: boolean; scorePercent: number };
    incorrectTest: { passed: boolean; scorePercent: number };
  } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [genRes, capRes] = await Promise.all([
        api.get<{ questions: GeneratedQuestionItem[]; submissions: AssessmentSubmissionItem[] }>(
          '/assessments/generated',
        ),
        api.get<SandboxCapability>('/sandbox/capability'),
      ]);
      setQuestions(genRes.data.questions);
      setSubmissions(genRes.data.submissions);
      setCapability(capRes.data);

      if (genRes.data.questions[0] && !selectedQId) {
        selectQuestion(genRes.data.questions[0]);
      }
    } catch (err) {
      console.error('Failed to load assessments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectQuestion = (q: GeneratedQuestionItem) => {
    setSelectedQId(q.id);
    setTextAnswer('');
    setLiveExecution(null);
    if (q.questionFormat === 'coding' && q.codingSpec) {
      setCodeLanguage('python');
      setCodeText(q.codingSpec.starterCodePython);
    }
  };

  const selectedQ = questions.find((q) => q.id === selectedQId) ?? null;

  const handleLanguageChange = (lang: 'c' | 'python') => {
    setCodeLanguage(lang);
    if (selectedQ?.codingSpec) {
      setCodeText(
        lang === 'c' ? selectedQ.codingSpec.starterCodeC : selectedQ.codingSpec.starterCodePython,
      );
    }
  };

  const handleQuickGenerate = async (formats: string[]) => {
    setGeneratingQuick(true);
    try {
      const res = await api.post<{ questions: GeneratedQuestionItem[] }>('/assessments/generate', {
        topicQuery: quickTopic.trim() || 'Data Structures & Algorithms',
        formats,
        dimension: formats.includes('coding')
          ? 'practical'
          : formats.some((f) => f.startsWith('theory'))
            ? 'theoretical'
            : 'conceptual',
        count: formats.length,
      });
      await loadData();
      if (res.data.questions[0]) {
        selectQuestion(res.data.questions[0]);
      }
    } catch (err) {
      console.error('Quick generation failed:', err);
    } finally {
      setGeneratingQuick(false);
    }
  };

  const handleSubmitObjectiveOrTheory = async () => {
    if (!selectedQ || !textAnswer.trim()) return;
    setSubmitting(true);
    try {
      await api.post<{ submission: AssessmentSubmissionItem }>(
        `/assessments/generated/${selectedQ.id}/submit`,
        { answer: textAnswer.trim() },
      );
      await loadData();
    } catch (err) {
      console.error('Submission error:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunOrSubmitCode = async (mode: 'sample' | 'submit') => {
    if (!selectedQ || !codeText.trim()) return;
    setRunningCode(true);
    try {
      const res = await api.post<{
        execution: CodingExecutionResult;
        submission: AssessmentSubmissionItem | null;
      }>(`/assessments/coding/${selectedQ.id}/run`, {
        language: codeLanguage,
        code: codeText,
        mode,
      });
      setLiveExecution(res.data.execution);
      if (res.data.submission) {
        await loadData();
      }
    } catch (err) {
      console.error('Code execution failed:', err);
    } finally {
      setRunningCode(false);
    }
  };

  const handleChallengeSubmit = async (submissionId: string) => {
    if (!challengeReason.trim() || challengeReason.trim().length < 8) return;
    setChallenging(true);
    try {
      await api.post(`/assessments/submissions/${submissionId}/challenge`, {
        reason: challengeReason.trim(),
      });
      setChallengingSubId(null);
      setChallengeReason('');
      await loadData();
    } catch (err) {
      console.error('Challenge failed:', err);
    } finally {
      setChallenging(false);
    }
  };

  const handleRunCalibration = async () => {
    try {
      const res = await api.get<{
        paraphraseTest: { passed: boolean; scorePercent: number };
        partialTest: { passed: boolean; scorePercent: number };
        incorrectTest: { passed: boolean; scorePercent: number };
      }>('/assessments/calibration-test');
      setCalibrationResult(res.data);
    } catch (err) {
      console.error('Calibration suite error:', err);
    }
  };

  const filteredQuestions = questions.filter((q) => {
    if (activeTab === 'objective')
      return ['mcq', 'fill_blank', 'true_false'].includes(q.questionFormat);
    if (activeTab === 'theory')
      return ['short_answer', 'theory_5m', 'theory_8m'].includes(q.questionFormat);
    if (activeTab === 'coding') return q.questionFormat === 'coding';
    return true;
  });

  const latestSubmissionForSelected = selectedQ
    ? submissions.find((s) => s.questionId === selectedQ.id) ?? null
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header & Sandbox Capability Notice */}
      <div className="animate-win-popup flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Advanced Assessment Engine
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Objective RAG quizzes, VTU 2/5/8-mark rubric theory evaluations, and live C/Python
            coding tests connected to your Learning Twin.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRunCalibration}
          className="tactile-btn fluent-reveal px-4 py-2 rounded-2xl liquid-glass-subtle text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          Verify Rubric Calibration Suite
        </button>
      </div>

      {capability && (
        <div
          className={`animate-win-popup p-3.5 rounded-2xl border text-xs flex items-start gap-2.5 ${
            capability.isolationTier === 'dev_restricted_fallback'
              ? 'bg-amber-500/12 border-amber-500/35 text-amber-900 dark:text-amber-200'
              : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
          }`}
        >
          <Shield className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold uppercase tracking-wide mr-2">
              Coding Sandbox Tier: {capability.isolationTier.replace(/_/g, ' ')}
            </span>
            <span>{capability.isolationNote}</span>
          </div>
        </div>
      )}

      {calibrationResult && (
        <div className="animate-win-popup p-4 rounded-2xl bg-slate-950/90 border border-white/10 text-slate-100 text-xs grid sm:grid-cols-3 gap-3">
          <div>
            <p className="font-bold text-emerald-400">Paraphrase Accuracy Test</p>
            <p className="font-mono">
              {calibrationResult.paraphraseTest.passed ? 'PASS' : 'FAIL'} ·{' '}
              {calibrationResult.paraphraseTest.scorePercent}%
            </p>
          </div>
          <div>
            <p className="font-bold text-amber-400">Partial Answer Calibration</p>
            <p className="font-mono">
              {calibrationResult.partialTest.passed ? 'PASS' : 'FAIL'} ·{' '}
              {calibrationResult.partialTest.scorePercent}%
            </p>
          </div>
          <div>
            <p className="font-bold text-red-400">Incorrect / Off-Topic Rejection</p>
            <p className="font-mono">
              {calibrationResult.incorrectTest.passed ? 'PASS' : 'FAIL'} ·{' '}
              {calibrationResult.incorrectTest.scorePercent}%
            </p>
          </div>
        </div>
      )}

      {/* Quick Assessment Generator Bar */}
      <section className="animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-4 flex flex-wrap items-center gap-3">
        <Sparkles className="w-4 h-4 text-blue-600 dark:text-sky-400 shrink-0" />
        <input
          type="text"
          value={quickTopic}
          onChange={(e) => setQuickTopic(e.target.value)}
          placeholder="Topic (e.g. Stacks, Binary Trees, Kadane's DP, SQL Normalization)"
          className="flex-1 min-w-[220px] px-3.5 py-2 rounded-2xl liquid-input text-xs"
        />
        <button
          type="button"
          disabled={generatingQuick}
          onClick={() => handleQuickGenerate(['mcq'])}
          className="fluent-reveal px-3.5 py-2 rounded-xl liquid-glass-subtle text-xs font-bold text-slate-800 dark:text-slate-100 cursor-pointer"
        >
          + MCQ
        </button>
        <button
          type="button"
          disabled={generatingQuick}
          onClick={() => handleQuickGenerate(['theory_5m'])}
          className="fluent-reveal px-3.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 text-xs font-bold text-blue-700 dark:text-sky-300 border border-sky-400/25 cursor-pointer"
        >
          + 5-Mark Theory
        </button>
        <button
          type="button"
          disabled={generatingQuick}
          onClick={() => handleQuickGenerate(['theory_8m'])}
          className="fluent-reveal px-3.5 py-2 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 text-xs font-bold text-indigo-700 dark:text-indigo-300 border border-indigo-400/25 cursor-pointer"
        >
          + 8-Mark Theory
        </button>
        <button
          type="button"
          disabled={generatingQuick}
          onClick={() => handleQuickGenerate(['coding'])}
          className="tactile-btn fluent-reveal px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_6px_18px_rgba(5,150,105,0.34)] cursor-pointer"
        >
          + C/Python Coding
        </button>
      </section>

      {/* Main Split Workspace */}
      <section className="grid lg:grid-cols-12 gap-6">
        {/* Left Question Queue */}
        <div className="lg:col-span-4 animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-4 space-y-3 h-fit">
          <div className="flex flex-wrap gap-1.5 border-b border-slate-200/70 dark:border-white/10 pb-3">
            {[
              { id: 'all', label: 'All' },
              { id: 'objective', label: 'Objective' },
              { id: 'theory', label: 'Theory' },
              { id: 'coding', label: 'Coding' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`fluent-reveal px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                  activeTab === t.id
                    ? 'bg-blue-600 text-white shadow-[0_6px_16px_rgba(37,99,235,0.32)]'
                    : 'liquid-glass-subtle text-slate-600 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="h-48 animate-pulse liquid-glass-subtle rounded-2xl" />
          ) : filteredQuestions.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No assessment items yet. Use the quick buttons above or generate directly from your
              PDFs or Career Skills.
            </p>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {filteredQuestions.map((q) => {
                const sub = submissions.find((s) => s.questionId === q.id);
                const active = q.id === selectedQId;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => selectQuestion(q)}
                    className={`fluent-reveal w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer space-y-1 ${
                      active
                        ? 'bg-sky-500/14 border-sky-400/55 shadow-[0_0_18px_rgba(56,189,248,0.2)]'
                        : 'liquid-glass-subtle'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase">
                      <span className="text-blue-700 dark:text-sky-400">
                        {q.questionFormat.replace('_', ' ')} · {q.marks}M
                      </span>
                      {sub ? (
                        <span
                          className={
                            sub.isCorrect
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }
                        >
                          {sub.marksAwarded}/{sub.maxMarks} ({Math.round(sub.scorePercent)}%)
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500">Pending</span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">
                      {q.prompt}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Interactive Runner */}
        <div className="lg:col-span-8 space-y-6 animate-win-popup win-stagger-3">
          {!selectedQ ? (
            <div className="liquid-glass rounded-3xl p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Select a question on the left or generate a new 5-mark theory, MCQ, or C/Python
              coding challenge above.
            </div>
          ) : (
            <div className="liquid-glass rounded-3xl p-6 space-y-5">
              {/* Question Header */}
              <div className="space-y-2 pb-4 border-b border-slate-200/70 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-bold uppercase text-blue-700 dark:text-sky-400">
                    {selectedQ.questionFormat.replace('_', ' ')} · {selectedQ.marks} Mark(s) ·{' '}
                    {selectedQ.dimension.replace('_', ' ')}
                  </span>
                  {selectedQ.pageReferences.length > 0 && (
                    <span className="font-mono text-slate-500 dark:text-slate-400">
                      PDF Ref: Pages {selectedQ.pageReferences.join(', ')}
                    </span>
                  )}
                </div>
                <p className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-relaxed">
                  {selectedQ.prompt}
                </p>
              </div>

              {/* CODING IDE MODE */}
              {selectedQ.questionFormat === 'coding' && selectedQ.codingSpec ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex rounded-xl liquid-glass-subtle p-1 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => handleLanguageChange('python')}
                        className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                          codeLanguage === 'python'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        Python 3
                      </button>
                      <button
                        type="button"
                        onClick={() => handleLanguageChange('c')}
                        className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                          codeLanguage === 'c'
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        C (GCC)
                      </button>
                    </div>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      Limits: {selectedQ.codingSpec.timeLimitSeconds}s CPU ·{' '}
                      {selectedQ.codingSpec.memoryLimitMb}MB RAM
                    </span>
                  </div>

                  <textarea
                    rows={13}
                    value={codeText}
                    onChange={(e) => setCodeText(e.target.value)}
                    spellCheck={false}
                    className="w-full p-4 rounded-2xl bg-slate-950 text-slate-100 font-mono text-xs leading-relaxed border border-slate-800 focus:outline-none focus:border-sky-400"
                  />

                  {/* Visible Sample Test Cases */}
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {selectedQ.codingSpec.testCases
                      .filter((tc) => !tc.isHidden)
                      .map((tc, idx) => (
                        <div
                          key={tc.id}
                          className="fluent-reveal p-3 rounded-2xl liquid-glass-subtle text-[11px] font-mono space-y-1"
                        >
                          <p className="font-bold text-slate-700 dark:text-slate-200">
                            Sample Case #{idx + 1}
                          </p>
                          <p className="text-slate-600 dark:text-slate-300">
                            Input: {tc.input.replace(/\n/g, ' | ')}
                          </p>
                          <p className="text-emerald-700 dark:text-emerald-400">
                            Expected: {tc.expectedOutput}
                          </p>
                        </div>
                      ))}
                  </div>

                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={runningCode}
                      onClick={() => handleRunOrSubmitCode('sample')}
                      className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-white/10 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{runningCode ? 'Executing...' : 'Run Sample Tests'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={runningCode}
                      onClick={() => handleRunOrSubmitCode('submit')}
                      className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_8px_22px_rgba(5,150,105,0.34)] cursor-pointer"
                    >
                      <Code2 className="w-4 h-4" />
                      <span>
                        {runningCode
                          ? 'Grading All Tests...'
                          : 'Submit & Update Learning Twin (Sample + Hidden)'}
                      </span>
                    </button>
                  </div>

                  {liveExecution && (
                    <div className="p-4 rounded-2xl bg-slate-950/95 border border-white/10 text-slate-100 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-bold">
                          <Terminal className="w-4 h-4 text-emerald-400" />
                          <span>
                            {liveExecution.compiled
                              ? `Passed ${liveExecution.passedCount}/${liveExecution.totalCount} Tests (${liveExecution.runtimeMs}ms)`
                              : 'Compilation / Guardrail Error'}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400">
                          Tier: {liveExecution.isolationTier}
                        </span>
                      </div>

                      {liveExecution.compileError && (
                        <pre className="p-3 rounded-xl bg-red-950/60 text-red-200 overflow-x-auto text-[11px]">
                          {liveExecution.compileError}
                        </pre>
                      )}

                      <div className="space-y-1.5">
                        {liveExecution.testResults.map((tr, i) => (
                          <div
                            key={tr.testId}
                            className="p-2.5 rounded-xl bg-slate-900/90 border border-white/5 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2">
                              {tr.passed ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : (
                                <XCircle className="w-4 h-4 text-red-400 shrink-0" />
                              )}
                              <span className="font-mono">
                                Test #{i + 1} {tr.isHidden ? '(Hidden)' : '(Sample)'}
                              </span>
                            </div>
                            <span className="font-mono text-[11px] text-slate-300 truncate">
                              {tr.error
                                ? tr.error
                                : `Output: ${tr.actualOutput} | Expected: ${tr.expectedPreview}`}
                            </span>
                          </div>
                        ))}
                      </div>

                      {liveExecution.aiExplanation && (
                        <div className="p-3 rounded-xl bg-blue-950/50 border border-blue-800 text-blue-100">
                          <span className="font-bold text-blue-300">Post-Run Review: </span>
                          {liveExecution.aiExplanation}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* OBJECTIVE OR THEORY MODE */
                <div className="space-y-4">
                  {/* Show Rubric Preview for 2/5/8-mark Theory */}
                  {selectedQ.rubric && selectedQ.rubric.length > 0 && (
                    <div className="p-4 rounded-2xl liquid-glass-subtle space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                        <FileCheck2 className="w-4 h-4 text-blue-600 dark:text-sky-400" />
                        <span>VTU Marking Rubric ({selectedQ.marks} Marks Total)</span>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-2 text-xs">
                        {selectedQ.rubric.map((r) => (
                          <div
                            key={r.id}
                            className="p-2.5 rounded-xl liquid-glass flex justify-between gap-2"
                          >
                            <span className="text-slate-700 dark:text-slate-200">
                              {r.criterion}
                            </span>
                            <span className="font-mono-tabular font-bold text-slate-900 dark:text-white shrink-0">
                              {r.maxMarks}M
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedQ.options && selectedQ.options.length > 0 ? (
                    <div className="space-y-2">
                      {selectedQ.options.map((opt) => (
                        <label
                          key={opt.id}
                          className={`fluent-reveal flex items-center gap-3 p-3.5 rounded-2xl border cursor-pointer text-sm transition-all ${
                            textAnswer === opt.id
                              ? 'bg-sky-500/15 border-sky-400/60 font-semibold text-slate-900 dark:text-white shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                              : 'liquid-glass-subtle text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${selectedQ.id}`}
                            checked={textAnswer === opt.id}
                            onChange={() => setTextAnswer(opt.id)}
                          />
                          <span>{opt.text}</span>
                        </label>
                      ))}
                    </div>
                  ) : (
                    <textarea
                      rows={
                        selectedQ.questionFormat === 'theory_8m'
                          ? 9
                          : selectedQ.questionFormat === 'theory_5m'
                            ? 6
                            : 3
                      }
                      value={textAnswer}
                      onChange={(e) => setTextAnswer(e.target.value)}
                      placeholder={
                        selectedQ.questionFormat.startsWith('theory')
                          ? 'Write your structured VTU engineering response (definitions, algorithmic steps, trace/example, complexity). Paraphrased technical accuracy receives full credit...'
                          : 'Enter your exact answer...'
                      }
                      className="w-full p-3.5 rounded-2xl liquid-input text-sm leading-relaxed"
                    />
                  )}

                  <button
                    type="button"
                    disabled={submitting || !textAnswer.trim()}
                    onClick={handleSubmitObjectiveOrTheory}
                    className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_22px_rgba(37,99,235,0.36)] disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? 'Evaluating Evidence...' : 'Submit for Grading'}</span>
                  </button>
                </div>
              )}

              {/* Latest Evaluation Breakdown & Challenge Workflow */}
              {latestSubmissionForSelected && (
                <div className="mt-4 pt-5 border-t border-slate-200/70 dark:border-white/10 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-base text-slate-900 dark:text-white">
                          Evaluation: {latestSubmissionForSelected.marksAwarded}/
                          {latestSubmissionForSelected.maxMarks} Marks (
                          {Math.round(latestSubmissionForSelected.scorePercent)}%)
                        </span>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-lg ${
                            latestSubmissionForSelected.reviewStatus === 'requires_manual_review' ||
                            latestSubmissionForSelected.reviewStatus === 'challenged'
                              ? 'bg-amber-500/18 text-amber-900 dark:text-amber-300'
                              : latestSubmissionForSelected.reviewStatus === 'teacher_reviewed'
                                ? 'bg-indigo-500/18 text-indigo-800 dark:text-indigo-300'
                                : 'bg-emerald-500/18 text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          {latestSubmissionForSelected.reviewStatus.replace(/_/g, ' ').toUpperCase()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">
                        {latestSubmissionForSelected.feedbackSummary}
                      </p>
                      {latestSubmissionForSelected.matchedPageReferences.length > 0 && (
                        <p className="text-[11px] font-mono text-blue-700 dark:text-sky-400">
                          Supporting PDF Pages:{' '}
                          {latestSubmissionForSelected.matchedPageReferences
                            .map((p) => `p.${p}`)
                            .join(', ')}
                        </p>
                      )}
                    </div>

                    {latestSubmissionForSelected.reviewStatus === 'auto_graded' &&
                      ['short_answer', 'theory_5m', 'theory_8m'].includes(
                        latestSubmissionForSelected.submissionType,
                      ) && (
                        <button
                          type="button"
                          onClick={() => setChallengingSubId(latestSubmissionForSelected.id)}
                          className="fluent-reveal inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-500/35 bg-amber-500/12 hover:bg-amber-500/20 text-xs font-bold text-amber-900 dark:text-amber-300 cursor-pointer"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>Challenge Evaluation</span>
                        </button>
                      )}
                  </div>

                  {latestSubmissionForSelected.reviewStatus === 'requires_manual_review' && (
                    <div className="p-3 rounded-2xl bg-amber-500/12 border border-amber-500/35 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Flagged for Instructor Manual Review because source PDF excerpts did not
                        contain sufficient verifiable evidence to assign an automated score.
                      </span>
                    </div>
                  )}

                  {latestSubmissionForSelected.criterionBreakdown &&
                    latestSubmissionForSelected.criterionBreakdown.length > 0 && (
                      <div className="space-y-2">
                        {latestSubmissionForSelected.criterionBreakdown.map((cb) => (
                          <div
                            key={cb.criterionId}
                            className="p-3 rounded-2xl liquid-glass-subtle text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                          >
                            <div className="space-y-0.5">
                              <p className="font-bold text-slate-900 dark:text-white">
                                {cb.criterion}
                              </p>
                              <p className="text-slate-600 dark:text-slate-300">{cb.comment}</p>
                            </div>
                            <span className="font-mono-tabular font-bold text-slate-900 dark:text-white shrink-0">
                              {cb.awardedMarks} / {cb.maxMarks}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                  {latestSubmissionForSelected.teacherFeedback && (
                    <div className="p-3 rounded-2xl bg-indigo-500/12 border border-indigo-400/35 text-xs text-indigo-900 dark:text-indigo-200">
                      <span className="font-bold">Instructor Review Feedback: </span>
                      {latestSubmissionForSelected.teacherFeedback}
                    </div>
                  )}

                  {challengingSubId === latestSubmissionForSelected.id && (
                    <div className="p-4 rounded-2xl bg-amber-500/12 border border-amber-500/35 space-y-3">
                      <p className="text-xs font-bold text-amber-900 dark:text-amber-300">
                        Submit Grade Challenge for Instructor Review
                      </p>
                      <textarea
                        rows={2}
                        value={challengeReason}
                        onChange={(e) => setChallengeReason(e.target.value)}
                        placeholder="Explain which rubric point or paraphrased concept you demonstrated (and cite page numbers if applicable)..."
                        className="w-full px-3 py-2 rounded-xl liquid-input text-xs"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={challenging}
                          onClick={() => handleChallengeSubmit(latestSubmissionForSelected.id)}
                          className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                        >
                          {challenging ? 'Submitting...' : 'Send Challenge to Instructor'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setChallengingSubId(null)}
                          className="px-3 py-2 rounded-xl liquid-glass-subtle text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
