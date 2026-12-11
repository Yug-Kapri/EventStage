import {useEffect, useMemo, useState, type FormEvent} from 'react';
import {
  BarChart3,
  Calendar,
  ExternalLink,
  Plus,
  Search,
  Upload,
  Users,
} from 'lucide-react';
import {ApiError, apiFetch, formatDateTime, formatEventDate, uploadFile} from '../lib/api';
import type {AuthSession, EventRecord, Organization, RegistrationRecord} from '../types';
import {OrgSidebar, type OrgNavKey} from './OrgSidebar';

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
  const [nav, setNav] = useState<OrgNavKey>('overview');
  const [eventFilter, setEventFilter] = useState<'upcoming' | 'past' | 'all'>('upcoming');
  const [searchQ, setSearchQ] = useState('');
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
      setProfileNotice('Organization settings updated.');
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

  const displayedEvents = useMemo(() => {
    if (!data) return [];
    const base =
      eventFilter === 'upcoming'
        ? data.upcomingEvents
        : eventFilter === 'past'
          ? data.pastEvents
          : data.allEvents;
    const q = searchQ.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (evt) =>
        evt.name.toLowerCase().includes(q) ||
        evt.category.toLowerCase().includes(q) ||
        evt.venue.toLowerCase().includes(q) ||
        evt.slug.toLowerCase().includes(q)
    );
  }, [data, eventFilter, searchQ]);

  const filteredRegistrations = useMemo(() => {
    const list = data?.recentRegistrations || [];
    const q = searchQ.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (r) =>
        r.participantName.toLowerCase().includes(q) ||
        r.participantEmail.toLowerCase().includes(q) ||
        r.registrationCode.toLowerCase().includes(q) ||
        (r.eventName || '').toLowerCase().includes(q)
    );
  }, [data?.recentRegistrations, searchQ]);

  const chartEvents = useMemo(() => (data?.allEvents || []).slice(0, 6), [data?.allEvents]);
  const maxChartRegs = Math.max(1, ...chartEvents.map((e) => e.totalRegistrations ?? 0));

  const currentOrgName = data?.organization.name || session.name;

  return (
    <div className="flex min-h-screen flex-col lg:flex-row bg-[#F8FAFC] overflow-x-hidden">
      <OrgSidebar
        orgName={currentOrgName}
        orgLogoUrl={data?.organization.logoUrl}
        activeNav={nav}
        onSelectNav={setNav}
        onNavigate={onNavigate}
        onLogout={handleLogout}
      />

      {/* Workspace Main Viewport */}
      <div className="flex-1 min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-8 py-3">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-2.5 sm:gap-3">
            <div className="relative flex-1 sm:max-w-xs md:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Search events or attendees..."
                className="w-full rounded-full border border-slate-200 bg-[#F8FAFC] py-2 pl-10 pr-4 text-xs text-slate-900 focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('/events/new')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap min-h-[36px]"
              >
                <Plus className="h-3.5 w-3.5" />
                Create New Event
              </button>

              <button
                type="button"
                onClick={() => setNav('profile')}
                title="Organization profile & settings"
                className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0B1528] font-display text-[11px] font-bold text-white">
                  {currentOrgName.slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[120px] truncate">{currentOrgName}</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 sm:px-8 py-6 sm:py-8">
          {error && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {nav === 'profile' ? (
            <div className="max-w-2xl space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1528]">
                  Organization Profile &amp; Settings
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Update the public organizer name, contact phone, logo, and bio shown across your event pages.
                </p>
              </div>

              <form
                onSubmit={handleProfileSave}
                className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              >
                {profileNotice && (
                  <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
                    {profileNotice}
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Organization Name *</label>
                    <input
                      type="text"
                      required
                      value={orgName}
                      onChange={(e) => setOrgName(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Phone *</label>
                    <input
                      type="tel"
                      required
                      value={orgPhone}
                      onChange={(e) => setOrgPhone(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Organization Logo</label>
                    <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <input
                        type="text"
                        value={orgLogo}
                        onChange={(e) => setOrgLogo(e.target.value)}
                        placeholder="https://... or upload an image"
                        className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                      />
                      <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0">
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
                    <label className="block text-xs font-medium text-slate-700">Organization Description</label>
                    <textarea
                      rows={3}
                      value={orgDesc}
                      onChange={(e) => setOrgDesc(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-6 flex justify-end border-t border-slate-100 pt-5">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="w-full sm:w-auto rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                  >
                    {savingProfile ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </form>
            </div>
          ) : loading ? (
            <div className="space-y-6">
              <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-200/70" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
                ))}
              </div>
              <div className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            </div>
          ) : nav === 'registrations' ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B1528]">
                    Recent Organization Registrations
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Latest free ticket sign-ups across all your published events. Click any row to manage that event.
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  {filteredRegistrations.length} recent record{filteredRegistrations.length === 1 ? '' : 's'}
                </span>
              </div>

              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                {filteredRegistrations.length === 0 ? (
                  <div className="p-12 text-center text-xs text-slate-500">
                    No matching participant registrations yet. Publish an event and share its public registration link.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
                          <th className="px-6 py-3.5 font-semibold">Registration ID</th>
                          <th className="px-4 py-3.5 font-semibold">Participant</th>
                          <th className="px-4 py-3.5 font-semibold">Event</th>
                          <th className="px-4 py-3.5 font-semibold">Ticket Tier</th>
                          <th className="px-6 py-3.5 font-semibold text-right">Submitted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredRegistrations.map((reg) => (
                          <tr
                            key={reg.id}
                            onClick={() => onNavigate(`/events/${reg.eventId}/manage`)}
                            className="cursor-pointer transition-colors hover:bg-slate-50/80"
                          >
                            <td className="px-6 py-3.5 font-mono font-semibold text-[#1D4ED8] tabular-nums">
                              {reg.registrationCode}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-slate-900">{reg.participantName}</div>
                              <div className="text-slate-500">{reg.participantEmail}</div>
                            </td>
                            <td className="px-4 py-3.5 font-medium text-slate-700">{reg.eventName}</td>
                            <td className="px-4 py-3.5 text-slate-600">{reg.ticketCategoryName}</td>
                            <td className="px-6 py-3.5 text-right font-mono text-slate-500 tabular-nums">
                              {formatDateTime(reg.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Welcome Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#0B1528]">
                    {nav === 'events' ? 'My Events' : `Welcome back, ${currentOrgName}`}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    {nav === 'events'
                      ? 'Manage landing pages, registration forms, ticket capacities, and attendee rosters.'
                      : "Here's what's happening with your events."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigate('/events/new')}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-1.5 rounded-full bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  Create New Event
                </button>
              </div>

              {nav === 'overview' && (
                <>
                  {/* 3-Card KPI Row matching Screen 2 (Total Events, Active Events, Total Registrations + Performance Trend) */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-12">
                    <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_6px_rgba(11,21,40,0.03)] xl:col-span-3">
                      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                        <Calendar className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Total Events</p>
                        <p className="mt-0.5 font-display text-3xl font-bold text-[#0B1528] tabular-nums">
                          {data?.stats.totalEvents ?? 0}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_6px_rgba(11,21,40,0.03)] xl:col-span-3">
                      <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#2563EB]">
                        <ExternalLink className="h-5 w-5" />
                      </span>
                      <div>
                        <p className="text-xs font-medium text-slate-500">Active Events</p>
                        <p className="mt-0.5 font-display text-3xl font-bold text-[#0B1528] tabular-nums">
                          {data?.stats.activeEvents ?? 0}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_2px_6px_rgba(11,21,40,0.03)] sm:col-span-2 xl:col-span-6">
                      <div className="flex items-center gap-4 shrink-0">
                        <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-[#2563EB]">
                          <Users className="h-5 w-5" />
                        </span>
                        <div>
                          <p className="text-xs font-medium text-slate-500">Total Registrations</p>
                          <p className="mt-0.5 font-display text-3xl font-bold text-[#0B1528] tabular-nums">
                            {data?.stats.totalRegistrations ?? 0}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">Across published &amp; closed events</p>
                        </div>
                      </div>

                      <div className="w-full sm:w-44 md:w-52 shrink-0">
                        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                          <span>Activity</span>
                          <BarChart3 className="h-3.5 w-3.5" />
                        </div>
                        {chartEvents.length === 0 ? (
                          <p className="text-xs text-slate-400">No events yet</p>
                        ) : (
                          (() => {
                            const pts =
                              chartEvents.length === 1
                                ? [{name: 'Start', totalRegistrations: 0}, ...chartEvents]
                                : chartEvents;
                            const w = 210;
                            const h = 52;
                            const coords = pts.map((ev, idx) => {
                              const count = ev.totalRegistrations ?? 0;
                              const x = (idx / Math.max(1, pts.length - 1)) * (w - 10) + 5;
                              const y = h - 6 - (count / maxChartRegs) * (h - 14);
                              return {x, y};
                            });
                            const line = coords
                              .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
                              .join(' ');
                            const area = `${line} L ${coords[coords.length - 1].x.toFixed(1)} ${h} L ${coords[0].x.toFixed(1)} ${h} Z`;
                            return (
                              <svg viewBox={`0 0 ${w} ${h}`} className="h-13 w-full overflow-visible">
                                <defs>
                                  <linearGradient id="esDashSparkGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.26" />
                                    <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
                                  </linearGradient>
                                </defs>
                                <path d={area} fill="url(#esDashSparkGrad)" />
                                <path
                                  d={line}
                                  fill="none"
                                  stroke="#2563EB"
                                  strokeWidth="2.4"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            );
                          })()
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Split View on Overview: Events + Recent Registrations */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
                {/* Events Panel */}
                <section
                  className={`${
                    nav === 'events' ? 'xl:col-span-12' : 'xl:col-span-7'
                  } rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_6px_rgba(11,21,40,0.03)] overflow-hidden`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 px-4 sm:px-5 py-4">
                    <h2 className="font-display text-base font-bold text-[#0B1528]">
                      {nav === 'events' ? 'All Organization Events' : 'Upcoming & Past Events'}
                    </h2>
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl bg-slate-100 p-1 max-w-full">
                      {(['upcoming', 'past', 'all'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setEventFilter(f)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap ${
                            eventFilter === f
                              ? 'bg-white text-[#0B1528] shadow-2xs'
                              : 'text-slate-600 hover:text-[#0B1528]'
                          }`}
                        >
                          {f} (
                          {f === 'upcoming'
                            ? data?.upcomingEvents.length || 0
                            : f === 'past'
                              ? data?.pastEvents.length || 0
                              : data?.allEvents.length || 0}
                          )
                        </button>
                      ))}
                    </div>
                  </div>

                  {displayedEvents.length === 0 ? (
                    <div className="p-10 text-center">
                      <Calendar className="mx-auto h-6 w-6 text-slate-400" />
                      <p className="mt-3 text-sm font-semibold text-[#0B1528]">No {eventFilter} events found</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Create an event to launch a landing page, dynamic form, and ticket capacity tracker.
                      </p>
                      <button
                        type="button"
                        onClick={() => onNavigate('/events/new')}
                        className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Create Event
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {displayedEvents.map((evt) => {
                        const regs = evt.totalRegistrations ?? 0;
                        const pct = evt.maxCapacity > 0 ? Math.min(100, Math.round((regs / evt.maxCapacity) * 100)) : 0;

                        return (
                          <div
                            key={evt.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 px-4 sm:px-5 py-4 hover:bg-slate-50/70 transition-colors"
                          >
                            <div className="flex items-center gap-3.5 min-w-0 flex-1">
                              {evt.bannerUrl && (
                                <img
                                  src={evt.bannerUrl}
                                  alt={evt.name}
                                  referrerPolicy="no-referrer"
                                  className="h-12 w-16 sm:h-13 sm:w-20 shrink-0 rounded-xl border border-slate-200 object-cover"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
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
                                  <span className="tabular-nums">{formatEventDate(evt.eventDate)}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="truncate">{evt.venue}</span>
                                </div>
                                <h3 className="mt-1 truncate font-display text-sm sm:text-base font-bold text-[#0B1528]">
                                  {evt.name}
                                </h3>
                                <p className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                                  /event/{evt.slug}
                                </p>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 sm:gap-4 w-full sm:w-auto pt-2.5 sm:pt-0 border-t border-slate-100 sm:border-t-0">
                              <div className="w-28">
                                <p className="font-mono text-xs font-semibold text-[#0B1528] tabular-nums">
                                  {regs} / {evt.maxCapacity} seats
                                </p>
                                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                  <div className="h-full bg-[#2563EB]" style={{width: `${pct}%`}} />
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                {evt.status === 'published' && (
                                  <button
                                    type="button"
                                    onClick={() => onNavigate(`/event/${evt.slug}`)}
                                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                                  >
                                    Live
                                    <ExternalLink className="h-3 w-3" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onNavigate(`/events/${evt.id}/manage`)}
                                  className="rounded-xl bg-[#0B1528] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#16233C] cursor-pointer"
                                >
                                  Manage
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Right Column: Recent Registrations Feed (Overview only) */}
                {nav === 'overview' && (
                  <section className="xl:col-span-5 rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
                    <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
                      <h2 className="font-display text-base font-bold text-[#0B1528]">Recent Registrations</h2>
                      <button
                        type="button"
                        onClick={() => setNav('registrations')}
                        className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        View All →
                      </button>
                    </div>

                    {filteredRegistrations.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-500">
                        No participant registrations recorded yet. Share a published event link to start collecting sign-ups.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {filteredRegistrations.slice(0, 6).map((reg) => {
                          const initials = reg.participantName
                            .split(' ')
                            .map((p) => p[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase();
                          return (
                            <button
                              key={reg.id}
                              type="button"
                              onClick={() => onNavigate(`/events/${reg.eventId}/manage`)}
                              className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left hover:bg-slate-50/70 transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 font-display text-xs font-bold text-[#0B1528]">
                                  {initials || 'P'}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-xs font-semibold text-[#0B1528]">
                                    {reg.participantName}
                                  </p>
                                  <p className="truncate text-[11px] text-slate-500">
                                    {reg.eventName} · {reg.ticketCategoryName}
                                  </p>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <p className="font-mono text-[11px] font-medium text-[#1D4ED8] tabular-nums">
                                  {reg.registrationCode}
                                </p>
                                <p className="font-mono text-[10px] text-slate-400 tabular-nums">
                                  {formatDateTime(reg.createdAt)}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </section>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
