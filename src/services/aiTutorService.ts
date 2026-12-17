import { GoogleGenAI } from '@google/genai';

export interface TutorExplanationResponse {
  explanation: string;
  keyTakeaway: string;
  workedExample: string;
  checkQuestion: string;
  source: 'gemini' | 'deterministic-fallback';
}

export const getGeminiModel = (): string => {
  const configured = process.env['GEMINI_MODEL']?.trim();
  if (!configured || configured.startsWith('__AISTUDIO_SECRET_') || configured === 'MY_GEMINI_MODEL') {
    return 'gemini-4-hydrogen';
  }
  return configured;
};

export const getGeminiClient = (): GoogleGenAI | null => {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
};

export async function generateConceptExplanation(params: {
  conceptName: string;
  subjectName: string;
  subjectCode: string;
  refresherSummary: string;
  keyFormula: string | null;
  gapReason: string | null;
  studentQuestion: string;
}): Promise<TutorExplanationResponse> {
  const ai = getGeminiClient();

  if (ai) {
    try {
      const prompt = [
        `Student Course: ${params.subjectCode} — ${params.subjectName} (VTU B.E. Engineering)`,
        `Target Concept: ${params.conceptName}`,
        `Core Formula/Invariant: ${params.keyFormula ?? 'N/A'}`,
        `Diagnostic Evidence: ${params.gapReason ?? 'Student requested conceptual clarification.'}`,
        `Student Question: ${params.studentQuestion}`,
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: getGeminiModel(),
        input: prompt,
        system_instruction:
          'You are an engineering tutor for VTU B.E. students. Be concise, crystal-clear, and strictly grounded in observable mathematical or computer science steps. Never claim to analyze emotions or personality. Provide a clear explanation, a 1-sentence key takeaway, a short concrete worked example, and a quick self-check prompt.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              explanation: { type: 'string' },
              keyTakeaway: { type: 'string' },
              workedExample: { type: 'string' },
              checkQuestion: { type: 'string' },
            },
            required: ['explanation', 'keyTakeaway', 'workedExample', 'checkQuestion'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (rawText) {
        const parsed = JSON.parse(rawText) as Omit<TutorExplanationResponse, 'source'>;
        return {
          ...parsed,
          source: 'gemini',
        };
      }
    } catch (error) {
      console.warn('Gemini tutor fallback triggered:', error);
    }
  }

  // Deterministic graceful fallback when Gemini API key is unset or unavailable
  return {
    explanation: `${params.refresherSummary} ${params.gapReason ? `Diagnostic note: ${params.gapReason}` : ''}`.trim(),
    keyTakeaway: params.keyFormula
      ? `Anchor every step on the invariant: ${params.keyFormula}.`
      : `Verify boundary conditions and prerequisite steps before solving ${params.conceptName}.`,
    workedExample: `For ${params.subjectCode} (${params.conceptName}), start by writing down the given inputs, verify the prerequisite rule (${params.keyFormula ?? 'core definition'}), and trace one small concrete case before generalizing.`,
    checkQuestion: `In your own words, what condition must hold before applying ${params.conceptName}?`,
    source: 'deterministic-fallback',
  };
}
