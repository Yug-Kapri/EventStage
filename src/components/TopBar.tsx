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
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm no-print">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 py-3.5 sm:py-4">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            go('/');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          EventStage
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <a
            href="/#events"
            onClick={(e) => {
              e.preventDefault();
              go('/', 'events-directory');
            }}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Explore Events
          </a>
          <a
            href="/#workflow"
            onClick={(e) => {
              e.preventDefault();
              go('/', 'platform-workflow');
            }}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <a
            href="/login"
            onClick={(e) => {
              e.preventDefault();
              go(session?.role === 'org' ? '/dashboard' : '/login');
            }}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            {session?.role === 'org' ? 'Org Dashboard' : 'Org Login'}
          </a>
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              go('/admin');
            }}
            className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Admin
          </a>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => go(session?.role === 'org' ? '/events/new' : '/signup')}
            className="rounded-lg bg-[#1E40AF] px-3.5 sm:px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
          >
            {session?.role === 'org' ? 'Create Event' : 'Host an Event'}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 cursor-pointer min-h-[40px] min-w-[40px]"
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
              className="rounded-md px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              Explore Events
            </button>
            <button
              type="button"
              onClick={() => go('/', 'platform-workflow')}
              className="rounded-md px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => go(session?.role === 'org' ? '/dashboard' : '/login')}
              className="rounded-md px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              {session?.role === 'org' ? 'Organization Dashboard' : 'Organization Login'}
            </button>
            <button
              type="button"
              onClick={() => go('/admin')}
              className="rounded-md px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              Platform Admin
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
