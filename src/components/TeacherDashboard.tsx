import { useEffect, useState, type FormEvent } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, ClipboardList, Copy, FileText, Flag, Plus, Send, UserPlus, Users } from 'lucide-react';
import { api } from '../lib/firebase.ts';
import { useTheme } from '../context/ThemeContext.tsx';
import type {
  DocumentChunkItem,
  TeacherDashboardPayload,
  TeacherPhase2InsightsPayload,
} from '../types/eduverse.ts';

interface StudentTwinEvidence {
  student: {
    id: string;
    name: string;
    email: string;
    usn: string | null;
    semester: number;
  };
  masteries: Array<{
    id: string;
    conceptId: string;
    conceptName: string;
    subjectCode: string;
    masteryPercent: number;
    status: string;
    gapReason: string | null;
    rootCauseName: string | null;
    misconceptionPatterns: string[];
  }>;
  attempts: Array<{
    id: string;
    subjectCode: string;
    subjectName?: string;
    attemptType: string;
    scorePercent: number;
    correctCount?: number;
    totalCount?: number;
    createdAt: string;
  }>;
  phase2Submissions?: Array<{
    id: string;
    submissionType: string;
    dimension: string;
    questionPrompt: string;
    scorePercent: number;
    marksAwarded: number;
    maxMarks: number;
    reviewStatus: string;
    feedbackSummary: string;
    createdAt: string;
  }>;
}

