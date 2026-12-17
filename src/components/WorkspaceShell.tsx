import { useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Briefcase,
  ClipboardCheck,
  FileText,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  Presentation,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import type { EduverseUser } from '../types/eduverse.ts';
import { DisplaySettingsMenu, ThemeModeButton } from './ThemeToggle.tsx';

interface WorkspaceShellProps {
  user: EduverseUser;
  onSignOut: () => void;
  children: ReactNode;
}

export function WorkspaceShell({ user, onSignOut, children }: WorkspaceShellProps) {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isTeacher = user.role === 'teacher' || user.role === 'admin';

  const studentNav = [
    { to: '/overview', label: 'Overview', icon: LayoutDashboard },
    { to: '/learning-twin', label: 'My Learning Twin', icon: GitBranch },
    { to: '/path', label: 'Academic Learning', icon: BookOpen },
    { to: '/study-materials', label: 'My Study Materials', icon: FileText },
    { to: '/career', label: 'Career Intelligence', icon: Briefcase },
    { to: '/assessments', label: 'Assessments', icon: ClipboardCheck },
    { to: '/roadmap', label: 'Learning Roadmap', icon: MapIcon },
    { to: '/remediation', label: 'Remediation Studio', icon: Sparkles },
    { to: '/progress', label: 'Progress', icon: BarChart3 },
    { to: '/pitch', label: 'Pitch PPT', icon: Presentation },
  ];

  const teacherNav = [
    { to: '/teacher', label: 'Cohort Console', icon: UserCheck },
    { to: '/path', label: 'VTU Curriculum', icon: BookOpen },
    { to: '/learning-twin', label: 'Concept Graph', icon: GitBranch },
    { to: '/pitch', label: 'Pitch PPT', icon: Presentation },
    { to: '/onboarding', label: 'Profile Settings', icon: LayoutDashboard },
  ];

  const navItems = isTeacher ? teacherNav : studentNav;
  const currentTitle =
    navItems.find((n) => location.pathname === n.to || location.pathname.startsWith(n.to + '/'))
      ?.label ?? 'EDUVERSE Workspace';

  const renderLinks = (closeMobile?: () => void) => (
    <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active =
          location.pathname === item.to ||
          (item.to !== '/' && location.pathname.startsWith(item.to + '/'));
        return (
          <Link
            key={item.to}
            to={item.to}
            onClick={closeMobile}
            className={`fluent-reveal relative flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
              active
                ? 'liquid-glass-subtle bg-sky-500/14 dark:bg-sky-400/14 text-blue-700 dark:text-sky-200 border-sky-400/40 shadow-[0_6px_22px_-6px_rgba(56,189,248,0.35)]'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/5 hover:text-slate-950 dark:hover:text-white border border-transparent'
            }`}
          >
            {active && (
              <span
                aria-hidden="true"
                className="win-nav-indicator absolute left-1 top-1/2 -translate-y-1/2 w-1 h-5 rounded-full bg-blue-600 dark:bg-sky-400"
              />
            )}
            <Icon
              className={`w-4 h-4 shrink-0 transition-transform ${
                active
                  ? 'text-blue-600 dark:text-sky-300 scale-105'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100 flex relative overflow-x-clip">
      {/* Atmospheric Ambient Liquid Glass Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="absolute -top-32 -left-24 w-[440px] h-[440px] rounded-full bg-sky-400/18 dark:bg-sky-500/14 blur-3xl" />
        <div className="absolute top-1/3 -right-32 w-[520px] h-[520px] rounded-full bg-indigo-400/16 dark:bg-indigo-600/15 blur-3xl" />
        <div className="absolute -bottom-36 left-1/3 w-[480px] h-[480px] rounded-full bg-blue-300/15 dark:bg-blue-700/12 blur-3xl" />
      </div>

      {/* Desktop Workspace Liquid Glass Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 z-30 p-3">
        <div className="flex-1 flex flex-col rounded-3xl liquid-glass overflow-hidden">
          <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/70 dark:border-white/10">
            <Link
              to={isTeacher ? '/teacher' : '/overview'}
              className="font-display text-xl font-extrabold tracking-tight text-slate-900 dark:text-white"
            >
              EDUVERSE
            </Link>
            <span className="text-[11px] font-mono font-bold text-blue-700 dark:text-sky-300 bg-blue-500/12 dark:bg-sky-400/15 border border-blue-500/20 dark:border-sky-400/25 px-2.5 py-0.5 rounded-lg">
              {isTeacher ? 'FACULTY' : `SEM ${user.semester}`}
            </span>
          </div>

          {renderLinks()}

          <div className="p-3.5 border-t border-slate-200/70 dark:border-white/10 space-y-2.5 bg-white/30 dark:bg-black/20">
            <Link
              to="/onboarding"
              className="fluent-reveal block rounded-2xl p-2.5 liquid-glass-subtle hover:border-sky-400/40"
            >
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {user.name}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user.usn ? `${user.usn} · ${user.scheme}` : user.email}
              </p>
            </Link>
            <button
              type="button"
              onClick={onSignOut}
              className="tactile-btn fluent-reveal w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 liquid-glass-subtle hover:text-red-600 dark:hover:text-red-300 rounded-2xl cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] liquid-glass-elevated h-full flex flex-col z-10 rounded-r-3xl">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200/70 dark:border-white/10">
              <span className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                EDUVERSE
              </span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-xl text-slate-500 dark:text-slate-300 hover:bg-white/50 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderLinks(() => setMobileOpen(false))}
            <div className="p-4 border-t border-slate-200/70 dark:border-white/10">
              <button
                type="button"
                onClick={onSignOut}
                className="tactile-btn w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 liquid-glass-subtle rounded-2xl cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area with Floating Liquid Glass Top Header */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <div className="sticky top-0 z-20 px-4 sm:px-6 pt-3">
          <header className="h-14 rounded-2xl liquid-glass px-4 sm:px-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="lg:hidden p-2 rounded-xl liquid-glass-subtle text-slate-700 dark:text-slate-200 cursor-pointer"
                aria-label="Open navigation menu"
              >
                <Menu className="w-5 h-5" />
              </button>
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                {currentTitle}
              </h2>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400 mr-1">
                {user.department} · {user.scheme} Scheme
              </span>
              <ThemeModeButton />
              <DisplaySettingsMenu />
              <Link
                to="/onboarding"
                className="tactile-btn fluent-reveal text-xs font-semibold text-slate-700 dark:text-slate-100 hover:text-blue-600 dark:hover:text-sky-300 px-3 py-1.5 rounded-full liquid-glass-subtle"
              >
                Settings
              </Link>
            </div>
          </header>
        </div>

        <main key={location.pathname} className="flex-1 min-w-0 animate-win-popup">
          {children}
        </main>
      </div>
    </div>
  );
}
