import {useEffect, useMemo, useState, type FormEvent} from 'react';
import {ArrowLeft, ExternalLink, LogOut, Search, ShieldAlert} from 'lucide-react';
import {ApiError, apiFetch, formatEventDate} from '../lib/api';
import type {AuthSession, EventRecord, Organization} from '../types';
import {BrandLogo} from './BrandLogo';

interface AdminPanelProps {
  session: AuthSession | null;
  onNavigate: (path: string) => void;
  onSessionUpdate: (session: AuthSession | null) => void;
}

interface AdminOverview {
  stats: {
    totalOrganizations: number;
    activeOrganizations: number;
    totalEvents: number;
    publishedEvents: number;
    totalRegistrations: number;
  };
  organizations: (Organization & {eventCount: number; registrationCount: number})[];
  events: EventRecord[];
}

export function AdminPanel({session, onNavigate, onSessionUpdate}: AdminPanelProps) {
  const [statusInfo, setStatusInfo] = useState<{configured: boolean; envManaged: boolean} | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [name, setName] = useState('Platform Administrator');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [orgSearch, setOrgSearch] = useState('');
  const [eventSearch, setEventSearch] = useState('');
  const [takedownTarget, setTakedownTarget] = useState<string | null>(null);
  const [takedownReason, setTakedownReason] = useState('');

  async function loadAdminData() {
    setLoading(true);
    setError('');
    try {
      const status = await apiFetch<{configured: boolean; envManaged: boolean}>('/api/admin/status');
      setStatusInfo(status);
      if (session?.role === 'admin') {
        const data = await apiFetch<AdminOverview>('/api/admin/overview');
        setOverview(data);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not load admin panel.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAdminData();
  }, [session?.role]);

  const filteredOrgs = useMemo(() => {
    const q = orgSearch.trim().toLowerCase();
    return (overview?.organizations || []).filter(
      (o) => !q || o.name.toLowerCase().includes(q) || o.email.toLowerCase().includes(q)
    );
  }, [overview?.organizations, orgSearch]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return (overview?.events || []).filter(
      (e) =>
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.slug.toLowerCase().includes(q) ||
        (e.organizationName || '').toLowerCase().includes(q)
    );
  }, [overview?.events, eventSearch]);

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const endpoint = statusInfo?.configured ? '/api/auth/admin/login' : '/api/admin/claim';
      const payload = statusInfo?.configured ? {email, password} : {name, email, password};
      const auth = await apiFetch<AuthSession>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onSessionUpdate(auth);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Admin authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function toggleOrgStatus(orgId: string, nextActive: boolean) {
    setError('');
    try {
      await apiFetch(`/api/admin/organizations/${orgId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({isActive: nextActive}),
      });
      loadAdminData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update organization status.');
    }
  }

  async function handleEventModeration(eventId: string, action: 'takedown' | 'restore') {
    setError('');
    try {
      await apiFetch(`/api/admin/events/${eventId}/takedown`, {
        method: 'PATCH',
        body: JSON.stringify({
          action,
          reason: action === 'takedown' ? takedownReason : '',
        }),
      });
      setTakedownTarget(null);
      setTakedownReason('');
      loadAdminData();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Moderation update failed.');
    }
  }

  async function handleLogout() {
    await apiFetch('/api/auth/logout', {method: 'POST'});
    onSessionUpdate(null);
    onNavigate('/');
  }

  if (loading && !statusInfo) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-16">
        <div className="h-64 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    );
  }

  if (session?.role !== 'admin') {
    const isClaimMode = statusInfo ? !statusInfo.configured : false;
    return (
      <main className="mx-auto max-w-md px-4 py-10 sm:px-6 sm:py-16">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </button>

        <form onSubmit={handleAuthSubmit} className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-8">
          <div className="flex items-center gap-2 text-slate-900">
            <ShieldAlert className="h-5 w-5 text-[#1D4ED8]" />
            <h1 className="font-display text-lg font-bold">
              {isClaimMode ? 'Claim Platform Admin Account' : 'Platform Admin Login'}
            </h1>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {isClaimMode
              ? 'First-run setup: create the platform administrator account to manage organizations and moderate published events. Once claimed, this setup locks automatically.'
              : 'Sign in with your platform administrator credentials to inspect organizations, events, and registrations.'}
          </p>

          {error && (
            <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          <div className="mt-5 space-y-4">
            {isClaimMode && (
              <div>
                <label className="block text-xs font-medium text-slate-700">Admin Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700">Admin Email *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@platform.com"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Password *</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-6 w-full rounded-md bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
          >
            {submitting
              ? 'Processing...'
              : isClaimMode
                ? 'Initialize Admin Account'
                : 'Sign In as Platform Admin'}
          </button>
        </form>
      </main>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F8FAFC]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <button
              type="button"
              aria-label="EventStage Home"
              onClick={() => onNavigate('/')}
              className="inline-flex items-center cursor-pointer shrink-0"
            >
              <BrandLogo size="sm" variant="light" />
            </button>
            <span className="text-slate-300 shrink-0">/</span>
            <span className="truncate text-xs font-semibold text-slate-700">Platform Admin Console</span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <span className="hidden sm:inline text-xs text-slate-500">{session.email}</span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8 space-y-6 sm:space-y-8">
        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {/* Platform Stats */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Total Organizations</p>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {overview?.stats.totalOrganizations ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Active Organizations</p>
            <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
              {overview?.stats.activeOrganizations ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Total Events</p>
            <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {overview?.stats.totalEvents ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5">
            <p className="text-xs font-medium text-slate-500">Platform Registrations</p>
            <p className="mt-2 font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums">
              {overview?.stats.totalRegistrations ?? 0}
            </p>
          </div>
        </div>

        {/* Organizations Table */}
        <section className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6">
            <h2 className="font-display text-base font-bold text-slate-900">Organizations</h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={orgSearch}
                onChange={(e) => setOrgSearch(e.target.value)}
                placeholder="Filter organizations..."
                className="w-full rounded-md border border-slate-300 py-2 sm:py-1.5 pl-8 pr-3 text-xs focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>
          <div className="md:hidden divide-y divide-slate-100">
            {filteredOrgs.map((org) => (
              <div key={org.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{org.name}</p>
                    <p className="text-slate-600 break-all">{org.email}</p>
                    <p className="font-mono text-[11px] text-slate-400">{org.phone}</p>
                  </div>
                  <span className={`font-semibold shrink-0 ${org.isActive ? 'text-emerald-700' : 'text-red-700'}`}>
                    {org.isActive ? 'Active' : 'Deactivated'}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-mono text-slate-600 tabular-nums">
                    {org.eventCount} events · {org.registrationCount} regs
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleOrgStatus(org.id, !org.isActive)}
                    className={`rounded border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      org.isActive
                        ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    {org.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="px-6 py-3 font-medium">Organization</th>
                  <th className="px-4 py-3 font-medium">Email &amp; Phone</th>
                  <th className="px-4 py-3 font-medium text-right">Events</th>
                  <th className="px-4 py-3 font-medium text-right">Registrations</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrgs.map((org) => (
                  <tr key={org.id}>
                    <td className="px-6 py-3.5 font-semibold text-slate-900">{org.name}</td>
                    <td className="px-4 py-3.5 text-slate-600">
                      <div>{org.email}</div>
                      <div className="font-mono text-[11px] text-slate-400">{org.phone}</div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">{org.eventCount}</td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">{org.registrationCount}</td>
                    <td className="px-4 py-3.5">
                      <span className={`font-semibold ${org.isActive ? 'text-emerald-700' : 'text-red-700'}`}>
                        {org.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => toggleOrgStatus(org.id, !org.isActive)}
                        className={`rounded border px-3 py-1 text-xs font-semibold cursor-pointer ${
                          org.isActive
                            ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {org.isActive ? 'Deactivate' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Events Moderation Table */}
        <section className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-6">
            <h2 className="font-display text-base font-bold text-slate-900">All Platform Events</h2>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
                placeholder="Filter events or orgs..."
                className="w-full rounded-md border border-slate-300 py-2 sm:py-1.5 pl-8 pr-3 text-xs focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>
          <div className="md:hidden divide-y divide-slate-100">
            {filteredEvents.map((evt) => (
              <div key={evt.id} className="p-4 space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 break-words">{evt.name}</p>
                    <p className="font-mono text-[11px] text-slate-400 break-all">/event/{evt.slug}</p>
                    <p className="mt-1 text-slate-600">{evt.organizationName}</p>
                  </div>
                  <span
                    className={`font-semibold capitalize shrink-0 ${
                      evt.status === 'takedown'
                        ? 'text-red-700'
                        : evt.status === 'published'
                          ? 'text-emerald-700'
                          : 'text-slate-600'
                    }`}
                  >
                    {evt.status === 'takedown' ? 'Taken Down' : evt.status}
                  </span>
                </div>
                <div className="flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums">
                  <span>{formatEventDate(evt.eventDate)}</span>
                  <span>
                    {evt.totalRegistrations ?? 0} / {evt.maxCapacity} seats
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {evt.status === 'published' && (
                    <button
                      type="button"
                      onClick={() => onNavigate(`/event/${evt.slug}`)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      View
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  )}
                  {evt.status === 'takedown' ? (
                    <button
                      type="button"
                      onClick={() => handleEventModeration(evt.id, 'restore')}
                      className="rounded border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                    >
                      Restore
                    </button>
                  ) : takedownTarget === evt.id ? (
                    <div className="flex w-full flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={takedownReason}
                        onChange={(e) => setTakedownReason(e.target.value)}
                        placeholder="Takedown reason..."
                        className="flex-1 min-w-[140px] rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleEventModeration(evt.id, 'takedown')}
                        className="rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setTakedownTarget(null)}
                        className="px-2 py-1.5 text-xs text-slate-500 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setTakedownTarget(evt.id)}
                      className="rounded border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      Take Down
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                  <th className="px-6 py-3 font-medium">Event</th>
                  <th className="px-4 py-3 font-medium">Organization</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium text-right">Registrations</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-6 py-3 font-medium text-right">Moderation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEvents.map((evt) => (
                  <tr key={evt.id}>
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-slate-900">{evt.name}</div>
                      <div className="font-mono text-[11px] text-slate-400">/event/{evt.slug}</div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">{evt.organizationName}</td>
                    <td className="px-4 py-3.5 font-mono text-slate-600 tabular-nums">
                      {formatEventDate(evt.eventDate)}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      {evt.totalRegistrations ?? 0} / {evt.maxCapacity}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`font-semibold capitalize ${
                          evt.status === 'takedown'
                            ? 'text-red-700'
                            : evt.status === 'published'
                              ? 'text-emerald-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {evt.status === 'takedown' ? 'Taken Down' : evt.status}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {evt.status === 'published' && (
                          <button
                            type="button"
                            onClick={() => onNavigate(`/event/${evt.slug}`)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            View
                            <ExternalLink className="h-3 w-3" />
                          </button>
                        )}
                        {evt.status === 'takedown' ? (
                          <button
                            type="button"
                            onClick={() => handleEventModeration(evt.id, 'restore')}
                            className="rounded border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          >
                            Restore
                          </button>
                        ) : takedownTarget === evt.id ? (
                          <div className="inline-flex items-center gap-2">
                            <input
                              type="text"
                              value={takedownReason}
                              onChange={(e) => setTakedownReason(e.target.value)}
                              placeholder="Takedown reason..."
                              className="w-40 rounded border border-slate-300 px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleEventModeration(evt.id, 'takedown')}
                              className="rounded bg-red-700 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setTakedownTarget(null)}
                              className="text-xs text-slate-500 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setTakedownTarget(evt.id)}
                            className="rounded border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            Take Down
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