export function TeacherDashboard() {
  const { isDark } = useTheme();
  const [data, setData] = useState<TeacherDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [newClassName, setNewClassName] = useState('');
  const [newClassSem, setNewClassSem] = useState(4);
  const [creatingClass, setCreatingClass] = useState(false);

  const [enrollMode, setEnrollMode] = useState<'single' | 'bulk'>('single');
  const [enrollEmail, setEnrollEmail] = useState('');
  const [enrollUsn, setEnrollUsn] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [enrolling, setEnrolling] = useState(false);
  const [seedingSamples, setSeedingSamples] = useState(false);

  const [copiedCode, setCopiedCode] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [studentEvidence, setStudentEvidence] = useState<StudentTwinEvidence | null>(null);
  const [evidenceTab, setEvidenceTab] = useState<'tests' | 'mastery'>('tests');
  const [loadingEvidence, setLoadingEvidence] = useState(false);

  // Resource assignment form
  const [assignConceptId, setAssignConceptId] = useState('');
  const [assignResourceId, setAssignResourceId] = useState('');
  const [assignNote, setAssignNote] = useState('');
  const [assigning, setAssigning] = useState(false);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  // Phase 2 Insights: shared PDFs, review/challenge queue, career readiness
  const [phase2, setPhase2] = useState<TeacherPhase2InsightsPayload | null>(null);
  const [previewDocChunks, setPreviewDocChunks] = useState<{
    title: string;
    chunks: DocumentChunkItem[];
  } | null>(null);
  const [overrideMarksMap, setOverrideMarksMap] = useState<Record<string, string>>({});
  const [overrideFeedbackMap, setOverrideFeedbackMap] = useState<Record<string, string>>({});
  const [savingReviewId, setSavingReviewId] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, p2Res] = await Promise.all([
        api.get<TeacherDashboardPayload>('/teacher/dashboard'),
        api.get<TeacherPhase2InsightsPayload>('/teacher/phase2-insights'),
      ]);
      setData(res.data);
      setPhase2(p2Res.data);
      if (!selectedClassId && res.data.classes[0]) {
        setSelectedClassId(res.data.classes[0].id);
      }
      if (!assignConceptId && res.data.concepts[0]) {
        setAssignConceptId(res.data.concepts[0].id);
      }
    } catch (err) {
      console.error('Teacher dashboard error:', err);
      setError('Unable to load faculty analytics. Ensure your account role is set to Teacher.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleOpenSharedDoc = async (docId: string, title: string) => {
    try {
      const res = await api.get<{ chunks: DocumentChunkItem[] }>(`/materials/${docId}`);
      setPreviewDocChunks({ title, chunks: res.data.chunks.slice(0, 6) });
    } catch {
      setActionBanner('Unable to access shared study document.');
    }
  };

  const handleSaveSubmissionReview = async (submissionId: string, fallbackMarks: number) => {
    setSavingReviewId(submissionId);
    setActionBanner(null);
    try {
      const rawMarks = overrideMarksMap[submissionId];
      const parsedMarks = rawMarks !== undefined && rawMarks !== '' ? Number(rawMarks) : fallbackMarks;
      await api.post(`/teacher/submissions/${submissionId}/review`, {
        overrideMarks: Number.isNaN(parsedMarks) ? fallbackMarks : parsedMarks,
        teacherFeedback:
          overrideFeedbackMap[submissionId]?.trim() || 'Reviewed and verified by instructor.',
      });
      setActionBanner('Saved instructor evaluation override and updated student Learning Twin.');
      await loadDashboard();
    } catch {
      setActionBanner('Failed to save instructor review.');
    } finally {
      setSavingReviewId(null);
    }
  };

  const handleCreateClass = async (e: FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    setCreatingClass(true);
    setActionBanner(null);
    try {
      const res = await api.post<{ createdClass: { id: string; name: string } }>(
        '/teacher/classes',
        { name: newClassName.trim(), semester: newClassSem },
      );
      setNewClassName('');
      setSelectedClassId(res.data.createdClass.id);
      setActionBanner(`Created class "${res.data.createdClass.name}".`);
      await loadDashboard();
    } catch {
      setActionBanner('Failed to create class.');
    } finally {
      setCreatingClass(false);
    }
  };

  const handleEnrollStudent = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !enrollEmail.trim()) return;
    setEnrolling(true);
    setActionBanner(null);
    try {
      await api.post(`/teacher/classes/${selectedClassId}/enroll`, {
        studentEmail: enrollEmail.trim(),
        usn: enrollUsn.trim() || undefined,
      });
      setEnrollEmail('');
      setEnrollUsn('');
      setActionBanner('Student enrolled / authorized for this class.');
      await loadDashboard();
    } catch {
      setActionBanner('Could not enroll student. Check email format.');
    } finally {
      setEnrolling(false);
    }
  };

  const handleBulkEnroll = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !bulkText.trim()) return;
    const lines = bulkText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const entries = lines
      .map((line) => {
        const parts = line.split(/[,\t;]+/).map((p) => p.trim());
        const studentEmail = parts.find((p) => p.includes('@')) ?? '';
        const usn = parts.find((p) => !p.includes('@') && p.length >= 4) ?? undefined;
        return { studentEmail, usn };
      })
      .filter((item) => item.studentEmail.includes('@'));

    if (entries.length === 0) {
      setActionBanner('Enter at least one valid email (one per line, optionally followed by comma and USN).');
      return;
    }

    setEnrolling(true);
    setActionBanner(null);
    try {
      const res = await api.post<{ enrolledCount: number; linkedActiveCount: number }>(
        `/teacher/classes/${selectedClassId}/enroll-bulk`,
        { entries },
      );
      setBulkText('');
      setActionBanner(
        `Added ${res.data.enrolledCount} student(s) (${res.data.linkedActiveCount} already active, rest invited).`,
      );
      await loadDashboard();
    } catch {
      setActionBanner('Could not enroll student batch. Check email formatting.');
    } finally {
      setEnrolling(false);
    }
  };

  const handleSeedSampleResults = async () => {
    const targetClassId = selectedClassId || data?.classes[0]?.id;
    if (!targetClassId) {
      setActionBanner('Create a VTU class first before populating sample student tests.');
      return;
    }
    setSeedingSamples(true);
    setActionBanner(null);
    try {
      const res = await api.post<{ populatedCount: number }>(
        `/teacher/classes/${targetClassId}/seed-sample-results`,
      );
      setActionBanner(
        res.data.populatedCount > 0
          ? `Populated diagnostic, theory & coding test results for ${res.data.populatedCount} student(s). Click "Inspect / Address" beside any student.`
          : 'All enrolled students in this class already have recorded test results.',
      );
      await loadDashboard();
    } catch {
      setActionBanner('Failed to populate sample test results.');
    } finally {
      setSeedingSamples(false);
    }
  };

  const handleInspectStudent = async (studentId: string) => {
    setSelectedStudentId(studentId);
    setLoadingEvidence(true);
    try {
      const res = await api.get<StudentTwinEvidence>(`/teacher/students/${studentId}/twin`);
      setStudentEvidence(res.data);
    } catch (err) {
      console.error('Student evidence load error:', err);
    } finally {
      setLoadingEvidence(false);
    }
  };

  const handleClearSelectedStudent = () => {
    setSelectedStudentId(null);
    setStudentEvidence(null);
  };

  const handleAssignResource = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedClassId || !assignConceptId || !assignNote.trim()) return;
    setAssigning(true);
    setActionBanner(null);
    try {
      await api.post('/teacher/assignments', {
        classId: selectedClassId,
        studentId: selectedStudentId || null,
        conceptId: assignConceptId,
        resourceId: assignResourceId || null,
        note: assignNote.trim(),
      });
      setAssignNote('');
      setActionBanner(
        selectedStudentId
          ? 'Assigned targeted remediation resource to the selected student.'
          : 'Assigned remediation resource to the entire class.',
      );
      await loadDashboard();
    } catch {
      setActionBanner('Failed to assign learning resource.');
    } finally {
      setAssigning(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="h-96 rounded-3xl liquid-glass animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="p-6 rounded-2xl bg-red-500/12 border border-red-500/35 text-red-700 dark:text-red-300 text-sm">
          {error ?? 'Faculty console unavailable.'}
        </div>
      </div>
    );
  }

  const activeClass = data.classes.find((c) => c.id === selectedClassId) ?? data.classes[0] ?? null;
  const classStudents = activeClass
    ? data.students.filter((s) => s.classId === activeClass.id)
    : data.students;

  const activeStudentsWithScores = classStudents.filter((s) => s.avgMastery !== null);
  const avgCohortMastery =
    activeStudentsWithScores.length > 0
      ? Math.round(
          activeStudentsWithScores.reduce((acc, s) => acc + (s.avgMastery ?? 0), 0) /
            activeStudentsWithScores.length,
        )
      : null;

  const totalGaps = classStudents.reduce((acc, s) => acc + s.gapCount, 0);

  const cohortChartData = data.weakConceptsCohort.slice(0, 7).map((w) => ({
    concept: `${w.subjectCode}: ${w.conceptName.slice(0, 16)}`,
    'Avg Mastery %': w.avgMastery,
    'Students w/ Gap': w.gapCount,
  }));

  const handleCopyCode = () => {
    if (!activeClass) return;
    navigator.clipboard.writeText(activeClass.code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="animate-win-popup flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Faculty Cohort Intelligence Console
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Manage VTU sections, spot classroom-wide prerequisite bottlenecks, inspect student
            evidence, and assign targeted remediation.
          </p>
        </div>

        {activeClass && (
          <div className="fluent-reveal flex items-center gap-2 liquid-glass rounded-2xl px-4 py-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Join Code:</span>
            <span className="font-mono-tabular text-xs font-bold text-blue-700 dark:text-sky-300">
              {activeClass.code}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              title="Copy join code"
            >
              {copiedCode ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        )}
      </div>

      {actionBanner && (
        <div className="animate-win-popup p-3.5 rounded-2xl liquid-glass-subtle border-sky-400/35 text-sm text-blue-800 dark:text-sky-200 font-medium">
          {actionBanner}
        </div>
      )}

      {/* Class Management & Student Enrollment */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-5 space-y-4">
          <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
            VTU Classes &amp; Sections
          </h2>

          {data.classes.length > 0 && (
            <select
              value={selectedClassId}
              onChange={(e) => setSelectedClassId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm font-medium"
            >
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · Sem {c.semester} ({c.code})
                </option>
              ))}
            </select>
          )}

          <form
            onSubmit={handleCreateClass}
            className="space-y-2.5 pt-2 border-t border-slate-200/70 dark:border-white/10"
          >
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Create New VTU Class
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={newClassName}
                onChange={(e) => setNewClassName(e.target.value)}
                placeholder="e.g., CSE 4th Sem · Sec A"
                className="flex-1 min-w-0 px-3 py-2 rounded-xl liquid-input text-xs"
              />
              <select
                value={newClassSem}
                onChange={(e) => setNewClassSem(Number(e.target.value))}
                className="px-2.5 py-2 rounded-xl liquid-input text-xs"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                  <option key={s} value={s}>
                    Sem {s}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={creatingClass}
                className="tactile-btn fluent-reveal inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_6px_16px_rgba(37,99,235,0.34)] cursor-pointer shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create</span>
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-7 animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Enroll Authorized Students
            </h2>
            <div className="flex items-center gap-1 p-1 rounded-xl liquid-glass-subtle">
              <button
                type="button"
                onClick={() => setEnrollMode('single')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  enrollMode === 'single'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Single
              </button>
              <button
                type="button"
                onClick={() => setEnrollMode('bulk')}
                className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  enrollMode === 'bulk'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Bulk Paste (10+)
              </button>
            </div>
          </div>

          {enrollMode === 'single' ? (
            <>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add a student by their Google email and VTU USN. Their tests &amp; Learning Twin sync
                automatically when they sign in, or share the Join Code above.
              </p>
              <form onSubmit={handleEnrollStudent} className="grid sm:grid-cols-12 gap-2.5">
                <input
                  type="email"
                  required
                  value={enrollEmail}
                  onChange={(e) => setEnrollEmail(e.target.value)}
                  placeholder="student.email@college.edu"
                  className="sm:col-span-6 px-3.5 py-2.5 rounded-2xl liquid-input text-xs"
                />
                <input
                  type="text"
                  value={enrollUsn}
                  onChange={(e) => setEnrollUsn(e.target.value)}
                  placeholder="USN (e.g. 1RV23CS042)"
                  className="sm:col-span-3 px-3.5 py-2.5 rounded-2xl liquid-input text-xs font-mono uppercase"
                />
                <button
                  type="submit"
                  disabled={!activeClass || enrolling}
                  className="sm:col-span-3 tactile-btn fluent-reveal inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_8px_18px_rgba(5,150,105,0.34)] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{enrolling ? 'Adding...' : 'Enroll'}</span>
                </button>
              </form>
            </>
          ) : (
            <form onSubmit={handleBulkEnroll} className="space-y-2.5">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Paste one student per line (format: <span className="font-mono">email, USN</span> or
                email only).
              </p>
              <textarea
                rows={3}
                required
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                placeholder={`student1@gmail.com, 1RV23CS001\nstudent2@gmail.com, 1RV23CS002`}
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-xs font-mono"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!activeClass || enrolling}
                  className="tactile-btn fluent-reveal inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-[0_8px_18px_rgba(5,150,105,0.34)] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{enrolling ? 'Enrolling...' : 'Enroll Batch'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-3 gap-4 pt-3 border-t border-slate-200/70 dark:border-white/10">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Enrolled Students</p>
              <p className="font-mono-tabular text-xl font-bold text-slate-900 dark:text-white">
                {classStudents.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Cohort Avg Mastery</p>
              <p className="font-mono-tabular text-xl font-bold text-blue-600 dark:text-sky-400">
                {avgCohortMastery !== null ? `${avgCohortMastery}%` : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Open Gaps</p>
              <p className="font-mono-tabular text-xl font-bold text-red-600 dark:text-red-400">
                {totalGaps}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Classroom-Wide Weak Concepts Chart & Roster */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 animate-win-popup win-stagger-1 liquid-glass rounded-3xl p-6">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-4">
            Commonly Weak Concepts Across Cohort
          </h2>
          {cohortChartData.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-12 text-center">
              Cohort weakness analytics will populate once enrolled students submit diagnostics.
            </p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cohortChartData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={isDark ? 'rgba(148,163,184,0.16)' : '#e2e8f0'}
                  />
                  <XAxis
                    type="number"
                    domain={[0, 100]}
                    tick={{ fontSize: 11, fill: isDark ? '#94a3b8' : '#475569' }}
                  />
                  <YAxis
                    dataKey="concept"
                    type="category"
                    width={130}
                    tick={{ fontSize: 11, fill: isDark ? '#cbd5e1' : '#334155' }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.94)',
                      borderColor: isDark ? 'rgba(255,255,255,0.15)' : '#e2e8f0',
                      borderRadius: '14px',
                      color: isDark ? '#f1f5f9' : '#0f172a',
                    }}
                  />
                  <Bar
                    dataKey="Avg Mastery %"
                    fill={isDark ? '#38bdf8' : '#2563eb'}
                    radius={[0, 6, 6, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Enrolled Student Roster &amp; Progress
            </h2>
            {activeClass && (
              <button
                type="button"
                onClick={handleSeedSampleResults}
                disabled={seedingSamples}
                className="tactile-btn fluent-reveal px-3 py-1.5 rounded-xl liquid-glass-subtle text-xs font-semibold text-blue-700 dark:text-sky-300 hover:border-sky-400/50 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {seedingSamples ? 'Populating...' : 'Populate Sample Tests'}
              </button>
            )}
          </div>
          {classStudents.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-12 text-center">
              No students enrolled in this class yet. Enroll students above, share your join code,
              or click &ldquo;Populate Sample Tests&rdquo; to generate a 10-student demo batch.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200/70 dark:border-white/10 text-slate-500 dark:text-slate-400">
                    <th className="py-2 font-semibold">Student</th>
                    <th className="py-2 font-semibold">USN</th>
                    <th className="py-2 font-semibold text-right">Tests</th>
                    <th className="py-2 font-semibold text-right">Latest</th>
                    <th className="py-2 font-semibold text-right">Mastery</th>
                    <th className="py-2 font-semibold text-right">Gaps</th>
                    <th className="py-2 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                  {classStudents.map((s) => (
                    <tr
                      key={s.enrollmentId}
                      className={
                        selectedStudentId === s.studentId ? 'bg-sky-500/12' : ''
                      }
                    >
                      <td className="py-2.5">
                        <p className="font-semibold text-slate-900 dark:text-white">{s.name}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {s.studentEmail}
                        </p>
                      </td>
                      <td className="py-2.5 font-mono text-slate-600 dark:text-slate-300">
                        {s.usn ?? '—'}
                      </td>
                      <td className="py-2.5 text-right font-mono-tabular text-slate-700 dark:text-slate-200">
                        {s.attemptsCount}
                      </td>
                      <td className="py-2.5 text-right font-mono-tabular font-semibold text-blue-700 dark:text-sky-300">
                        {s.latestScore !== null ? `${s.latestScore}%` : '—'}
                      </td>
                      <td className="py-2.5 text-right font-mono-tabular font-bold text-slate-900 dark:text-white">
                        {s.avgMastery !== null ? `${s.avgMastery}%` : 'Pending'}
                      </td>
                      <td className="py-2.5 text-right font-mono-tabular text-red-600 dark:text-red-400 font-bold">
                        {s.gapCount}
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {s.studentId ? (
                          <button
                            type="button"
                            onClick={() => handleInspectStudent(s.studentId!)}
                            className="text-blue-600 dark:text-sky-400 hover:underline font-semibold cursor-pointer"
                          >
                            {selectedStudentId === s.studentId ? 'Selected' : 'Inspect / Address'}
                          </button>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">Invited</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Diagnostic Evidence Inspector & Resource Assignment */}
      <section className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 animate-win-popup win-stagger-3 liquid-glass rounded-3xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Student Test Results &amp; Diagnostic Evidence
            </h2>
            {studentEvidence && (
              <div className="flex items-center gap-1 p-1 rounded-xl liquid-glass-subtle">
                <button
                  type="button"
                  onClick={() => setEvidenceTab('tests')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    evidenceTab === 'tests'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Tests Given ({studentEvidence.attempts.length + (studentEvidence.phase2Submissions?.length ?? 0)})
                </button>
                <button
                  type="button"
                  onClick={() => setEvidenceTab('mastery')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    evidenceTab === 'mastery'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Concept Mastery ({studentEvidence.masteries.length})
                </button>
              </div>
            )}
          </div>
          {loadingEvidence ? (
            <div className="h-40 animate-pulse liquid-glass-subtle rounded-2xl" />
          ) : !studentEvidence ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Select &ldquo;Inspect / Address&rdquo; beside any active student in the roster to view
              every test they submitted, their concept mastery, root-cause prerequisite gaps, and to
              send targeted guidance.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200/70 dark:border-white/10">
                <div>
                  <p className="font-bold text-slate-900 dark:text-white">
                    {studentEvidence.student.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {studentEvidence.student.usn ?? studentEvidence.student.email} · Semester{' '}
                    {studentEvidence.student.semester}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleClearSelectedStudent}
                  className="text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white underline cursor-pointer"
                >
                  Clear Selection (Target All Class)
                </button>
              </div>

              {evidenceTab === 'tests' ? (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {studentEvidence.attempts.length === 0 &&
                  (studentEvidence.phase2Submissions?.length ?? 0) === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                      This student has not submitted any tests yet.
                    </p>
                  ) : (
                    <>
                      {studentEvidence.attempts.map((a) => (
                        <div
                          key={a.id}
                          className="fluent-reveal p-3 rounded-2xl liquid-glass-subtle text-xs flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white truncate">
                              {a.subjectCode} {a.subjectName ? `· ${a.subjectName}` : ''}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {a.attemptType === 'reassessment' ? 'Reassessment' : 'Subject Diagnostic'} ·{' '}
                              {new Date(a.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <span className="font-mono-tabular font-bold text-blue-700 dark:text-sky-300 shrink-0">
                            {a.scorePercent}%
                          </span>
                        </div>
                      ))}
                      {(studentEvidence.phase2Submissions ?? []).map((sub) => (
                        <div
                          key={sub.id}
                          className="fluent-reveal p-3 rounded-2xl liquid-glass-subtle text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-bold text-slate-900 dark:text-white truncate">
                              {sub.submissionType.replace('_', ' ').toUpperCase()} · {sub.dimension}
                            </span>
                            <span className="font-mono-tabular font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                              {sub.marksAwarded}/{sub.maxMarks} ({sub.scorePercent}%)
                            </span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-200 line-clamp-2">
                            {sub.questionPrompt}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {sub.reviewStatus.replace('_', ' ')} ·{' '}
                            {new Date(sub.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {studentEvidence.masteries.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                      Concept mastery records will populate once the student completes a diagnostic.
                    </p>
                  ) : (
                    studentEvidence.masteries.map((m) => (
                      <div
                        key={m.id}
                        className="fluent-reveal p-3 rounded-2xl liquid-glass-subtle text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {m.subjectCode} · {m.conceptName}
                          </span>
                          <span className="font-mono-tabular font-bold text-slate-900 dark:text-slate-100">
                            {m.masteryPercent}% ({m.status.replace('_', ' ')})
                          </span>
                        </div>
                        {m.gapReason && (
                          <p className="text-slate-700 dark:text-slate-300">{m.gapReason}</p>
                        )}
                        {m.rootCauseName && (
                          <p className="text-red-700 dark:text-red-400 font-semibold">
                            Root Prerequisite: {m.rootCauseName}
                          </p>
                        )}
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 animate-win-popup win-stagger-4 liquid-glass rounded-3xl p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-1">
              Address Student / Assign Resource
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {studentEvidence
                ? `Assigning directly to ${studentEvidence.student.name}`
                : 'Assigning to all active students in the selected class'}
            </p>
          </div>

          <form onSubmit={handleAssignResource} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Target Concept
              </label>
              <select
                value={assignConceptId}
                onChange={(e) => setAssignConceptId(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl liquid-input text-xs"
              >
                {data.concepts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.subjectCode} — {c.conceptName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Curated Lesson (Optional)
              </label>
              <select
                value={assignResourceId}
                onChange={(e) => setAssignResourceId(e.target.value)}
                className="w-full px-3 py-2 rounded-2xl liquid-input text-xs"
              >
                <option value="">Any recommended resource</option>
                {data.resources
                  .filter((r) => !assignConceptId || r.conceptId === assignConceptId)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({r.provider})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Instructor Guidance Note
              </label>
              <textarea
                rows={2}
                required
                value={assignNote}
                onChange={(e) => setAssignNote(e.target.value)}
                placeholder="e.g., Review BST invariants before Friday's BCS401 DP lab reassessment."
                className="w-full px-3 py-2 rounded-2xl liquid-input text-xs"
              />
            </div>

            <button
              type="submit"
              disabled={!activeClass || assigning}
              className="tactile-btn fluent-reveal w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shadow-[0_8px_20px_rgba(37,99,235,0.34)] disabled:opacity-50 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{assigning ? 'Assigning...' : 'Send Guidance & Assign Task'}</span>
            </button>
          </form>

          {activeClass && (
            <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 space-y-2">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Recent Guidance Sent
              </p>
              {data.assignments.filter((a) => a.classId === activeClass.id).length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No guidance assigned for this section yet.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {data.assignments
                    .filter((a) => a.classId === activeClass.id)
                    .slice(0, 6)
                    .map((a) => (
                      <div
                        key={a.id}
                        className="p-2.5 rounded-xl liquid-glass-subtle text-[11px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold text-slate-900 dark:text-white">
                          <span className="truncate">{a.conceptName}</span>
                          <span className="text-blue-600 dark:text-sky-300 shrink-0">
                            {a.studentName ?? 'Whole Class'}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 line-clamp-2">{a.note}</p>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Phase 2 Cohort Insights: All Student Test Submissions, Challenges, Shared PDFs & Readiness */}
      {phase2 && (
        <section className="space-y-6">
          {/* All Recent Cohort Test Submissions (MCQ, 2/5/8-mark Theory, C/Python Coding) */}
          <div className="animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-blue-600 dark:text-sky-400" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Cohort Test Submissions ({phase2.recentSubmissions.length})
                </h2>
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                All MCQ, Theory (2/5/8-mark) &amp; C/Python Coding tests taken by enrolled students
              </span>
            </div>

            {phase2.recentSubmissions.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
                Once enrolled students submit assessments, their scores and answers appear here
                automatically.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-slate-200/70 dark:border-white/10 text-slate-500 dark:text-slate-400">
                      <th className="py-2 font-semibold">Student</th>
                      <th className="py-2 font-semibold">Test / Question</th>
                      <th className="py-2 font-semibold">Type</th>
                      <th className="py-2 font-semibold text-right">Marks</th>
                      <th className="py-2 font-semibold text-right">Status</th>
                      <th className="py-2 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                    {phase2.recentSubmissions.map((sub) => (
                      <tr key={sub.id}>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {sub.studentName}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            {sub.studentUsn ?? '—'}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3 max-w-xs">
                          <p className="text-slate-800 dark:text-slate-200 truncate">
                            {sub.questionPrompt}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {sub.feedbackSummary}
                          </p>
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {sub.submissionType.replace('_', ' ')} · {sub.dimension}
                        </td>
                        <td className="py-2.5 text-right font-mono-tabular font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {sub.marksAwarded}/{sub.maxMarks} ({sub.scorePercent}%)
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap text-[11px] text-slate-600 dark:text-slate-300">
                          {sub.reviewStatus.replace('_', ' ')}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => sub.userId && handleInspectStudent(sub.userId)}
                            className="text-blue-600 dark:text-sky-400 hover:underline font-semibold cursor-pointer"
                          >
                            Address
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Theory Challenge / Manual Review Queue */}
            <div className="lg:col-span-7 animate-win-popup win-stagger-3 liquid-glass rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Flag className="w-5 h-5 text-amber-600 dark:text-amber-400" />
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Evaluation Review &amp; Challenge Queue ({phase2.reviewQueue.length})
                  </h2>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Flagged manual reviews &amp; student challenges
                </span>
              </div>

              {phase2.reviewQueue.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                  No challenged or manual-review theory submissions pending across your enrolled
                  sections.
                </p>
              ) : (
                <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                  {phase2.reviewQueue.map((sub) => (
                    <div
                      key={sub.id}
                      className="fluent-reveal p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {sub.studentName} {sub.studentUsn ? `(${sub.studentUsn})` : ''} ·{' '}
                          {sub.submissionType.replace('_', ' ').toUpperCase()}
                        </span>
                        <span className="font-mono-tabular font-bold text-amber-900 dark:text-amber-300">
                          Current: {sub.marksAwarded}/{sub.maxMarks} ({sub.reviewStatus})
                        </span>
                      </div>
                      <p className="font-semibold text-slate-800 dark:text-slate-100">
                        {sub.questionPrompt}
                      </p>
                      <p className="text-slate-700 dark:text-slate-200 liquid-glass-subtle p-2.5 rounded-xl">
                        Student Answer: {sub.submittedAnswer}
                      </p>
                      {sub.challengeReason && (
                        <p className="text-amber-900 dark:text-amber-300 font-medium">
                          Challenge Reason: &ldquo;{sub.challengeReason}&rdquo;
                        </p>
                      )}

                      <div className="grid sm:grid-cols-12 gap-2 pt-1">
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          max={sub.maxMarks}
                          value={overrideMarksMap[sub.id] ?? String(sub.marksAwarded)}
                          onChange={(e) =>
                            setOverrideMarksMap((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                          className="sm:col-span-3 px-2.5 py-1.5 rounded-xl liquid-input font-mono"
                          placeholder={`0-${sub.maxMarks}`}
                        />
                        <input
                          type="text"
                          value={overrideFeedbackMap[sub.id] ?? ''}
                          onChange={(e) =>
                            setOverrideFeedbackMap((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                          className="sm:col-span-6 px-2.5 py-1.5 rounded-xl liquid-input"
                          placeholder="Instructor review note..."
                        />
                        <button
                          type="button"
                          disabled={savingReviewId === sub.id}
                          onClick={() => handleSaveSubmissionReview(sub.id, sub.marksAwarded)}
                          className="sm:col-span-3 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
                        >
                          {savingReviewId === sub.id ? 'Saving...' : 'Save Grade'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Authorized Shared Student Study PDFs & Cohort Career Readiness */}
            <div className="lg:col-span-5 space-y-6">
              <div className="animate-win-popup win-stagger-4 liquid-glass rounded-3xl p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-600 dark:text-sky-400" />
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Shared Student Study Materials ({phase2.sharedDocuments.length})
                  </h2>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Only documents explicitly shared by enrolled students appear here.
                </p>

                {phase2.sharedDocuments.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                    No student PDFs have been shared with you yet.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {phase2.sharedDocuments.map((doc) => (
                      <div
                        key={doc.id}
                        className="fluent-reveal p-3 rounded-2xl liquid-glass-subtle flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 dark:text-white truncate">
                            {doc.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {doc.studentName} · {doc.pageCount} pages
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleOpenSharedDoc(doc.id, doc.title)}
                          className="text-blue-600 dark:text-sky-400 font-bold hover:underline shrink-0 cursor-pointer"
                        >
                          Inspect
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {previewDocChunks && (
                  <div className="p-3 rounded-2xl bg-slate-950/90 border border-white/10 text-slate-100 text-[11px] space-y-2 max-h-44 overflow-y-auto">
                    <div className="flex justify-between font-bold text-sky-300">
                      <span>{previewDocChunks.title}</span>
                      <button
                        type="button"
                        onClick={() => setPreviewDocChunks(null)}
                        className="text-slate-400 hover:text-white cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    {previewDocChunks.chunks.map((ch) => (
                      <p key={ch.id} className="text-slate-300">
                        <strong className="text-white">[p.{ch.pageNumber}]</strong>{' '}
                        {ch.content.slice(0, 180)}...
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="animate-win-popup win-stagger-5 liquid-glass rounded-3xl p-6 space-y-3">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Cohort Career Readiness Insights
                </h2>
                {phase2.careerReadinessCohort.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No enrolled students have active Career Intelligence goals yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {phase2.careerReadinessCohort.map((cr) => (
                      <div
                        key={`${cr.studentId}-${cr.company}`}
                        className="fluent-reveal p-3 rounded-2xl liquid-glass-subtle flex items-center justify-between text-xs"
                      >
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white">
                            {cr.studentName}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {cr.company} · {cr.role} ({cr.assessedSkillsCount}/{cr.totalSkillsCount} assessed)
                          </p>
                        </div>
                        <span className="font-mono-tabular font-bold text-blue-700 dark:text-sky-400">
                          {cr.readinessScore !== null ? `${cr.readinessScore}%` : 'Pending'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
