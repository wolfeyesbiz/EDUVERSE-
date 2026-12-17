import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Compass,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/firebase.ts';
import type { CareerGoalItem, UnifiedRoadmapStep } from '../types/eduverse.ts';

export function LearningRoadmapView() {
  const [activeGoal, setActiveGoal] = useState<CareerGoalItem | null>(null);
  const [steps, setSteps] = useState<UnifiedRoadmapStep[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ activeGoal: CareerGoalItem | null; steps: UnifiedRoadmapStep[] }>('/roadmap')
      .then((res) => {
        setActiveGoal(res.data.activeGoal);
        setSteps(res.data.steps);
      })
      .catch((err) => console.error('Failed to load roadmap:', err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <div className="h-72 rounded-3xl liquid-glass animate-pulse" />
      </div>
    );
  }

  const getStatusBadge = (status: UnifiedRoadmapStep['masteryStatus']) => {
    switch (status) {
      case 'Demonstrated Mastery':
      case 'Confirmed Evidence':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 rounded-lg">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{status}</span>
          </span>
        );
      case 'Suspected Gap':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-700 dark:text-red-300 bg-red-500/15 border border-red-500/30 px-2.5 py-0.5 rounded-lg">
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{status}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 rounded-lg">
            <HelpCircle className="w-3.5 h-3.5" />
            <span>{status}</span>
          </span>
        );
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="animate-win-popup flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Unified Prerequisite-Safe Learning Roadmap
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Connects VTU academic foundations, study materials, and{' '}
            {activeGoal ? `${activeGoal.company} — ${activeGoal.role}` : 'career target'}{' '}
            priorities. Reading notes prepares you for reassessment—only verified evaluations raise
            mastery.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 liquid-glass-subtle px-3.5 py-2 rounded-2xl">
          <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-sky-400" />
          <span>Evidence-Only Mastery Lock</span>
        </div>
      </div>

      {steps.length === 0 ? (
        <div className="fluent-reveal animate-win-popup liquid-glass rounded-3xl p-10 text-center space-y-4">
          <Compass className="w-10 h-10 text-blue-600 dark:text-sky-400 mx-auto" />
          <p className="text-base font-bold text-slate-900 dark:text-white">
            Your Unified Learning Roadmap is Ready to Build
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-lg mx-auto">
            Complete a VTU diagnostic or configure your target career role in Career Intelligence to
            generate a dependency-ordered roadmap.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              to="/career"
              className="tactile-btn fluent-reveal px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(37,99,235,0.35)]"
            >
              Configure Career Goal
            </Link>
            <Link
              to="/path"
              className="tactile-btn fluent-reveal px-4 py-2.5 rounded-2xl liquid-glass-subtle text-slate-800 dark:text-slate-100 text-xs font-bold"
            >
              Take VTU Diagnostic
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {steps.map((step, idx) => (
            <div
              key={step.id}
              className={`fluent-reveal animate-win-popup win-stagger-${Math.min((idx % 6) + 1, 6)} liquid-glass rounded-3xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4`}
            >
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono-tabular text-xs font-extrabold text-blue-700 dark:text-sky-300 bg-sky-500/15 border border-sky-400/25 px-2.5 py-1 rounded-xl">
                    STEP {step.order}
                  </span>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {step.title}
                  </h2>
                  {getStatusBadge(step.masteryStatus)}
                </div>

                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {step.subtitle}
                </p>
                <p className="text-sm text-slate-700 dark:text-slate-200">{step.reason}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {step.currentScore !== null
                    ? `Current Score: ${Math.round(step.currentScore)}% · Target: ${step.targetScore}%`
                    : `No Assessment Score Yet · Target: ${step.targetScore}%`}{' '}
                  · Priority Weight: {step.priorityScore}
                </p>
              </div>

              <Link
                to={step.actionRoute}
                className="tactile-btn fluent-reveal inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(37,99,235,0.34)] shrink-0"
              >
                <span>{step.recommendedAction}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
