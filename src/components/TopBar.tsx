import {useState} from 'react';
import {Menu, X} from 'lucide-react';
import type {AuthSession} from '../types';

interface TopBarProps {
  session: AuthSession | null;
  onNavigate: (path: string) => void;
}

export function TopBar({session, onNavigate}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function go(path: string, scrollTarget?: string) {
    setMobileMenuOpen(false);
    onNavigate(path);
    if (scrollTarget) {
      setTimeout(() => document.getElementById(scrollTarget)?.scrollIntoView({behavior: 'smooth'}), 60);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md no-print">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 py-3.5">
        {/* Zone 1: Single crisp brand lockup */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            go('/');
          }}
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#0B1528] whitespace-nowrap shrink-0"
        >
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#0B1528] text-white">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M5 17L12 5l7 12H5z" strokeLinejoin="round" />
              <circle cx="12" cy="14" r="1.5" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <span>EventStage</span>
        </a>

        {/* Zone 2: 4 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-slate-600">
          <a
            href="/#events"
            onClick={(e) => {
              e.preventDefault();
              go('/', 'events-directory');
            }}
            className="hover:text-[#0B1528] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Explore Events
          </a>
          <a
            href="/#workflow"
            onClick={(e) => {
              e.preventDefault();
              go('/', 'platform-workflow');
            }}
            className="hover:text-[#0B1528] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <a
            href={session?.role === 'org' ? '/dashboard' : '/login'}
            onClick={(e) => {
              e.preventDefault();
              go(session?.role === 'org' ? '/dashboard' : '/login');
            }}
            className="hover:text-[#0B1528] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {session?.role === 'org' ? 'Org Dashboard' : 'Org Login'}
          </a>
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              go('/admin');
            }}
            className="hover:text-[#0B1528] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Admin
          </a>
        </nav>

        {/* Zone 3: Single primary action button */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => go(session?.role === 'org' ? '/events/new' : '/signup')}
            className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
          >
            {session?.role === 'org' ? 'Create Event' : 'Register Organization'}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex md:hidden items-center justify-center rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 cursor-pointer min-h-[40px] min-w-[40px]"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav className="border-t border-slate-200 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col space-y-1 text-sm font-medium text-slate-700">
            <button
              type="button"
              onClick={() => go('/', 'events-directory')}
              className="rounded-lg px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              Explore Events
            </button>
            <button
              type="button"
              onClick={() => go('/', 'platform-workflow')}
              className="rounded-lg px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => go(session?.role === 'org' ? '/dashboard' : '/login')}
              className="rounded-lg px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              {session?.role === 'org' ? 'Organization Dashboard' : 'Organization Login'}
            </button>
            <button
              type="button"
              onClick={() => go('/admin')}
              className="rounded-lg px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              Platform Admin
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
