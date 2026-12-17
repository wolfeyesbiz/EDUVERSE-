import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { api } from '../lib/firebase.ts';
import type {
  AssessmentQuestionClient,
  EvaluatedAssessmentResult,
} from '../types/eduverse.ts';

interface AssessmentFetchPayload {
  subject: {
    id: string;
    code: string;
    name: string;
    semester: number;
  };
  attemptType: 'diagnostic' | 'reassessment';
  questions: AssessmentQuestionClient[];
}

export function AssessmentRunner() {
  const { subjectId } = useParams<{ subjectId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const attemptType = searchParams.get('type') === 'reassessment' ? 'reassessment' : 'diagnostic';

  const [payload, setPayload] = useState<AssessmentFetchPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [timings, setTimings] = useState<Record<string, number>>({});
  const questionStartRef = useRef<number>(Date.now());
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<EvaluatedAssessmentResult | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      setResult(null);
      setAnswers({});
      setCurrentIndex(0);
      try {
        const { data } = await api.get<AssessmentFetchPayload>(
          `/subjects/${subjectId}/assessment?type=${attemptType}`,
        );
        if (active) {
          setPayload(data);
          questionStartRef.current = Date.now();
        }
      } catch (err) {
        console.error('Failed to load assessment:', err);
        if (active) setError('Unable to load assessment questions.');
      } finally {
        if (active) setLoading(false);
      }
    };
    if (subjectId) load();
    return () => {
      active = false;
    };
  }, [subjectId, attemptType]);

  const recordTimeForCurrent = (qId: string) => {
    const elapsed = Math.max(1, Math.round((Date.now() - questionStartRef.current) / 1000));
    setTimings((prev) => ({ ...prev, [qId]: (prev[qId] ?? 0) + elapsed }));
    questionStartRef.current = Date.now();
  };

  const handleSelectOption = (qId: string, optionId: string) => {
    setAnswers((prev) => ({ ...prev, [qId]: optionId }));
  };

  const handleNext = () => {
    if (!payload) return;
    const currentQ = payload.questions[currentIndex];
    if (currentQ) recordTimeForCurrent(currentQ.id);
    if (currentIndex < payload.questions.length - 1) {
      setCurrentIndex((i) => i + 1);
    }
  };

  const handlePrev = () => {
    if (!payload) return;
    const currentQ = payload.questions[currentIndex];
    if (currentQ) recordTimeForCurrent(currentQ.id);
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
    }
  };

  const handleSubmit = async () => {
    if (!payload || !subjectId) return;
    const currentQ = payload.questions[currentIndex];
    const finalTimings = { ...timings };
    if (currentQ) {
      const elapsed = Math.max(1, Math.round((Date.now() - questionStartRef.current) / 1000));
      finalTimings[currentQ.id] = (finalTimings[currentQ.id] ?? 0) + elapsed;
    }

    setSubmitting(true);
    setError(null);
    try {
      const formatted = payload.questions
        .filter((q) => answers[q.id])
        .map((q) => ({
          questionId: q.id,
          selectedOptionId: answers[q.id],
          responseTimeSeconds: finalTimings[q.id] ?? 15,
        }));

      const { data } = await api.post<EvaluatedAssessmentResult>('/assessments/submit', {
        subjectId,
        attemptType,
        answers: formatted,
      });
      setResult(data);
    } catch (err) {
      console.error('Assessment submit failed:', err);
      setError('Failed to submit your responses. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="liquid-glass rounded-3xl p-8 animate-pulse h-80" />
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="p-6 rounded-2xl bg-red-500/12 border border-red-500/35 text-red-700 dark:text-red-300 text-sm">
          {error ?? 'Assessment unavailable.'}
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        {/* Diagnostic Outcome Summary */}
        <section className="animate-win-popup liquid-glass rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <p className="text-xs font-semibold text-blue-600 dark:text-sky-400">
                {payload.subject.code} ·{' '}
                {result.attemptType === 'reassessment' ? 'Reassessment Verified' : 'Diagnostic Report'}
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
                {result.scorePercent >= 80
                  ? 'Strong Conceptual Mastery'
                  : 'Foundational Gaps Identified'}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5">
                Answered <span className="font-mono-tabular font-bold">{result.correctCount}</span>{' '}
                of <span className="font-mono-tabular font-bold">{result.totalCount}</span> items
                correctly. Your Learning Twin has been updated.
              </p>
            </div>

            <div className="flex items-center gap-6">
              <div className="text-right">
                <p className="text-xs text-slate-500 dark:text-slate-400">Score</p>
                <p className="font-mono-tabular text-3xl font-extrabold text-slate-900 dark:text-white">
                  {result.scorePercent}%
                </p>
              </div>
              {result.attemptType === 'reassessment' && (
                <div className="text-right">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Mastery Delta</p>
                  <p
                    className={`font-mono-tabular text-2xl font-extrabold ${
                      result.masteryDelta >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {result.masteryDelta >= 0 ? `+${result.masteryDelta}%` : `${result.masteryDelta}%`}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/learning-twin"
              className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-[0_8px_22px_rgba(37,99,235,0.36)]"
            >
              <GitBranch className="w-4 h-4" />
              <span>View Learning Twin Graph</span>
            </Link>

            {result.remediationCount > 0 && (
              <Link
                to={`/remediation?subjectId=${payload.subject.id}`}
                className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow-[0_8px_22px_rgba(5,150,105,0.34)]"
              >
                <Sparkles className="w-4 h-4" />
                <span>Start {result.remediationCount}-Step Recovery Path</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => navigate('/path')}
              className="tactile-btn fluent-reveal px-4 py-3 rounded-2xl liquid-glass-subtle text-slate-700 dark:text-slate-200 text-sm font-semibold cursor-pointer"
            >
              Back to Learning Path
            </button>
          </div>
        </section>

        {/* Root-Cause Prerequisite & Gap Trace */}
        {result.weakConcepts.length > 0 && (
          <section className="animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-6">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
              Explainable Gap &amp; Prerequisite Trace
            </h2>
            <div className="space-y-3">
              {result.weakConcepts.map((wc) => (
                <div
                  key={wc.conceptId}
                  className="fluent-reveal p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {wc.conceptName}
                      </span>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-amber-800 dark:text-amber-300">
                      Mastery: {wc.masteryScore}%
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300 mt-1.5">{wc.gapReason}</p>
                  {wc.rootCauseConceptName && (
                    <p className="text-xs font-semibold text-red-700 dark:text-red-400 mt-2">
                      Root Prerequisite Flagged: {wc.rootCauseConceptName}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Question-by-Question Evidence */}
        <section className="animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-6">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
            Response Evidence &amp; Explanations
          </h2>
          <div className="divide-y divide-slate-200/70 dark:divide-white/10">
            {result.questionFeedback.map((fb, idx) => (
              <div key={fb.questionId} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-start gap-3">
                  {fb.isCorrect ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Item {idx + 1} · {fb.conceptName}
                    </p>
                    <p className="text-sm text-slate-800 dark:text-slate-200 mt-1">
                      {fb.explanation}
                    </p>
                    {!fb.isCorrect && fb.misconceptionSummary && (
                      <p className="text-xs text-red-700 dark:text-red-400 mt-1.5 font-medium">
                        Detected Pattern: {fb.misconceptionSummary}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  const total = payload.questions.length;
  const currentQ = payload.questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const progressPercent = total > 0 ? Math.round(((currentIndex + 1) / total) * 100) : 0;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate('/path')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Exit Assessment</span>
        </button>
        <p className="font-mono-tabular text-xs font-semibold text-slate-600 dark:text-slate-300">
          {payload.subject.code} · {attemptType === 'reassessment' ? 'Reassessment' : 'Diagnostic'}{' '}
          · Question {currentIndex + 1} of {total}
        </p>
      </div>

      {/* Liquid Glass Progress Bar */}
      <div className="w-full h-3 liquid-glass-subtle rounded-full overflow-hidden mb-6">
        <div
          className="h-full bg-emerald-500 shadow-[0_0_14px_rgba(16,185,129,0.55)] transition-all duration-300 rounded-full"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {currentQ ? (
        <div className="animate-win-popup liquid-glass rounded-3xl p-6 sm:p-8">
          <p className="text-xs font-semibold text-blue-600 dark:text-sky-400">
            Module {currentQ.moduleNumber} · {currentQ.conceptName} · {currentQ.vtuExamCycle}
          </p>
          <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white mt-2 leading-snug">
            {currentQ.prompt}
          </h1>

          {currentQ.codeOrFormula && (
            <div className="mt-4 p-3.5 rounded-2xl bg-slate-950/90 border border-white/10 text-slate-100 font-mono text-sm overflow-x-auto">
              {currentQ.codeOrFormula}
            </div>
          )}

          <div className="mt-6 space-y-3">
            {currentQ.options.map((opt, idx) => {
              const selected = answers[currentQ.id] === opt.id;
              const letter = String.fromCharCode(65 + idx);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectOption(currentQ.id, opt.id)}
                  className={`tactile-btn fluent-reveal w-full p-4 rounded-2xl border text-left flex items-start gap-3.5 cursor-pointer transition-all ${
                    selected
                      ? 'border-sky-400/70 bg-sky-500/16 shadow-[0_0_22px_rgba(56,189,248,0.22)]'
                      : 'liquid-glass-subtle'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-xl flex items-center justify-center font-mono-tabular text-xs font-bold shrink-0 ${
                      selected
                        ? 'bg-blue-600 text-white'
                        : 'liquid-glass text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="text-sm sm:text-base text-slate-800 dark:text-slate-100 font-medium leading-relaxed">
                    {opt.text}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-8 pt-5 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="px-4 py-2.5 rounded-2xl text-sm font-semibold text-slate-600 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer"
            >
              Previous
            </button>

            {currentIndex < total - 1 ? (
              <button
                type="button"
                onClick={handleNext}
                disabled={!answers[currentQ.id]}
                className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold shadow-[0_8px_22px_rgba(37,99,235,0.36)] disabled:opacity-50 cursor-pointer"
              >
                <span>Next Question</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting || answeredCount < total}
                className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold shadow-[0_8px_22px_rgba(5,150,105,0.34)] disabled:opacity-50 cursor-pointer"
              >
                <span>{submitting ? 'Analyzing Gaps...' : 'Submit & Update Learning Twin'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          No diagnostic items available for this subject.
        </p>
      )}
    </div>
  );
}
