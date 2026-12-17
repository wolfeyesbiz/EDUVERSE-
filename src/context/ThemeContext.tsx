import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type ThemeMode = 'dark' | 'light';

interface ThemeContextValue {
  theme: ThemeMode;
  isDark: boolean;
  revealGlow: boolean;
  animationsEnabled: boolean;
  setTheme: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  setRevealGlow: (enabled: boolean) => void;
  setAnimationsEnabled: (enabled: boolean) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const THEME_STORAGE_KEY = 'eduverse_theme';
const GLOW_STORAGE_KEY = 'eduverse_reveal_glow';
const ANIM_STORAGE_KEY = 'eduverse_animations';

function readStoredTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // ignore storage restrictions
  }
  return 'dark';
}

function readStoredBool(key: string, fallback: boolean): boolean {
  try {
    const val = localStorage.getItem(key);
    if (val === 'true') return true;
    if (val === 'false') return false;
  } catch {
    // ignore
  }
  return fallback;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>(readStoredTheme);
  const [revealGlow, setRevealGlowState] = useState<boolean>(() =>
    readStoredBool(GLOW_STORAGE_KEY, true),
  );
  const [animationsEnabled, setAnimationsEnabledState] = useState<boolean>(() =>
    readStoredBool(ANIM_STORAGE_KEY, true),
  );

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    root.style.colorScheme = theme;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (revealGlow) {
      root.classList.add('fluent-glow-enabled');
    } else {
      root.classList.remove('fluent-glow-enabled');
    }
    try {
      localStorage.setItem(GLOW_STORAGE_KEY, String(revealGlow));
    } catch {
      // ignore
    }
  }, [revealGlow]);

  useEffect(() => {
    const root = document.documentElement;
    if (animationsEnabled) {
      root.classList.remove('reduce-motion');
    } else {
      root.classList.add('reduce-motion');
    }
    try {
      localStorage.setItem(ANIM_STORAGE_KEY, String(animationsEnabled));
    } catch {
      // ignore
    }
  }, [animationsEnabled]);

  // Global delegated pointer tracking for Windows Settings Fluent Reveal cursor glow
  useEffect(() => {
    if (!revealGlow) return;

    const handlePointerMove = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const fluentEl = target?.closest?.('.fluent-reveal') as HTMLElement | null;
      if (!fluentEl) return;
      const rect = fluentEl.getBoundingClientRect();
      fluentEl.style.setProperty('--mx', `${e.clientX - rect.left}px`);
      fluentEl.style.setProperty('--my', `${e.clientY - rect.top}px`);
    };

    document.addEventListener('pointermove', handlePointerMove, { passive: true });
    return () => document.removeEventListener('pointermove', handlePointerMove);
  }, [revealGlow]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      isDark: theme === 'dark',
      revealGlow,
      animationsEnabled,
      setTheme: setThemeState,
      toggleTheme: () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark')),
      setRevealGlow: setRevealGlowState,
      setAnimationsEnabled: setAnimationsEnabledState,
    }),
    [theme, revealGlow, animationsEnabled],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside a ThemeProvider');
  }
  return ctx;
}
