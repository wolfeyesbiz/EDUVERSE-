import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Compass, GitBranch, Sparkles, Target } from 'lucide-react';
import { signInWithGoogle } from '../lib/firebase.ts';
import { DisplaySettingsMenu, ThemeModeButton } from './ThemeToggle.tsx';

export function AuthLanding() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setError(null);
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign-in error:', err);
      setError('Google Sign-In was cancelled or blocked. Please allow popups and try again.');
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100 flex flex-col relative overflow-x-clip">
      {/* Ambient Liquid Glass Light Field */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-36 -left-24 w-[480px] h-[480px] rounded-full bg-sky-400/20 dark:bg-sky-500/16 blur-3xl" />
        <div className="absolute top-1/4 -right-28 w-[520px] h-[520px] rounded-full bg-indigo-400/18 dark:bg-indigo-600/16 blur-3xl" />
        <div className="absolute -bottom-32 left-1/3 w-[440px] h-[440px] rounded-full bg-blue-300/16 dark:bg-blue-700/14 blur-3xl" />
      </div>

      <header className="sticky top-0 z-20 px-4 sm:px-6 pt-3">
        <div className="max-w-7xl mx-auto rounded-2xl liquid-glass px-5 h-16 flex items-center justify-between gap-4">
          <span className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            EDUVERSE
          </span>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#how-it-works" className="hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0 transition-colors">
              How It Works
            </a>
            <a href="#vtu-coverage" className="hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0 transition-colors">
              VTU Curriculum
            </a>
            <a href="#learning-twin" className="hover:text-slate-950 dark:hover:text-white whitespace-nowrap shrink-0 transition-colors">
              Learning Twin
            </a>
            <Link to="/pitch" className="hover:text-blue-700 dark:hover:text-sky-300 whitespace-nowrap shrink-0 text-blue-600 dark:text-sky-400 font-semibold transition-colors">
              Pitch PPT
            </Link>
          </nav>
          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeModeButton />
            <DisplaySettingsMenu />
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={signingIn}
              className="tactile-btn px-5 py-2 text-sm font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-full shadow-[0_8px_22px_rgba(37,99,235,0.38)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {signingIn ? 'Signing in...' : 'Sign In'}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="max-w-7xl mx-auto px-6 py-12 lg:py-16 grid lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center animate-win-popup">
            <p className="text-xs font-semibold text-blue-700 dark:text-sky-400 tracking-wide mb-3">
              VTU B.E. Engineering Intelligence · 2022–2026 Schemes
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-[1.1] max-w-xl [text-wrap:balance]">
              Don&apos;t teach more. Find what&apos;s missing.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              EDUVERSE traces engineering assessment mistakes backward through VTU prerequisite
              graphs, pinpoints exact foundational gaps, and builds a step-by-step recovery path
              verified by reassessment.
            </p>

            {error && (
              <div className="mt-5 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-sm text-red-700 dark:text-red-300 font-medium">
                {error}
              </div>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={signingIn}
                className="tactile-btn fluent-reveal inline-flex items-center gap-3 px-6 py-3.5 text-base font-bold text-white bg-blue-600 hover:bg-blue-500 rounded-2xl shadow-[0_12px_30px_rgba(37,99,235,0.4)] cursor-pointer disabled:opacity-60"
              >
                <span>{signingIn ? 'Connecting to Google...' : 'Continue with Google'}</span>
                <ArrowRight className="w-5 h-5" />
              </button>
              <Link
                to="/pitch"
                className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-5 py-3.5 text-sm font-bold text-slate-800 dark:text-slate-100 liquid-glass-subtle rounded-2xl"
              >
                <span>View &amp; Download Pitch PPT</span>
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 pt-8 border-t border-slate-200/70 dark:border-white/10">
              <div className="fluent-reveal rounded-2xl liquid-glass-subtle p-3.5">
                <p className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
                  Sem 1–8
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  4 Years VTU Coverage
                </p>
              </div>
              <div className="fluent-reveal rounded-2xl liquid-glass-subtle p-3.5">
                <p className="font-mono-tabular text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  27+
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Prerequisite Links
                </p>
              </div>
              <div className="fluent-reveal rounded-2xl liquid-glass-subtle p-3.5">
                <p className="font-mono-tabular text-2xl font-bold text-blue-600 dark:text-sky-400">
                  100%
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Evidence Tracing
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 flex animate-win-popup win-stagger-2">
            <div className="fluent-reveal w-full rounded-3xl overflow-hidden liquid-glass p-2 flex flex-col">
              <img
                src="/src/assets/images/eduverse_hero_campus_1797490814697.jpg"
                alt="Connected engineering knowledge graph and learning pathways"
                referrerPolicy="no-referrer"
                className="w-full h-64 sm:h-80 lg:h-full object-cover rounded-2xl"
              />
            </div>
          </div>
        </section>

        <section id="how-it-works" className="py-14 border-t border-slate-200/70 dark:border-white/10">
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-10 animate-win-popup">
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                Explainable diagnostics built for engineering mastery
              </h2>
              <p className="mt-2 text-slate-600 dark:text-slate-300">
                Instead of opaque marks, every assessment updates an interactive conceptual twin.
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="fluent-reveal animate-win-popup win-stagger-1 p-6 rounded-3xl liquid-glass">
                <Target className="w-6 h-6 text-blue-600 dark:text-sky-400 mb-3" />
                <h3 className="font-display font-bold text-slate-900 dark:text-white">
                  01. Exam-Aligned Diagnostics
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Tactile questions drawn from 2022–2026 VTU exam cycles map every wrong option to a
                  specific conceptual misconception.
                </p>
              </div>

              <div id="learning-twin" className="fluent-reveal animate-win-popup win-stagger-2 p-6 rounded-3xl liquid-glass">
                <GitBranch className="w-6 h-6 text-emerald-600 dark:text-emerald-400 mb-3" />
                <h3 className="font-display font-bold text-slate-900 dark:text-white">
                  02. Cross-Year Learning Twin
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Struggling in Sem 6 Machine Learning? Trace root gaps backward to Sem 1 Linear
                  Algebra or Sem 3 Probability.
                </p>
              </div>

              <div id="vtu-coverage" className="fluent-reveal animate-win-popup win-stagger-3 p-6 rounded-3xl liquid-glass">
                <Compass className="w-6 h-6 text-amber-600 dark:text-amber-400 mb-3" />
                <h3 className="font-display font-bold text-slate-900 dark:text-white">
                  03. Ordered Recovery Path
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Fix missing prerequisites first with curated YouTube lessons, bite-sized refreshers,
                  and instant practice checks.
                </p>
              </div>

              <div id="faculty" className="fluent-reveal animate-win-popup win-stagger-4 p-6 rounded-3xl liquid-glass">
                <Sparkles className="w-6 h-6 text-indigo-600 dark:text-indigo-400 mb-3" />
                <h3 className="font-display font-bold text-slate-900 dark:text-white">
                  04. AI Tutor &amp; Cohort Insights
                </h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Ask the AI study coach for step-by-step explanations while faculty monitor
                  classroom-wide concept bottlenecks.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
