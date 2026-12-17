import { Link, useLocation } from 'react-router-dom';
import type { EduverseUser } from '../types/eduverse.ts';

interface TopNavProps {
  user: EduverseUser;
  onSignOut: () => void;
}

export function TopNav({ user, onSignOut }: TopNavProps) {
  const location = useLocation();
  const isTeacher = user.role === 'teacher' || user.role === 'admin';

  const navItems = isTeacher
    ? [
        { to: '/teacher', label: 'Cohort Overview' },
        { to: '/path', label: 'Curriculum' },
        { to: '/learning-twin', label: 'Concept Graph' },
        { to: '/pitch', label: 'Pitch PPT' },
        { to: '/onboarding', label: 'Profile' },
      ]
    : [
        { to: '/path', label: 'Learning Path' },
        { to: '/learning-twin', label: 'Learning Twin' },
        { to: '/remediation', label: 'Remediation' },
        { to: '/progress', label: 'Progress' },
        { to: '/pitch', label: 'Pitch PPT' },
      ];

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        <Link
          to={isTeacher ? '/teacher' : '/path'}
          className="font-display text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          EDUVERSE
        </Link>

        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {navItems.map((item) => {
            const active =
              location.pathname === item.to ||
              (item.to !== '/' && location.pathname.startsWith(item.to));
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                  active
                    ? 'text-blue-600 font-semibold border-b-2 border-blue-600'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onSignOut}
            className="tactile-btn px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl border border-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Mobile compact single-row nav */}
      <nav className="md:hidden flex items-center gap-4 px-4 py-2 border-t border-slate-100 overflow-x-auto text-xs font-medium">
        {navItems.map((item) => {
          const active = location.pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`whitespace-nowrap shrink-0 py-1 ${
                active ? 'text-blue-600 font-semibold' : 'text-slate-600'
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
