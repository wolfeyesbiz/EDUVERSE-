import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/firebase.ts';
import { useTheme } from '../context/ThemeContext.tsx';
import type { LearningTwinPayload } from '../types/eduverse.ts';

export function ProgressAnalytics() {
  const { isDark } = useTheme();
  const [twin, setTwin] = useState<LearningTwinPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get<LearningTwinPayload>('/learning-twin');
        if (active) setTwin(data);
      } catch (err) {
        console.error('Failed to load analytics:', err);
        if (active) setError('Unable to load your progress analytics.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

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
        <div className="p-6 rounded-2xl bg-red-500/12 border border-red-500/35 text-red-700 dark:text-red-300 text-sm">
          {error ?? 'Analytics unavailable.'}
        </div>
      </div>
    );
  }

  const assessedNodes = twin.nodes.filter((n) => n.masteryScore !== null);
  const masteryChartData = assessedNodes.slice(0, 10).map((n) => ({
    name: `${n.subjectCode}: ${n.conceptName.slice(0, 18)}`,
    Baseline: n.baselineScore ?? n.masteryScore ?? 0,
    Current: n.masteryScore ?? 0,
  }));

  const attemptHistoryData = [...twin.attempts]
    .reverse()
    .map((a, idx) => ({
      attempt: `#${idx + 1} ${a.subjectCode}`,
      Score: a.scorePercent,
      Type: a.attemptType,
    }));

  const patternCounts = new Map<string, number>();
  for (const n of twin.nodes) {
    for (const p of n.misconceptionPatterns) {
      patternCounts.set(p, (patternCounts.get(p) ?? 0) + 1);
    }
  }
  const recurringPatterns = Array.from(patternCounts.entries()).sort((a, b) => b[1] - a[1]);

  const avgBaseline =
    assessedNodes.length > 0
      ? Math.round(
          assessedNodes.reduce((acc, n) => acc + (n.baselineScore ?? 0), 0) /
            assessedNodes.length,
        )
      : 0;
  const avgCurrent =
    assessedNodes.length > 0
      ? Math.round(
          assessedNodes.reduce((acc, n) => acc + (n.masteryScore ?? 0), 0) / assessedNodes.length,
        )
      : 0;
  const netGain = avgCurrent - avgBaseline;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="animate-win-popup flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Academic Improvement &amp; Mastery Analytics
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Track baseline diagnostic scores against post-remediation reassessments across VTU
            modules.
          </p>
        </div>
        <Link
          to="/path"
          className="tactile-btn fluent-reveal px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(37,99,235,0.35)]"
        >
          Take Another Assessment
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="fluent-reveal animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Assessments Completed</p>
          <p className="font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {twin.attempts.length}
          </p>
        </div>
        <div className="fluent-reveal animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Concepts Assessed</p>
          <p className="font-mono-tabular text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
            {assessedNodes.length}
          </p>
        </div>
        <div className="fluent-reveal animate-win-popup win-stagger-3 liquid-glass rounded-3xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Current Avg Mastery</p>
          <p className="font-mono-tabular text-2xl font-extrabold text-blue-600 dark:text-sky-400 mt-1">
            {assessedNodes.length > 0 ? `${avgCurrent}%` : '—'}
          </p>
        </div>
        <div className="fluent-reveal animate-win-popup win-stagger-4 liquid-glass rounded-3xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Net Mastery Gain</p>
          <p
            className={`font-mono-tabular text-2xl font-extrabold mt-1 ${
              netGain >= 0
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-red-600 dark:text-red-400'
            }`}
          >
            {assessedNodes.length > 0 ? `${netGain >= 0 ? '+' : ''}${netGain}%` : '—'}
          </p>
        </div>
      </div>

      {assessedNodes.length === 0 ? (
        <div className="fluent-reveal animate-win-popup liquid-glass rounded-3xl p-10 text-center">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            No diagnostic history recorded yet
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Complete your first VTU diagnostic assessment to populate your mastery trajectory and
            misconception analytics.
          </p>
          <Link
            to="/path"
            className="tactile-btn fluent-reveal inline-block mt-4 px-5 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(37,99,235,0.34)]"
          >
            Browse VTU Subjects
          </Link>
        </div>
      ) : (
        <>
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Baseline vs Current Mastery */}
            <div className="animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-6">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
                Baseline vs. Current Concept Mastery (%)
              </h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={masteryChartData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? 'rgba(148,163,184,0.16)' : '#e2e8f0'}
                    />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#475569' }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#475569' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.94)',
                        borderColor: isDark ? 'rgba(255,255,255,0.15)' : '#e2e8f0',
                        borderRadius: '14px',
                        color: isDark ? '#f1f5f9' : '#0f172a',
                      }}
                    />
                    <Legend wrapperStyle={{ color: isDark ? '#cbd5e1' : '#334155' }} />
                    <Bar
                      dataKey="Baseline"
                      fill={isDark ? '#475569' : '#94a3b8'}
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="Current"
                      fill={isDark ? '#38bdf8' : '#2563eb'}
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Assessment Trajectory */}
            <div className="animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-6">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
                Assessment &amp; Reassessment Score Trajectory
              </h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={attemptHistoryData}>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke={isDark ? 'rgba(148,163,184,0.16)' : '#e2e8f0'}
                    />
                    <XAxis
                      dataKey="attempt"
                      tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#475569' }}
                    />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#475569' }}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.94)',
                        borderColor: isDark ? 'rgba(255,255,255,0.15)' : '#e2e8f0',
                        borderRadius: '14px',
                        color: isDark ? '#f1f5f9' : '#0f172a',
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="Score"
                      stroke="#10b981"
                      strokeWidth={3}
                      dot={{ r: 5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Recurring Misconception Patterns & Attempt Log */}
          <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 animate-win-popup win-stagger-3 liquid-glass rounded-3xl p-6">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-3">
                Detected Misconception Signatures
              </h2>
              {recurringPatterns.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No recurring error signatures detected.
                </p>
              ) : (
                <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                  {recurringPatterns.map(([tag, count]) => (
                    <div key={tag} className="py-2.5 flex items-center justify-between text-sm">
                      <span className="font-mono text-xs text-slate-700 dark:text-slate-200">
                        {tag}
                      </span>
                      <span className="font-mono-tabular text-xs font-bold text-amber-700 dark:text-amber-400">
                        {count}x
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-7 animate-win-popup win-stagger-4 liquid-glass rounded-3xl p-6">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-3">
                Recent Assessment History
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead>
                    <tr className="border-b border-slate-200/70 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400">
                      <th className="py-2 font-semibold">Subject</th>
                      <th className="py-2 font-semibold">Type</th>
                      <th className="py-2 font-semibold text-right">Score</th>
                      <th className="py-2 font-semibold text-right">Correct</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                    {twin.attempts.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 font-medium text-slate-900 dark:text-white">
                          {a.subjectCode} · {a.subjectName}
                        </td>
                        <td className="py-2.5 capitalize text-slate-600 dark:text-slate-300">
                          {a.attemptType}
                        </td>
                        <td className="py-2.5 text-right font-mono-tabular font-bold text-slate-900 dark:text-white">
                          {a.scorePercent}%
                        </td>
                        <td className="py-2.5 text-right font-mono-tabular text-slate-600 dark:text-slate-300">
                          {a.correctCount}/{a.totalCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
