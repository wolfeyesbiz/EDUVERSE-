import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  PlayCircle,
  RefreshCw,
  Send,
  Sparkles,
} from 'lucide-react';
import { api } from '../lib/firebase.ts';
import type {
  LearningResourceItem,
  LearningTwinNodeData,
  LearningTwinPayload,
  RemediationStepItem,
} from '../types/eduverse.ts';

interface TutorResponse {
  explanation: string;
  keyTakeaway: string;
  workedExample: string;
  checkQuestion: string;
  source: 'gemini' | 'deterministic-fallback';
}

export function RemediationStudio() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const targetConceptId = searchParams.get('conceptId');
  const targetSubjectId = searchParams.get('subjectId');

  const [twin, setTwin] = useState<LearningTwinPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeConceptId, setActiveConceptId] = useState<string | null>(null);

  // Practice exercise state
  const [selectedPracticeOpt, setSelectedPracticeOpt] = useState<string>('');
  const [practiceResult, setPracticeResult] = useState<{
    isCorrect: boolean;
    explanation: string;
    misconceptionSummary: string | null;
  } | null>(null);
  const [checkingPractice, setCheckingPractice] = useState(false);

  // AI Tutor state
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [tutorLoading, setTutorLoading] = useState(false);
  const [tutorAnswer, setTutorAnswer] = useState<TutorResponse | null>(null);
  const [tutorError, setTutorError] = useState<string | null>(null);

  const loadTwin = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get<LearningTwinPayload>('/learning-twin');
      setTwin(data);

      if (targetConceptId && data.nodes.some((n) => n.id === targetConceptId)) {
        setActiveConceptId(targetConceptId);
      } else if (targetSubjectId) {
        const matchStep = data.remediationPath.find((s) => s.subjectId === targetSubjectId);
        const matchNode = data.nodes.find((n) => n.subjectId === targetSubjectId);
        setActiveConceptId(matchStep?.conceptId ?? matchNode?.id ?? null);
      } else {
        const firstStep = data.remediationPath[0];
        setActiveConceptId(firstStep?.conceptId ?? data.nodes[0]?.id ?? null);
      }
    } catch (err) {
      console.error('Failed to load remediation workspace:', err);
      setError('Unable to load your remediation workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTwin();
  }, [targetConceptId, targetSubjectId]);

  const activeStep: RemediationStepItem | null = useMemo(() => {
    if (!twin || !activeConceptId) return null;
    return twin.remediationPath.find((s) => s.conceptId === activeConceptId) ?? null;
  }, [twin, activeConceptId]);

  const activeConcept: LearningTwinNodeData | null = useMemo(() => {
    if (!twin || !activeConceptId) return null;
    return twin.nodes.find((n) => n.id === activeConceptId) ?? null;
  }, [twin, activeConceptId]);

  const activeResource: LearningResourceItem | null = useMemo(() => {
    if (activeStep?.resources?.[0]) return activeStep.resources[0];
    if (!twin || !activeConceptId) return null;
    return twin.resources.find((r) => r.conceptId === activeConceptId) ?? null;
  }, [twin, activeStep, activeConceptId]);

  const activePractice = activeStep?.practiceQuestions?.[0] ?? null;

  const handleSelectConcept = (cid: string) => {
    setActiveConceptId(cid);
    setSelectedPracticeOpt('');
    setPracticeResult(null);
    setTutorAnswer(null);
    setTutorError(null);
  };

  const handleMarkWatched = async () => {
    if (!activeStep) return;
    try {
      await api.post(`/remediation/${activeStep.id}/progress`, {
        watchedVideo: !activeStep.watchedVideo,
      });
      await loadTwin();
    } catch (err) {
      console.error('Failed to mark lesson watched:', err);
    }
  };

  const handleCheckPractice = async () => {
    if (!activePractice || !selectedPracticeOpt) return;
    setCheckingPractice(true);
    try {
      const { data } = await api.post<{
        isCorrect: boolean;
        explanation: string;
        misconceptionSummary: string | null;
      }>('/practice/check', {
        questionId: activePractice.id,
        selectedOptionId: selectedPracticeOpt,
        stepId: activeStep?.id,
      });
      setPracticeResult(data);
      if (data.isCorrect && activeStep) {
        await loadTwin();
      }
    } catch (err) {
      console.error('Practice verification failed:', err);
    } finally {
      setCheckingPractice(false);
    }
  };

  const handleAskTutor = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeConcept || !tutorQuestion.trim()) return;
    setTutorLoading(true);
    setTutorError(null);
    try {
      const { data } = await api.post<TutorResponse>('/tutor/explain', {
        conceptId: activeConcept.id,
        question: tutorQuestion.trim(),
      });
      setTutorAnswer(data);
    } catch (err) {
      console.error('AI tutor request failed:', err);
      setTutorError('Could not fetch explanation. Please try again.');
    } finally {
      setTutorLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="h-96 rounded-3xl liquid-glass animate-pulse" />
      </div>
    );
  }

  if (error || !twin) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="p-6 rounded-2xl bg-red-500/12 border border-red-500/35 text-sm text-red-700 dark:text-red-300">
          {error ?? 'Remediation data unavailable.'}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="animate-win-popup flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Personalized Remediation &amp; AI Study Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Work through missing prerequisites first, watch curated lessons, verify understanding,
            and take a reassessment.
          </p>
        </div>

        {activeConcept && (
          <button
            type="button"
            onClick={() => navigate(`/assessment/${activeConcept.subjectId}?type=reassessment`)}
            className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_8px_22px_rgba(5,150,105,0.34)] cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Take {activeConcept.subjectCode} Reassessment</span>
          </button>
        )}
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Queue: Ordered Remediation Path or Subject Concept Explorer */}
        <aside className="lg:col-span-4 animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-5 space-y-4">
          <div>
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              {twin.remediationPath.length > 0
                ? 'Recommended Recovery Pathway'
                : 'VTU Concept Library'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {twin.remediationPath.length > 0
                ? 'Ordered with root-cause prerequisites first'
                : 'Complete a diagnostic to auto-generate a recovery queue, or study any concept below'}
            </p>
          </div>

          {twin.remediationPath.length > 0 ? (
            <div className="space-y-2.5">
              {twin.remediationPath.map((step) => {
                const isSelected = step.conceptId === activeConceptId;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => handleSelectConcept(step.conceptId)}
                    className={`fluent-reveal w-full text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500/14 border-sky-400/60 shadow-[0_0_18px_rgba(56,189,248,0.2)]'
                        : 'liquid-glass-subtle'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                      <span className="font-bold text-blue-700 dark:text-sky-400">
                        Step 0{step.priorityOrder} · {step.concept?.subjectCode}
                      </span>
                      {step.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Done
                        </span>
                      ) : step.isPrerequisiteGap ? (
                        <span className="text-red-700 dark:text-red-400 font-semibold">
                          Prerequisite
                        </span>
                      ) : (
                        <span className="text-amber-700 dark:text-amber-400 font-semibold">
                          Target Gap
                        </span>
                      )}
                    </div>
                    <p className="font-semibold text-sm text-slate-900 dark:text-white mt-1">
                      {step.concept?.conceptName}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
              {twin.nodes.map((node) => {
                const isSelected = node.id === activeConceptId;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => handleSelectConcept(node.id)}
                    className={`fluent-reveal w-full text-left p-3 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500/14 border-sky-400/60 shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                        : 'liquid-glass-subtle'
                    }`}
                  >
                    <p className="font-mono-tabular text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      {node.subjectCode} · Sem {node.semester}
                    </p>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                      {node.conceptName}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Main Remediation & AI Tutor Studio */}
        <section className="lg:col-span-8 space-y-6">
          {activeConcept ? (
            <>
              {/* 01. Concept Refresher & Gap Context */}
              <div className="animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono-tabular text-xs font-semibold text-blue-600 dark:text-sky-400">
                      {activeConcept.subjectCode} · {activeConcept.subjectName} · Module{' '}
                      {activeConcept.moduleNumber}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white mt-1">
                      {activeConcept.conceptName}
                    </h2>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500 dark:text-slate-400">Mastery Estimate</p>
                    <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                      {activeConcept.masteryScore !== null ? `${activeConcept.masteryScore}%` : '—'}
                    </p>
                  </div>
                </div>

                {activeStep && (
                  <div className="p-4 rounded-2xl bg-amber-500/12 border border-amber-500/35 text-sm text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Why this step is recommended: </span>
                      {activeStep.reason}
                    </div>
                  </div>
                )}

                <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeConcept.refresherSummary}
                </p>

                {activeConcept.keyFormula && (
                  <div className="p-3.5 rounded-2xl bg-slate-950/90 border border-white/10 text-slate-100 font-mono text-sm overflow-x-auto">
                    {activeConcept.keyFormula}
                  </div>
                )}
              </div>

              {/* 02. Recommended YouTube Video Lesson */}
              {activeResource && (
                <div className="animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        Recommended Lesson · {activeResource.provider} ·{' '}
                        {activeResource.durationMinutes} min
                      </p>
                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                        {activeResource.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={activeResource.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="fluent-reveal inline-flex items-center gap-1.5 px-3 py-2 rounded-xl liquid-glass-subtle text-slate-700 dark:text-slate-200 text-xs font-semibold"
                      >
                        <span>Watch on YouTube</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>

                      {activeStep && (
                        <button
                          type="button"
                          onClick={handleMarkWatched}
                          className={`tactile-btn fluent-reveal inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer ${
                            activeStep.watchedVideo
                              ? 'bg-emerald-600 shadow-[0_6px_18px_rgba(5,150,105,0.34)]'
                              : 'bg-blue-600 shadow-[0_6px_18px_rgba(37,99,235,0.34)]'
                          }`}
                        >
                          <PlayCircle className="w-3.5 h-3.5" />
                          <span>
                            {activeStep.watchedVideo ? 'Lesson Completed' : 'Mark Watched'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {activeResource.youtubeVideoId && (
                    <div className="aspect-video w-full rounded-2xl overflow-hidden border border-white/15 bg-slate-950">
                      <iframe
                        className="w-full h-full"
                        src={`https://www.youtube.com/embed/${activeResource.youtubeVideoId}`}
                        title={activeResource.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  )}

                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {activeResource.summary}
                  </p>
                </div>
              )}

              {/* 03. Targeted Practice Exercise */}
              {activePractice && (
                <div className="animate-win-popup win-stagger-3 liquid-glass rounded-3xl p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      Targeted Practice Check
                    </h3>
                    {activeStep?.completedPractice && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-4 h-4" /> Verified
                      </span>
                    )}
                  </div>

                  <p className="text-sm font-medium text-slate-800 dark:text-slate-100">
                    {activePractice.prompt}
                  </p>

                  {activePractice.codeOrFormula && (
                    <div className="p-3 rounded-2xl bg-slate-950/85 border border-white/10 font-mono text-xs text-slate-100">
                      {activePractice.codeOrFormula}
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {activePractice.options.map((opt, idx) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedPracticeOpt(opt.id);
                          setPracticeResult(null);
                        }}
                        className={`fluent-reveal w-full p-3.5 rounded-2xl border text-left text-sm flex items-start gap-3 cursor-pointer transition-all ${
                          selectedPracticeOpt === opt.id
                            ? 'border-sky-400/70 bg-sky-500/15 shadow-[0_0_16px_rgba(56,189,248,0.2)]'
                            : 'liquid-glass-subtle'
                        }`}
                      >
                        <span className="font-mono-tabular text-xs font-bold text-slate-600 dark:text-slate-400 mt-0.5">
                          {String.fromCharCode(65 + idx)}.
                        </span>
                        <span className="text-slate-800 dark:text-slate-100">{opt.text}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleCheckPractice}
                      disabled={!selectedPracticeOpt || checkingPractice}
                      className="tactile-btn fluent-reveal px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(37,99,235,0.34)] disabled:opacity-50 cursor-pointer"
                    >
                      {checkingPractice ? 'Checking...' : 'Verify Answer'}
                    </button>
                  </div>

                  {practiceResult && (
                    <div
                      className={`p-4 rounded-2xl border text-sm ${
                        practiceResult.isCorrect
                          ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
                          : 'bg-red-500/12 border-red-500/35 text-red-900 dark:text-red-200'
                      }`}
                    >
                      <p className="font-bold">
                        {practiceResult.isCorrect ? 'Correct!' : 'Not quite right'}
                      </p>
                      <p className="mt-1">{practiceResult.explanation}</p>
                      {practiceResult.misconceptionSummary && (
                        <p className="mt-1.5 text-xs font-semibold">
                          Watch out for: {practiceResult.misconceptionSummary}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* 04. AI Study Assistant */}
              <div className="animate-win-popup win-stagger-4 liquid-glass rounded-3xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-blue-600 dark:text-sky-400" />
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    AI Conceptual Tutor
                  </h3>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Ask why a step works, request a VTU-style worked example, or clarify a formula
                  for <span className="font-semibold">{activeConcept.conceptName}</span>.
                </p>

                <form onSubmit={handleAskTutor} className="flex gap-2.5">
                  <input
                    type="text"
                    value={tutorQuestion}
                    onChange={(e) => setTutorQuestion(e.target.value)}
                    placeholder={`Ask about ${activeConcept.conceptName}...`}
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
                  />
                  <button
                    type="submit"
                    disabled={tutorLoading || !tutorQuestion.trim()}
                    className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_18px_rgba(37,99,235,0.34)] disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{tutorLoading ? 'Thinking...' : 'Ask Tutor'}</span>
                  </button>
                </form>

                <div className="flex flex-wrap gap-2">
                  {[
                    `Give me a step-by-step VTU exam example for ${activeConcept.conceptName}`,
                    `Why do students commonly make mistakes here?`,
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setTutorQuestion(prompt)}
                      className="text-xs text-blue-600 dark:text-sky-400 hover:underline cursor-pointer"
                    >
                      Try: &ldquo;{prompt}&rdquo;
                    </button>
                  ))}
                </div>

                {tutorError && (
                  <p className="text-xs text-red-600 dark:text-red-400 font-medium">{tutorError}</p>
                )}

                {tutorAnswer && (
                  <div className="p-5 rounded-2xl liquid-glass-subtle space-y-3 text-sm">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-blue-700 dark:text-sky-400">
                        Structured Explanation
                      </span>
                      <span>
                        {tutorAnswer.source === 'gemini'
                          ? 'AI Tutor'
                          : 'Offline Curriculum Guide'}
                      </span>
                    </div>
                    <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                      {tutorAnswer.explanation}
                    </p>
                    <div className="p-3 rounded-xl liquid-glass">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Key Takeaway
                      </p>
                      <p className="text-slate-800 dark:text-slate-100 mt-0.5">
                        {tutorAnswer.keyTakeaway}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl liquid-glass">
                      <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        Worked Example
                      </p>
                      <p className="text-slate-800 dark:text-slate-100 mt-0.5 whitespace-pre-line">
                        {tutorAnswer.workedExample}
                      </p>
                    </div>
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                      Self-Check: {tutorAnswer.checkQuestion}
                    </p>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="liquid-glass rounded-3xl p-8 text-center">
              <BookOpen className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <p className="font-display font-bold text-slate-800 dark:text-white">
                Select a concept to study
              </p>
              <Link
                to="/path"
                className="inline-block mt-3 text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline"
              >
                Go to Learning Path →
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
