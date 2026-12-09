import {useEffect, useState, type FormEvent} from 'react';
import {
  Calendar,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Upload,
} from 'lucide-react';
import {ApiError, apiFetch, formatDateTime, formatEventDate, uploadFile} from '../lib/api';
import type {AuthSession, EventRecord, Organization, RegistrationRecord} from '../types';

interface OrgDashboardProps {
  session: AuthSession;
  onNavigate: (path: string) => void;
  onSessionUpdate: (session: AuthSession | null) => void;
}

interface DashboardPayload {
  organization: Organization;
  stats: {
    totalEvents: number;
    activeEvents: number;
    totalRegistrations: number;
  };
  upcomingEvents: EventRecord[];
  pastEvents: EventRecord[];
  allEvents: EventRecord[];
  recentRegistrations: RegistrationRecord[];
}

export function OrgDashboard({session, onNavigate, onSessionUpdate}: OrgDashboardProps) {
  const [tab, setTab] = useState<'overview' | 'profile'>('overview');
  const [eventFilter, setEventFilter] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [orgName, setOrgName] = useState(session.organization?.name || session.name);
  const [orgPhone, setOrgPhone] = useState(session.organization?.phone || '');
  const [orgLogo, setOrgLogo] = useState(session.organization?.logoUrl || '');
  const [orgDesc, setOrgDesc] = useState(session.organization?.description || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');
    try {
      const payload = await apiFetch<DashboardPayload>('/api/org/dashboard');
      setData(payload);
      setOrgName(payload.organization.name);
      setOrgPhone(payload.organization.phone);
      setOrgLogo(payload.organization.logoUrl);
      setOrgDesc(payload.organization.description);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleLogout() {
    await apiFetch('/api/auth/logout', {method: 'POST'});
    onSessionUpdate(null);
    onNavigate('/');
  }

  async function handleProfileSave(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice('');
    setError('');
    try {
      const res = await apiFetch<{organization: Organization}>('/api/org/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name: orgName,
          phone: orgPhone,
          logoUrl: orgLogo,
          description: orgDesc,
        }),
      });
      setProfileNotice('Organization profile saved.');
      onSessionUpdate({...session, name: res.organization.name, organization: res.organization});
      loadDashboard();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleLogoUpload(file: File | undefined) {
    if (!file) return;
    try {
      const uploaded = await uploadFile(file);
      setOrgLogo(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logo upload failed.');
    }
  }

  const displayedEvents =
    !data
      ? []
      : eventFilter === 'upcoming'
        ? data.upcomingEvents
        : eventFilter === 'past'
          ? data.pastEvents
          : data.allEvents;

  return (
    <div className="flex min-h-screen bg-[#F8F9FB] overflow-x-hidden">
      {/* Left Sidebar (240px on desktop) */}
      <aside className="hidden w-60 shrink-0 flex-col justify-between border-r border-slate-200 bg-white lg:flex">
        <div>
          <div className="border-b border-slate-200 px-5 py-4">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="font-display text-base font-bold tracking-tight text-slate-900 cursor-pointer"
            >
              EventStage
            </button>
            <p className="mt-1 truncate text-xs text-slate-500">
              {data?.organization.name || session.name}
            </p>
          </div>

          <nav className="space-y-1 p-3">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                tab === 'overview' ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/events/new')}
              className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Create Event
            </button>
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors cursor-pointer ${
                tab === 'profile' ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Settings className="h-4 w-4" />
              Organization Profile
            </button>
          </nav>
        </div>

        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0">
        {/* Top Header */}
        <header className="border-b border-slate-200 bg-white px-4 sm:px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {data?.organization.logoUrl && (
                <img
                  src={data.organization.logoUrl}
                  alt={data.organization.name}
                  referrerPolicy="no-referrer"
                  className="h-9 w-9 rounded-md border border-slate-200 object-cover shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs text-slate-500">Organization Workspace</p>
                <h1 className="truncate font-display text-base sm:text-lg font-bold text-slate-900">
                  {tab === 'overview' ? data?.organization.name || session.name : 'Organization Profile'}
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('/events/new')}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 sm:px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] transition-colors cursor-pointer whitespace-nowrap min-h-[38px]"
            >
              <Plus className="h-3.5 w-3.5" />
              Create New Event
            </button>
          </div>

          {/* Mobile/Tablet Nav Strip */}
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 lg:hidden">
            <button
              type="button"
              onClick={() => setTab('overview')}
              className={`rounded px-3 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'overview' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`rounded px-3 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'profile' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              Profile
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="rounded px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Public Home
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="ml-auto rounded border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8">
          {error && (
            <div className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {tab === 'profile' ? (
            <form onSubmit={handleProfileSave} className="max-w-2xl rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
              <h2 className="font-display text-base font-semibold text-slate-900">Organization Settings</h2>
              <p className="mt-1 text-xs text-slate-500">
                Keep your public organizer identity and contact details current.
              </p>

              {profileNotice && (
                <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
                  {profileNotice}
                </div>
              )}

              <div className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Organization Name *</label>
                  <input
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Phone *</label>
                  <input
                    type="tel"
                    required
                    value={orgPhone}
                    onChange={(e) => setOrgPhone(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Logo URL</label>
                  <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <input
                      type="text"
                      value={orgLogo}
                      onChange={(e) => setOrgLogo(e.target.value)}
                      className="flex-1 rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1E40AF] focus:outline-none"
                    />
                    <label className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0">
                      <Upload className="h-3.5 w-3.5" />
                      Upload
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        className="hidden"
                        onChange={(e) => handleLogoUpload(e.target.files?.[0])}
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Description</label>
                  <textarea
                    rows={3}
                    value={orgDesc}
                    onChange={(e) => setOrgDesc(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full sm:w-auto rounded-md bg-[#1E40AF] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-60 cursor-pointer"
                >
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          ) : loading ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
                ))}
              </div>
              <div className="h-64 animate-pulse rounded-lg border border-slate-200 bg-white" />
            </div>
          ) : (
            <div className="space-y-8">
              {/* Metrics Row */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Total Events Created</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {data?.stats.totalEvents ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Active Published Events</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                    {data?.stats.activeEvents ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 bg-white p-5">
                  <p className="text-xs font-medium text-slate-500">Total Registrations</p>
                  <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {data?.stats.totalRegistrations ?? 0}
                  </p>
                </div>
              </div>

              {/* Events List Section */}
              <section className="rounded-lg border border-slate-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 sm:px-6 py-4">
                  <h2 className="font-display text-base font-semibold text-slate-900">Your Events</h2>
                  <div className="flex items-center gap-1 overflow-x-auto rounded-md bg-slate-100 p-1">
                    {(['upcoming', 'past', 'all'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setEventFilter(f)}
                        className={`rounded px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                          eventFilter === f ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {f} ({f === 'upcoming' ? data?.upcomingEvents.length || 0 : f === 'past' ? data?.pastEvents.length || 0 : data?.allEvents.length || 0})
                      </button>
                    ))}
                  </div>
                </div>

                {displayedEvents.length === 0 ? (
                  <div className="p-8 sm:p-10 text-center">
                    <Calendar className="mx-auto h-6 w-6 text-slate-400" />
                    <p className="mt-3 text-sm font-medium text-slate-900">No {eventFilter} events</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Create an event to build its landing page, registration form, and ticket tiers.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('/events/new')}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-[#1E40AF] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E3A8A] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Create First Event
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200">
                    {displayedEvents.map((evt) => {
                      const regs = evt.totalRegistrations ?? 0;
                      const pct = evt.maxCapacity > 0 ? Math.min(100, Math.round((regs / evt.maxCapacity) * 100)) : 0;

                      return (
                        <div
                          key={evt.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 sm:px-6 py-4 hover:bg-slate-50/70 transition-colors"
                        >
                          <div className="flex items-center gap-4 min-w-0 flex-1">
                            {evt.bannerUrl && (
                              <img
                                src={evt.bannerUrl}
                                alt={evt.name}
                                referrerPolicy="no-referrer"
                                className="hidden sm:block h-14 w-24 shrink-0 rounded-md border border-slate-200 object-cover"
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                                <span
                                  className={`font-semibold capitalize ${
                                    evt.status === 'published'
                                      ? 'text-emerald-700'
                                      : evt.status === 'takedown' || evt.status === 'cancelled'
                                        ? 'text-red-700'
                                        : evt.status === 'closed'
                                          ? 'text-amber-700'
                                          : 'text-slate-600'
                                  }`}
                                >
                                  {evt.status === 'takedown' ? 'Taken Down' : evt.status}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{evt.category}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">{formatEventDate(evt.eventDate)}</span>
                                <span aria-hidden="true">·</span>
                                <span className="capitalize">{evt.mode}</span>
                              </div>
                              <h3 className="mt-1 truncate font-display text-base font-semibold text-slate-900">
                                {evt.name}
                              </h3>
                              <p className="mt-0.5 truncate font-mono text-xs text-slate-500">
                                /event/{evt.slug}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between sm:justify-end gap-4 sm:gap-6 w-full sm:w-auto pt-2 sm:pt-0 border-t border-slate-100 sm:border-t-0">
                            <div className="w-28">
                              <p className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                                {regs} / {evt.maxCapacity} seats
                              </p>
                              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                <div className="h-full bg-[#1E40AF]" style={{width: `${pct}%`}} />
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {evt.status === 'published' && (
                                <button
                                  type="button"
                                  onClick={() => onNavigate(`/event/${evt.slug}`)}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                                >
                                  Public Page
                                  <ExternalLink className="h-3 w-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onNavigate(`/events/${evt.id}/manage`)}
                                className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
                              >
                                Manage Event
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Recent Registrations */}
              <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                <div className="border-b border-slate-200 px-4 sm:px-6 py-4">
                  <h2 className="font-display text-base font-semibold text-slate-900">Recent Registrations</h2>
                </div>

                {!data || data.recentRegistrations.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-500">
                    No participant registrations recorded yet. Share a published event link to start collecting sign-ups.
                  </div>
                ) : (
                  <>
                    {/* Mobile stacked cards */}
                    <div className="divide-y divide-slate-100 md:hidden">
                      {data.recentRegistrations.map((reg) => (
                        <div
                          key={reg.id}
                          onClick={() => onNavigate(`/events/${reg.eventId}/manage`)}
                          className="p-4 space-y-1.5 cursor-pointer hover:bg-slate-50"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-semibold text-[#1E40AF]">{reg.registrationCode}</span>
                            <span className="text-slate-500">{reg.ticketCategoryName}</span>
                          </div>
                          <p className="text-sm font-semibold text-slate-900">{reg.participantName}</p>
                          <p className="text-xs text-slate-600 truncate">{reg.participantEmail}</p>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
                            <span className="truncate pr-2">{reg.eventName}</span>
                            <span className="font-mono shrink-0">{formatDateTime(reg.createdAt)}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden md:block overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                            <th className="px-6 py-3 font-medium">Registration ID</th>
                            <th className="px-4 py-3 font-medium">Participant</th>
                            <th className="px-4 py-3 font-medium">Event</th>
                            <th className="px-4 py-3 font-medium">Ticket</th>
                            <th className="px-6 py-3 font-medium text-right">Submitted</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.recentRegistrations.map((reg) => (
                            <tr
                              key={reg.id}
                              onClick={() => onNavigate(`/events/${reg.eventId}/manage`)}
                              className="cursor-pointer hover:bg-slate-50/70"
                            >
                              <td className="px-6 py-3 font-mono font-medium text-[#1E40AF] tabular-nums">
                                {reg.registrationCode}
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-medium text-slate-900">{reg.participantName}</div>
                                <div className="text-slate-500">{reg.participantEmail}</div>
                              </td>
                              <td className="px-4 py-3 text-slate-700">{reg.eventName}</td>
                              <td className="px-4 py-3 text-slate-700">{reg.ticketCategoryName}</td>
                              <td className="px-6 py-3 text-right font-mono text-slate-500 tabular-nums">
                                {formatDateTime(reg.createdAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
