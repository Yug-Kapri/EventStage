import {useCallback, useEffect, useState} from 'react';
import {AdminPanel} from './components/AdminPanel';
import {AuthViews} from './components/AuthViews';
import {CreateEventWizard} from './components/CreateEventWizard';
import {EventManageView} from './components/EventManageView';
import {OrgDashboard} from './components/OrgDashboard';
import {PlatformHome} from './components/PlatformHome';
import {PublicEventPage} from './components/PublicEventPage';
import {TicketConfirmationView} from './components/TicketConfirmationView';
import {TopBar} from './components/TopBar';
import {apiFetch} from './lib/api';
import type {AuthSession} from './types';

export default function App() {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const navigate = useCallback((nextPath: string) => {
    if (nextPath !== window.location.pathname) {
      window.history.pushState({}, '', nextPath);
    }
    setPathname(nextPath);
    window.scrollTo({top: 0, behavior: 'auto'});
  }, []);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    apiFetch<AuthSession>('/api/auth/me')
      .then((res) => setSession(res))
      .catch(() => setSession(null))
      .finally(() => setAuthChecked(true));
  }, []);

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-[#1D4ED8]" />
      </div>
    );
  }

  // Match routes cleanly
  if (pathname === '/admin') {
    return (
      <AdminPanel
        session={session}
        onNavigate={navigate}
        onSessionUpdate={(next) => setSession(next)}
      />
    );
  }

  if (pathname.startsWith('/event/')) {
    const slug = decodeURIComponent(pathname.slice('/event/'.length).split('/')[0] || '');
    return <PublicEventPage slug={slug} onNavigate={navigate} />;
  }

  if (pathname.startsWith('/ticket/')) {
    const code = decodeURIComponent(pathname.slice('/ticket/'.length).split('/')[0] || '');
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <TopBar session={session} onNavigate={navigate} />
        <TicketConfirmationView registrationCode={code} onNavigate={navigate} />
      </div>
    );
  }

  if (pathname === '/dashboard') {
    if (session?.role !== 'org') {
      return (
        <div className="min-h-screen bg-[#F8FAFC]">
          <TopBar session={session} onNavigate={navigate} />
          <AuthViews
            mode="login"
            onNavigate={navigate}
            onAuthSuccess={(s) => setSession(s)}
          />
        </div>
      );
    }
    return (
      <OrgDashboard
        session={session}
        onNavigate={navigate}
        onSessionUpdate={(next) => setSession(next)}
      />
    );
  }

  if (pathname === '/events/new') {
    if (session?.role !== 'org') {
      return (
        <div className="min-h-screen bg-[#F8FAFC]">
          <TopBar session={session} onNavigate={navigate} />
          <AuthViews
            mode="login"
            onNavigate={navigate}
            onAuthSuccess={(s) => setSession(s)}
          />
        </div>
      );
    }
    return <CreateEventWizard session={session} onNavigate={navigate} />;
  }

  const manageMatch = pathname.match(/^\/events\/([^/]+)\/manage$/);
  if (manageMatch) {
    if (session?.role !== 'org') {
      return (
        <div className="min-h-screen bg-[#F8FAFC]">
          <TopBar session={session} onNavigate={navigate} />
          <AuthViews
            mode="login"
            onNavigate={navigate}
            onAuthSuccess={(s) => setSession(s)}
          />
        </div>
      );
    }
    return (
      <EventManageView
        eventId={decodeURIComponent(manageMatch[1])}
        session={session}
        onNavigate={navigate}
        onSessionUpdate={(next) => setSession(next)}
      />
    );
  }

  if (pathname === '/login') {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <TopBar session={session} onNavigate={navigate} />
        <AuthViews mode="login" onNavigate={navigate} onAuthSuccess={(s) => setSession(s)} />
      </div>
    );
  }

  if (pathname === '/signup') {
    return (
      <div className="min-h-screen bg-[#F8FAFC]">
        <TopBar session={session} onNavigate={navigate} />
        <AuthViews mode="signup" onNavigate={navigate} onAuthSuccess={(s) => setSession(s)} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <TopBar session={session} onNavigate={navigate} />
      <PlatformHome session={session} onNavigate={navigate} />
    </div>
  );
}
