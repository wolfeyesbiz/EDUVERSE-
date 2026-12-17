import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  GitBranch,
  Map as MapIcon,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../lib/firebase.ts';
import type { EduverseUser, StudentOverviewPayload } from '../types/eduverse.ts';

interface StudentOverviewProps {
  user: EduverseUser;
}

export function StudentOverview({ user }: StudentOverviewProps) {
  const [data, setData] = useState<StudentOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<StudentOverviewPayload>('/overview');
      setData(res.data);
    } catch (err) {
      console.error('Overview load error:', err);
      setError('Unable to load your workspace overview right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid md:grid-cols-3 gap-5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-36 rounded-3xl liquid-glass animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="liquid-glass rounded-3xl p-6 flex flex-wrap items-center justify-between gap-4 border-red-500/35">
          <p className="text-sm text-red-700 dark:text-red-300 font-medium">{error}</p>
          <button
            type="button"
            onClick={loadOverview}
            className="tactile-btn fluent-reveal px-4 py-2 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const academic = data?.academicSummary;
  const careerGoal = data?.careerSummary.activeGoal;
  const readiness = data?.careerSummary.readinessSummary;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <section className="fluent-reveal animate-win-popup liquid-glass rounded-3xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">
            Unified Student Workspace · {user.department}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Welcome back, {user.name.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            EDUVERSE connects your VTU coursework, uploaded PDF study notes, and career skill
            requirements into one evidence-based Learning Twin.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5 shrink-0">
          <Link
            to="/career"
            className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_22px_rgba(37,99,235,0.36)]"
          >
            <Briefcase className="w-4 h-4" />
            <span>{careerGoal ? 'Career Dashboard' : 'Set Career Goal'}</span>
          </Link>
          <Link
            to="/study-materials"
            className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_8px_22px_rgba(5,150,105,0.34)]"
          >
            <FileText className="w-4 h-4" />
            <span>Upload Study PDF</span>
          </Link>
        </div>
      </section>

      {/* Core Metric Strip */}
      <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="fluent-reveal animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-5 space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>VTU Academic Mastery</span>
            <BookOpen className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          </div>
          <p className="font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
            {academic?.avgAcademicMastery !== null && academic?.avgAcademicMastery !== undefined
              ? `${academic.avgAcademicMastery}%`
              : 'Not Assessed'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {academic?.assessedConcepts ?? 0} assessed concept(s) · {academic?.openAcademicGaps ?? 0} gap(s)
          </p>
        </div>

        <div className="fluent-reveal animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-5 space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Career Skill Readiness</span>
            <Briefcase className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          </div>
          <p className="font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
            {readiness?.skillReadinessScore !== null && readiness?.skillReadinessScore !== undefined
              ? `${readiness.skillReadinessScore}%`
              : careerGoal
                ? 'Needs Baseline'
                : 'No Goal Set'}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {careerGoal
              ? `${careerGoal.company} · ${careerGoal.role} (${readiness?.assessedSkillsCount ?? 0}/${readiness?.totalSkillsCount ?? 0} skills assessed)`
              : 'Configure target company & role'}
          </p>
        </div>

        <div className="fluent-reveal animate-win-popup win-stagger-3 liquid-glass rounded-3xl p-5 space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Indexed Study PDFs</span>
            <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
            {data?.studyMaterials.length ?? 0}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Private pgvector (768-d) notes</p>
        </div>

        <div className="fluent-reveal animate-win-popup win-stagger-4 liquid-glass rounded-3xl p-5 space-y-2">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-semibold">
            <span>Evaluated Submissions</span>
            <ClipboardCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white">
            {data?.recentSubmissions.length ?? 0}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">MCQ, 5/8-mark Theory & C/Python runs</p>
        </div>
      </section>

      {/* Priority Next Steps & Recent Evidence */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapIcon className="w-5 h-5 text-blue-600 dark:text-sky-400" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Priority Unified Roadmap
              </h2>
            </div>
            <Link
              to="/roadmap"
              className="text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline"
            >
              View Full Roadmap
            </Link>
          </div>

          {!data?.nextSteps || data.nextSteps.length === 0 ? (
            <div className="p-6 rounded-2xl liquid-glass-subtle text-sm text-slate-600 dark:text-slate-300 space-y-3">
              <p>
                Start by choosing a VTU subject diagnostic, setting your target career role, or
                uploading your semester PDF notes to populate personalized priority steps.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/path"
                  className="fluent-reveal px-3.5 py-2 rounded-xl liquid-glass-subtle text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  Open VTU Subjects
                </Link>
                <Link
                  to="/career"
                  className="fluent-reveal px-3.5 py-2 rounded-xl liquid-glass-subtle text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  Setup Career Goal
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {data.nextSteps.map((step) => (
                <div
                  key={step.id}
                  className="fluent-reveal p-4 rounded-2xl liquid-glass-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tabular text-xs font-bold text-blue-700 dark:text-sky-400">
                        #{step.order}
                      </span>
                      <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {step.title}
                      </p>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{step.reason}</p>
                  </div>
                  <Link
                    to={step.actionRoute}
                    className="tactile-btn fluent-reveal inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl liquid-glass text-xs font-bold text-slate-800 dark:text-white shrink-0"
                  >
                    <span>Start</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 animate-win-popup win-stagger-3 liquid-glass rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Recent Assessment Evidence
              </h2>
            </div>
            <Link
              to="/assessments"
              className="text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline"
            >
              Assessments Hub
            </Link>
          </div>

          {!data?.recentSubmissions || data.recentSubmissions.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              No Phase 2 theory, coding, or RAG quiz submissions yet. Generate questions from your
              uploaded PDFs or Career Intelligence skills to start collecting evidence.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.recentSubmissions.map((sub) => (
                <div
                  key={sub.id}
                  className="fluent-reveal p-3.5 rounded-2xl liquid-glass-subtle flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      {sub.isCorrect ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      )}
                      <span className="font-bold text-slate-900 dark:text-white uppercase">
                        {sub.submissionType.replace('_', ' ')}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-slate-500 dark:text-slate-400 capitalize">
                        {sub.dimension.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 truncate">{sub.feedbackSummary}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-tabular font-bold text-slate-900 dark:text-white">
                      {sub.marksAwarded}/{sub.maxMarks}
                    </p>
                    <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                      {Math.round(sub.scorePercent)}%
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
