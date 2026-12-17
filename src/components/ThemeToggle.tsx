import { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, Moon, Sun, Sparkles, Zap, Check } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.tsx';

export function ThemeModeButton({ compact = false }: { compact?: boolean }) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className="tactile-btn fluent-reveal inline-flex items-center gap-2 px-3 py-1.5 rounded-full liquid-glass-subtle text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer shrink-0"
    >
      <span
        className={`w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
          isDark
            ? 'bg-sky-500/20 text-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.45)]'
            : 'bg-amber-500/20 text-amber-600'
        }`}
      >
        {isDark ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
      </span>
      {!compact && <span>{isDark ? 'Dark' : 'Light'}</span>}
    </button>
  );
}

function WindowsToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative w-11 h-6 rounded-full transition-all duration-200 cursor-pointer shrink-0 border ${
        checked
          ? 'bg-sky-500 border-sky-400 shadow-[0_0_14px_rgba(56,189,248,0.55)]'
          : 'bg-slate-200 dark:bg-slate-800 border-slate-300 dark:border-slate-600'
      }`}
    >
      <span
        className={`absolute top-0.5 w-4.5 h-4.5 rounded-full transition-all duration-200 shadow-sm ${
          checked
            ? 'left-5.5 bg-white dark:bg-slate-950'
            : 'left-0.5 bg-slate-600 dark:bg-slate-300'
        }`}
      />
    </button>
  );
}

export function DisplaySettingsMenu() {
  const {
    theme,
    setTheme,
    revealGlow,
    setRevealGlow,
    animationsEnabled,
    setAnimationsEnabled,
  } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Appearance and Display Settings"
        className={`tactile-btn fluent-reveal inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full liquid-glass-subtle text-xs font-semibold cursor-pointer ${
          open
            ? 'text-sky-600 dark:text-sky-300 border-sky-400/50 shadow-[0_0_16px_rgba(56,189,248,0.28)]'
            : 'text-slate-700 dark:text-slate-200'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Display</span>
      </button>

      {open && (
        <div className="animate-win-popup absolute right-0 mt-2.5 w-80 sm:w-88 rounded-3xl liquid-glass-elevated p-4 z-50 space-y-3">
          <div className="flex items-center justify-between px-1 pb-1 border-b border-slate-200/70 dark:border-white/10">
            <div>
              <p className="font-display text-xs font-bold text-slate-900 dark:text-white">
                Display &amp; Personalization
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Liquid Glass · Windows Settings Controls
              </p>
            </div>
            <span className="text-[10px] font-mono-tabular font-semibold px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-300 border border-sky-400/25">
              {theme === 'dark' ? 'DARK' : 'LIGHT'}
            </span>
          </div>

          {/* Mode Selector Tiles */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`fluent-reveal rounded-2xl p-3 text-left border cursor-pointer transition-all ${
                theme === 'dark'
                  ? 'bg-sky-500/15 border-sky-400/50 shadow-[0_0_18px_rgba(56,189,248,0.22)]'
                  : 'liquid-glass-subtle border-slate-200/60 dark:border-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <Moon className="w-4 h-4 text-sky-400" />
                {theme === 'dark' && <Check className="w-3.5 h-3.5 text-sky-400" />}
              </div>
              <p className="text-xs font-bold text-slate-900 dark:text-white mt-2">Dark Mode</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Obsidian glass</p>
            </button>

            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`fluent-reveal rounded-2xl p-3 text-left border cursor-pointer transition-all ${
                theme === 'light'
                  ? 'bg-blue-500/12 border-blue-500/50 shadow-[0_0_16px_rgba(37,99,235,0.18)]'
                  : 'liquid-glass-subtle border-slate-200/60 dark:border-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <Sun className="w-4 h-4 text-amber-500" />
                {theme === 'light' && <Check className="w-3.5 h-3.5 text-blue-600" />}
              </div>
              <p className="text-xs font-bold text-slate-900 dark:text-white mt-2">Light Mode</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Frosted pearl</p>
            </button>
          </div>

          {/* Windows Settings Style Interactive Rows */}
          <div className="space-y-2">
            <div className="fluent-reveal rounded-2xl liquid-glass-subtle px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Fluent Reveal Glow
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Cursor light &amp; glowing borders
                  </p>
                </div>
              </div>
              <WindowsToggle
                checked={revealGlow}
                onChange={setRevealGlow}
                label="Toggle Fluent Reveal Glow"
              />
            </div>

            <div className="fluent-reveal rounded-2xl liquid-glass-subtle px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <Zap className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Pop-Up Animations
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Smooth option lift &amp; entry motion
                  </p>
                </div>
              </div>
              <WindowsToggle
                checked={animationsEnabled}
                onChange={setAnimationsEnabled}
                label="Toggle Pop-Up Animations"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
