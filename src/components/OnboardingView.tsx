import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { GraduationCap, Moon, Sparkles, Sun, Users, Zap } from 'lucide-react';
import { api } from '../lib/firebase.ts';
import { useTheme } from '../context/ThemeContext.tsx';
import type { EduverseUser } from '../types/eduverse.ts';

interface OnboardingViewProps {
  user: EduverseUser;
  onProfileUpdated: (updated: EduverseUser) => void;
}

export function OnboardingView({ user, onProfileUpdated }: OnboardingViewProps) {
  const navigate = useNavigate();
  const {
    isDark,
    toggleTheme,
    revealGlow,
    setRevealGlow,
    animationsEnabled,
    setAnimationsEnabled,
  } = useTheme();
  const [name, setName] = useState(user.name);
  const [role, setRole] = useState<'student' | 'teacher'>(
    user.role === 'teacher' ? 'teacher' : 'student',
  );
  const [usn, setUsn] = useState(user.usn ?? '');
  const [semester, setSemester] = useState<number>(user.semester || 4);
  const [scheme, setScheme] = useState(user.scheme || '2022');
  const [department, setDepartment] = useState(
    user.department || 'Computer Science & Engineering',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const { data } = await api.post<{ user: EduverseUser }>('/me/onboarding', {
        name,
        role,
        usn: role === 'student' ? usn : null,
        semester,
        scheme,
        department,
      });
      onProfileUpdated(data.user);
      navigate(data.user.role === 'teacher' ? '/teacher' : '/path');
    } catch (err) {
      console.error('Onboarding save failed:', err);
      setError('Could not save your profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      {/* Main Profile Settings Card */}
      <div className="animate-win-popup liquid-glass rounded-3xl p-6 sm:p-8">
        <div className="flex items-center gap-4 pb-6 border-b border-slate-200/70 dark:border-white/10">
          <img
            src="/src/assets/images/eduverse_scholar_mascot_1797490813257.jpg"
            alt="EDUVERSE Scholar Mascot"
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover border border-white/40 dark:border-white/15 shrink-0"
          />
          <div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white">
              {user.onboarded ? 'Workspace Profile & Settings' : 'Welcome to EDUVERSE'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              Set your VTU role, academic details, and display preferences.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-6">
          <div>
            <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-2">
              Select Your Workspace Role
            </label>
            <div className="grid sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => setRole('student')}
                className={`fluent-reveal p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  role === 'student'
                    ? 'bg-sky-500/15 border-sky-400/60 shadow-[0_0_24px_rgba(56,189,248,0.24)]'
                    : 'liquid-glass-subtle'
                }`}
              >
                <div className="flex items-center gap-2.5 font-display font-bold text-slate-900 dark:text-white">
                  <GraduationCap
                    className={`w-5 h-5 ${
                      role === 'student'
                        ? 'text-blue-600 dark:text-sky-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                  <span>VTU Engineering Student</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Take diagnostic assessments, explore your Learning Twin graph, and follow guided
                  remediation paths.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setRole('teacher')}
                className={`fluent-reveal p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                  role === 'teacher'
                    ? 'bg-emerald-500/15 border-emerald-400/60 shadow-[0_0_24px_rgba(16,185,129,0.22)]'
                    : 'liquid-glass-subtle'
                }`}
              >
                <div className="flex items-center gap-2.5 font-display font-bold text-slate-900 dark:text-white">
                  <Users
                    className={`w-5 h-5 ${
                      role === 'teacher'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  />
                  <span>Faculty / Instructor</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Create classes, enroll VTU students, analyze cohort gaps, and assign remediation
                  resources.
                </p>
              </button>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
                placeholder="e.g., Ananya Rao"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Department
              </label>
              <input
                type="text"
                required
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
              />
            </div>
          </div>

          {role === 'student' && (
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  VTU USN (Optional)
                </label>
                <input
                  type="text"
                  value={usn}
                  onChange={(e) => setUsn(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm font-mono uppercase"
                  placeholder="1RV23CS042"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  Current Semester
                </label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((sem) => (
                    <option key={sem} value={sem}>
                      Semester {sem} (Year {Math.ceil(sem / 2)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                  VTU Scheme
                </label>
                <select
                  value={scheme}
                  onChange={(e) => setScheme(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-2xl liquid-input text-sm"
                >
                  <option value="2022">2022 CBCS Scheme (2022–2026)</option>
                  <option value="2021">2021 Scheme</option>
                  <option value="2025">2025 Updated Scheme</option>
                </select>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="tactile-btn fluent-reveal px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-[0_10px_24px_rgba(37,99,235,0.38)] cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save & Continue'}
            </button>
          </div>
        </form>
      </div>

      {/* Windows Settings Personalization Section */}
      <section className="animate-win-popup win-stagger-2 liquid-glass rounded-3xl p-6 sm:p-8 space-y-3">
        <div className="pb-2">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Personalization &amp; Liquid Glass Display
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Configure Dark Mode, Fluent cursor lighting, and interactive option pop-up motion.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="fluent-reveal w-full rounded-2xl liquid-glass-subtle p-4 flex items-center justify-between gap-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-blue-600 dark:text-sky-300 flex items-center justify-center">
              {isDark ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-500" />}
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                App Appearance Mode
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Currently using {isDark ? 'Dark Liquid Glass' : 'Light Frosted Glass'}
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-xl text-xs font-bold bg-sky-500/15 text-blue-700 dark:text-sky-300 border border-sky-400/30">
            Switch to {isDark ? 'Light' : 'Dark'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setRevealGlow(!revealGlow)}
          className="fluent-reveal w-full rounded-2xl liquid-glass-subtle p-4 flex items-center justify-between gap-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-500/15 text-blue-600 dark:text-sky-300 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Fluent Cursor Reveal Glow
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Illuminate option borders and surfaces as your cursor moves across settings
              </p>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-xl text-xs font-bold border ${
              revealGlow
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/30'
                : 'bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300/40 dark:border-white/10'
            }`}
          >
            {revealGlow ? 'On' : 'Off'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setAnimationsEnabled(!animationsEnabled)}
          className="fluent-reveal w-full rounded-2xl liquid-glass-subtle p-4 flex items-center justify-between gap-4 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Smooth Option Pop-Up Motion
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Animate workspace cards, tabs, and option pop-ups on load and hover
              </p>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-xl text-xs font-bold border ${
              animationsEnabled
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/30'
                : 'bg-slate-200/60 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300/40 dark:border-white/10'
            }`}
          >
            {animationsEnabled ? 'On' : 'Reduced'}
          </span>
        </button>
      </section>
    </div>
  );
}
