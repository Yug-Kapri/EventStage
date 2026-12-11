import {useState} from 'react';
import {Menu, Search, X} from 'lucide-react';
import type {AuthSession} from '../types';
import {BrandLogo} from './BrandLogo';

interface TopBarProps {
  session: AuthSession | null;
  onNavigate: (path: string) => void;
}

export function TopBar({session, onNavigate}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  function go(path: string, scrollTarget?: string, focusTarget?: string) {
    setMobileMenuOpen(false);
    onNavigate(path);
    if (scrollTarget) {
      let attempts = 0;
      const tryScroll = () => {
        const el = document.getElementById(scrollTarget);
        if (el) {
          el.scrollIntoView({
            behavior: 'smooth',
            block: scrollTarget === 'ticket-lookup' ? 'center' : 'start',
          });
          if (focusTarget) {
            setTimeout(() => {
              const input = document.getElementById(focusTarget) as HTMLInputElement | null;
              input?.focus({preventScroll: true});
            }, 350);
          }
          return;
        }
        if (attempts < 10) {
          attempts += 1;
          setTimeout(tryScroll, 50);
        }
      };
      setTimeout(tryScroll, 40);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/90 backdrop-blur-md no-print">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 sm:gap-6 px-4 sm:px-6 py-3">
        {/* Zone 1: Brand Logo */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            go('/');
          }}
          aria-label="EventStage Home"
          className="inline-flex items-center shrink-0 py-0.5"
        >
          <BrandLogo size="md" variant="light" />
        </a>

        {/* Zone 2: Concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-slate-600">
          <a
            href="/#events"
            onClick={(e) => {
              e.preventDefault();
              go('/', 'events-directory');
            }}
            className="hover:text-[#0B1528] transition-colors whitespace-nowrap shrink-0"
          >
            Browse Events
          </a>
          <a
            href="/#workflow"
            onClick={(e) => {
              e.preventDefault();
              go('/', 'platform-workflow');
            }}
            className="hover:text-[#0B1528] transition-colors whitespace-nowrap shrink-0"
          >
            For Organizers
          </a>
          <a
            href="/#ticket-lookup"
            onClick={(e) => {
              e.preventDefault();
              go('/', 'ticket-lookup', 'ticket-lookup-input');
            }}
            className="hover:text-[#0B1528] transition-colors whitespace-nowrap shrink-0"
          >
            Find Ticket
          </a>
          <a
            href="/admin"
            onClick={(e) => {
              e.preventDefault();
              go('/admin');
            }}
            className="hover:text-[#0B1528] transition-colors whitespace-nowrap shrink-0"
          >
            Admin
          </a>
        </nav>

        {/* Zone 3: Quick Search + Login + Primary CTA */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            aria-label="Search events"
            onClick={() => go('/', 'events-directory', 'events-search')}
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-[#0B1528] transition-colors cursor-pointer"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => go(session?.role === 'org' ? '/dashboard' : '/login')}
            className="hidden sm:inline-flex items-center justify-center rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0B1528] hover:bg-slate-50 transition-colors whitespace-nowrap cursor-pointer min-h-[36px]"
          >
            {session?.role === 'org' ? 'Dashboard' : 'Login'}
          </button>

          <button
            type="button"
            onClick={() => go(session?.role === 'org' ? '/events/new' : '/signup')}
            className="rounded-full bg-[#0B1528] px-3.5 sm:px-4.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#16233C] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[36px]"
          >
            {session?.role === 'org' ? (
              'Create Event'
            ) : (
              <>
                <span className="sm:hidden">Register Org</span>
                <span className="hidden sm:inline">Register Organization</span>
              </>
            )}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="inline-flex md:hidden items-center justify-center rounded-full border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 cursor-pointer min-h-[36px] min-w-[36px]"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav className="border-t border-slate-200/80 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col space-y-1 text-sm font-medium text-slate-700">
            <button
              type="button"
              onClick={() => go('/', 'events-directory')}
              className="rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              Browse Events
            </button>
            <button
              type="button"
              onClick={() => go('/', 'platform-workflow')}
              className="rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              For Organizers
            </button>
            <button
              type="button"
              onClick={() => go('/', 'ticket-lookup', 'ticket-lookup-input')}
              className="rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              Find QR Ticket
            </button>
            <button
              type="button"
              onClick={() => go(session?.role === 'org' ? '/dashboard' : '/login')}
              className="rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              {session?.role === 'org' ? 'Organization Dashboard' : 'Organization Login'}
            </button>
            <button
              type="button"
              onClick={() => go('/admin')}
              className="rounded-xl px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
            >
              Platform Admin
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
