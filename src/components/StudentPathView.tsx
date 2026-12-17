import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  GitBranch,
  Play,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { api } from '../lib/firebase.ts';
import type {
  EduverseUser,
  StudentAssignment,
  StudentEnrollment,
  SubjectWithConcepts,
} from '../types/eduverse.ts';

interface StudentPathViewProps {
  user: EduverseUser;
  enrollments: StudentEnrollment[];
  assignments: StudentAssignment[];
  onClassJoined: () => void;
}

export function StudentPathView({
  user,
  enrollments,
  assignments,
  onClassJoined,
}: StudentPathViewProps) {
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState<SubjectWithConcepts[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [yearFilter, setYearFilter] = useState<number | 'all'>('all');
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinMessage, setJoinMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await api.get<{ subjects: SubjectWithConcepts[] }>('/subjects');
        if (active) setSubjects(data.subjects);
      } catch (err) {
        console.error('Failed to load subjects:', err);
        if (active) setError('Unable to load VTU subjects right now.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleJoinClass = async (e: FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    setJoinMessage(null);
    try {
      const { data } = await api.post<{ joinedClass: { name: string } }>('/student/join-class', {
        code: joinCode.trim(),
      });
      setJoinMessage(`Joined ${data.joinedClass.name}`);
      setJoinCode('');
      onClassJoined();
    } catch {
      setJoinMessage('Class code not found. Please check with your instructor.');
    } finally {
      setJoining(false);
    }
  };

  const allConcepts = subjects.flatMap((s) => s.concepts);
  const masteredCount = allConcepts.filter((c) => c.status === 'mastered').length;
  const gapCount = allConcepts.filter((c) => c.status === 'gap_detected').length;
  const assessedConcepts = allConcepts.filter((c) => c.masteryScore !== null);
  const overallMastery =
    assessedConcepts.length > 0
      ? Math.round(
          assessedConcepts.reduce((acc, c) => acc + (c.masteryScore ?? 0), 0) /
            assessedConcepts.length,
        )
      : null;

  const filteredSubjects =
    yearFilter === 'all' ? subjects : subjects.filter((s) => s.academicYear === yearFilter);

  const renderStatusIcon = (status: string) => {
    if (status === 'mastered') {
      return <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
    }
    if (status === 'gap_detected') {
      return <AlertTriangle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />;
    }
    if (status === 'developing') {
      return <TrendingUp className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />;
    }
    return <Circle className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Top Student Overview Banner */}
      <section className="fluent-reveal animate-win-popup liquid-glass rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
            <span className="text-blue-600 dark:text-sky-400">
              VTU {user.scheme} Scheme · Semester {user.semester}
              {user.usn ? ` · ${user.usn}` : ''}
            </span>
            <Link
              to="/onboarding"
              className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline"
            >
              Edit Profile / Role
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            Welcome back, {user.name}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5 max-w-2xl">
            Pick a VTU engineering subject below to run a diagnostic check, inspect missing
            prerequisites in your Learning Twin, or prove mastery via reassessment.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4 sm:gap-6 shrink-0 pt-4 lg:pt-0 border-t lg:border-t-0 border-slate-200/70 dark:border-white/10">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Overall Mastery</p>
            <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white mt-0.5">
              {overallMastery !== null ? `${overallMastery}%` : '—'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Mastered</p>
            <p className="font-mono-tabular text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
              {masteredCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Gaps Found</p>
            <p className="font-mono-tabular text-2xl font-bold text-red-600 dark:text-red-400 mt-0.5">
              {gapCount}
            </p>
          </div>
        </div>
      </section>

      {/* Teacher Assignments & Class Enrollment Strip */}
      {(assignments.length > 0 || enrollments.length > 0 || user.role === 'student') && (
        <section className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-5">
            <div className="flex items-center justify-between gap-4 mb-3">
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Faculty Assigned Focus Areas
              </h2>
              {enrollments.length > 0 && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Enrolled: {enrollments.map((e) => e.className).join(', ')}
                </span>
              )}
            </div>
            {assignments.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No instructor remediation tasks assigned yet. Run any VTU diagnostic below to
                generate your personalized recovery path automatically.
              </p>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                {assignments.slice(0, 3).map((a) => (
                  <div key={a.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {a.conceptName}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{a.note}</p>
                    </div>
                    <Link
                      to={`/remediation?conceptId=${a.conceptId}`}
                      className="text-xs font-semibold text-blue-600 dark:text-sky-400 hover:underline whitespace-nowrap"
                    >
                      Open Lesson →
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-5 flex flex-col justify-between">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Join VTU Class
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Enter your instructor&apos;s class code to sync diagnostic progress.
              </p>
            </div>
            <form onSubmit={handleJoinClass} className="mt-3 flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="e.g., VTU-4S-A9K2"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl liquid-input text-xs font-mono uppercase"
              />
              <button
                type="submit"
                disabled={joining}
                className="tactile-btn fluent-reveal px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {joining ? 'Joining...' : 'Join'}
              </button>
            </form>
            {joinMessage && (
              <p className="text-xs text-blue-700 dark:text-sky-300 mt-2 font-medium">
                {joinMessage}
              </p>
            )}
          </div>
        </section>
      )}

      {/* Year / Scheme Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 p-1.5 liquid-glass rounded-2xl overflow-x-auto">
          {(['all', 1, 2, 3, 4] as const).map((yr) => (
            <button
              key={String(yr)}
              type="button"
              onClick={() => setYearFilter(yr)}
              className={`fluent-reveal px-3.5 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                yearFilter === yr
                  ? 'bg-blue-600 text-white shadow-[0_6px_18px_rgba(37,99,235,0.35)]'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              {yr === 'all' ? 'All 4 VTU Years' : `Year ${yr} (Sem ${yr * 2 - 1}–${yr * 2})`}
            </button>
          ))}
        </div>

        <Link
          to="/learning-twin"
          className="fluent-reveal inline-flex items-center gap-2 px-4 py-2 rounded-2xl liquid-glass-subtle text-sm font-semibold text-blue-600 dark:text-sky-300 whitespace-nowrap"
        >
          <GitBranch className="w-4 h-4" />
          <span>Inspect Full Learning Twin Graph</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Subjects Learning Path Grid */}
      {loading ? (
        <div className="grid md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-64 rounded-3xl liquid-glass p-6 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl bg-red-500/10 border border-red-500/30 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {filteredSubjects.map((sub, idx) => {
            const hasBeenAssessed = sub.assessedCount > 0;
            const needsRemediation = sub.gapCount > 0;
            return (
              <article
                key={sub.id}
                className={`fluent-reveal animate-win-popup win-stagger-${Math.min((idx % 4) + 1, 6)} liquid-glass rounded-3xl p-6 flex flex-col justify-between`}
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-mono-tabular text-xs font-semibold text-blue-600 dark:text-sky-400">
                        {sub.code} · Semester {sub.semester} · {sub.scheme}
                      </p>
                      <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
                        {sub.name}
                      </h2>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
                        {sub.avgMastery !== null ? `${sub.avgMastery}%` : 'New'}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Mastery</p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                    {sub.description}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    VTU Papers Covered: {sub.examYearsCovered}
                  </p>

                  {/* Tactile Concept Path Nodes */}
                  <div className="mt-5 space-y-2 pt-4 border-t border-slate-200/70 dark:border-white/10">
                    {sub.concepts.map((c, cIdx) => (
                      <div
                        key={c.id}
                        className="fluent-reveal flex items-center justify-between gap-3 py-2 px-3 rounded-2xl liquid-glass-subtle"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {renderStatusIcon(c.status)}
                          <span className="font-mono-tabular text-xs text-slate-400 dark:text-slate-500 shrink-0">
                            0{cIdx + 1}
                          </span>
                          <span className="text-sm font-medium text-slate-800 dark:text-slate-100 truncate">
                            {c.conceptName}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 text-xs">
                          <span className="font-mono-tabular font-semibold text-slate-700 dark:text-slate-200">
                            {c.masteryScore !== null ? `${c.masteryScore}%` : 'Unassessed'}
                          </span>
                          {c.status === 'gap_detected' && (
                            <span className="text-red-600 dark:text-red-400 font-semibold">
                              Gap
                            </span>
                          )}
                          {c.status === 'mastered' && (
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              Mastered
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => navigate(`/assessment/${sub.id}?type=diagnostic`)}
                    className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(37,99,235,0.35)] cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{hasBeenAssessed ? 'Retake Diagnostic' : 'Start Diagnostic'}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {needsRemediation && (
                      <Link
                        to={`/remediation?subjectId=${sub.id}`}
                        className="tactile-btn fluent-reveal inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-semibold whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Fix {sub.gapCount} Gap{sub.gapCount > 1 ? 's' : ''}</span>
                      </Link>
                    )}

                    {hasBeenAssessed && (
                      <button
                        type="button"
                        onClick={() => navigate(`/assessment/${sub.id}?type=reassessment`)}
                        className="tactile-btn fluent-reveal inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_8px_18px_rgba(5,150,105,0.32)] cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Reassess</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
