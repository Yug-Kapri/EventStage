import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Download,
  ExternalLink,
  Mail,
  MapPin,
  Pencil,
  Plus,
  Search,
  Ticket,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {ApiError, apiFetch, formatDateTime, formatEventDate, uploadFile} from '../lib/api';
import type {
  AuthSession,
  EmailLogRecord,
  EventMode,
  EventRecord,
  EventStatus,
  FormField,
  LandingPageConfig,
  RegistrationRecord,
  TicketCategory,
} from '../types';
import {FormBuilder} from './FormBuilder';
import {LandingPageBuilder} from './LandingPageBuilder';
import {OrgSidebar} from './OrgSidebar';
import {TicketManager} from './TicketManager';

interface EventManageViewProps {
  eventId: string;
  session?: AuthSession | null;
  onNavigate: (path: string) => void;
  onSessionUpdate?: (session: AuthSession | null) => void;
}

type ManageTab =
  | 'overview'
  | 'landing'
  | 'form'
  | 'tickets'
  | 'participants'
  | 'details'
  | 'emails';

export function EventManageView({
  eventId,
  session,
  onNavigate,
  onSessionUpdate,
}: EventManageViewProps) {
  const [tab, setTab] = useState<ManageTab>('overview');
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [landingPage, setLandingPage] = useState<LandingPageConfig | null>(null);
  const [formFields, setFormFields] = useState<FormField[]>([]);
  const [ticketCategories, setTicketCategories] = useState<TicketCategory[]>([]);
  const [timeline, setTimeline] = useState<{day: string; count: number}[]>([]);

  const [participants, setParticipants] = useState<RegistrationRecord[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [selectedParticipant, setSelectedParticipant] = useState<RegistrationRecord | null>(null);
  const [hoveredTimelineIndex, setHoveredTimelineIndex] = useState<number | null>(null);

  const [emails, setEmails] = useState<EmailLogRecord[]>([]);
  const [selectedEmail, setSelectedEmail] = useState<EmailLogRecord | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [editDetails, setEditDetails] = useState<{
    name: string;
    slug: string;
    category: string;
    description: string;
    eventDate: string;
    startTime: string;
    endTime: string;
    mode: EventMode;
    venue: string;
    onlineLink: string;
    organizerName: string;
    contactEmail: string;
    contactPhone: string;
    bannerUrl: string;
    logoUrl: string;
    galleryUrls: string[];
    promoVideoUrl: string;
  } | null>(null);
  const [savingDetails, setSavingDetails] = useState(false);
  const [detailsNotice, setDetailsNotice] = useState('');

  const loadBundle = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch<{
        event: EventRecord;
        landingPage: LandingPageConfig;
        formFields: FormField[];
        ticketCategories: TicketCategory[];
        registrationsOverTime: {day: string; count: number}[];
      }>(`/api/events/${eventId}`);
      setEvent(data.event);
      setLandingPage(data.landingPage);
      setFormFields(data.formFields);
      setTicketCategories(data.ticketCategories);
      setTimeline(data.registrationsOverTime);
      setEditDetails({
        name: data.event.name,
        slug: data.event.slug,
        category: data.event.category,
        description: data.event.description,
        eventDate: data.event.eventDate,
        startTime: data.event.startTime,
        endTime: data.event.endTime,
        mode: data.event.mode,
        venue: data.event.venue,
        onlineLink: data.event.onlineLink,
        organizerName: data.event.organizerName,
        contactEmail: data.event.contactEmail,
        contactPhone: data.event.contactPhone,
        bannerUrl: data.event.bannerUrl,
        logoUrl: data.event.logoUrl,
        galleryUrls: data.event.galleryUrls,
        promoVideoUrl: data.event.promoVideoUrl,
      });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load event.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    loadBundle();
  }, [loadBundle]);

  const loadParticipants = useCallback(async () => {
    const params = new URLSearchParams();
    if (searchQ.trim()) params.set('q', searchQ.trim());
    if (filterCat) params.set('ticketCategoryId', filterCat);
    if (filterDate) params.set('date', filterDate);
    try {
      const res = await apiFetch<{registrations: RegistrationRecord[]}>(
        `/api/events/${eventId}/registrations?${params.toString()}`
      );
      setParticipants(res.registrations);
    } catch {
      setParticipants([]);
    }
  }, [eventId, searchQ, filterCat, filterDate]);

  useEffect(() => {
    if (tab === 'overview' || tab === 'participants') {
      loadParticipants();
    } else if (tab === 'emails') {
      apiFetch<{emails: EmailLogRecord[]}>(`/api/events/${eventId}/emails`)
        .then((res) => setEmails(res.emails))
        .catch(() => setEmails([]));
    }
  }, [tab, eventId, loadParticipants]);

  async function handleLogout() {
    await apiFetch('/api/auth/logout', {method: 'POST'});
    onSessionUpdate?.(null);
    onNavigate('/');
  }

  async function changeStatus(status: EventStatus) {
    setError('');
    try {
      const res = await apiFetch<{event: EventRecord}>(`/api/events/${eventId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({status}),
      });
      setEvent(res.event);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Status update failed.');
    }
  }

  async function handleDeleteEvent() {
    setError('');
    try {
      await apiFetch(`/api/events/${eventId}`, {method: 'DELETE'});
      onNavigate('/dashboard');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete event.');
    }
  }

  async function handleSaveDetails(e: FormEvent) {
    e.preventDefault();
    if (!editDetails) return;
    setSavingDetails(true);
    setDetailsNotice('');
    setError('');
    try {
      const res = await apiFetch<{event: EventRecord}>(`/api/events/${eventId}`, {
        method: 'PUT',
        body: JSON.stringify(editDetails),
      });
      setEvent(res.event);
      setDetailsNotice('Event details saved.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save event details.');
    } finally {
      setSavingDetails(false);
    }
  }

  function copyPublicUrl() {
    if (!event) return;
    const url = `${window.location.origin}/event/${event.slug}`;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  const orgName = session?.organization?.name || session?.name || event?.organizerName || 'Organization';
  const orgLogo = session?.organization?.logoUrl;

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col lg:flex-row bg-[#F8FAFC]">
        <OrgSidebar
          orgName={orgName}
          orgLogoUrl={orgLogo}
          activeNav="events"
          onSelectNav={() => onNavigate('/dashboard')}
          onNavigate={onNavigate}
          onLogout={onSessionUpdate ? handleLogout : undefined}
        />
        <div className="flex-1 px-6 py-10 space-y-6">
          <div className="h-14 w-80 animate-pulse rounded-2xl bg-slate-200" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (!event || !landingPage) {
    return (
      <div className="flex min-h-screen flex-col lg:flex-row bg-[#F8FAFC]">
        <OrgSidebar
          orgName={orgName}
          orgLogoUrl={orgLogo}
          activeNav="events"
          onSelectNav={() => onNavigate('/dashboard')}
          onNavigate={onNavigate}
          onLogout={onSessionUpdate ? handleLogout : undefined}
        />
        <div className="flex-1 px-6 py-24 text-center">
          <p className="text-sm font-medium text-red-700">{error || 'Event not found.'}</p>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="mt-4 rounded-xl bg-[#0B1528] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const totalRegs = event.totalRegistrations ?? 0;
  const maxCap = Math.max(1, event.maxCapacity);
  const remainingSeats = event.remainingSeats ?? Math.max(0, maxCap - totalRegs);
  const fillPercent = Math.min(100, Math.round((totalRegs / maxCap) * 100));

  // Build smooth SVG chart coordinates for Registrations Over Time
  const chartPoints = timeline.length === 1 ? [{day: 'Start', count: 0}, ...timeline] : timeline;
  const maxTimeline = Math.max(1, ...chartPoints.map((t) => t.count));
  const svgWidth = 640;
  const svgHeight = 200;
  const padX = 24;
  const padY = 20;
  const plotW = svgWidth - padX * 2;
  const plotH = svgHeight - padY * 2;

  const coords = chartPoints.map((pt, idx) => {
    const x =
      chartPoints.length <= 1
        ? padX + plotW / 2
        : padX + (idx / (chartPoints.length - 1)) * plotW;
    const y = padY + plotH - (pt.count / maxTimeline) * plotH;
    return {x, y, ...pt};
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padY + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padY + plotH).toFixed(1)} Z`
      : '';

  const activePoint =
    hoveredTimelineIndex !== null && coords[hoveredTimelineIndex]
      ? coords[hoveredTimelineIndex]
      : coords.length > 0
        ? coords[coords.length - 1]
        : null;

  return (
    <div className="flex min-h-screen flex-col lg:flex-row bg-[#F8FAFC] overflow-x-hidden">
      <OrgSidebar
        orgName={orgName}
        orgLogoUrl={orgLogo}
        activeNav="events"
        onSelectNav={() => onNavigate('/dashboard')}
        onNavigate={onNavigate}
        onLogout={onSessionUpdate ? handleLogout : undefined}
      />

      <div className="flex-1 min-w-0">
        {/* Top Management Header */}
        <header className="border-b border-slate-200/80 bg-white">
          <div className="mx-auto max-w-[1400px] px-4 py-4 sm:px-8">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1528] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to My Events
              </button>

              <button
                type="button"
                onClick={copyPublicUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-mono text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                {copiedLink ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                {copiedLink ? 'Public URL Copied' : `/event/${event.slug}`}
              </button>
            </div>

            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start sm:items-center gap-4 min-w-0">
                <img
                  src={event.bannerUrl || '/src/assets/images/event_techfest_banner_1796748980893.jpg'}
                  alt={event.name}
                  referrerPolicy="no-referrer"
                  className="hidden sm:block h-14 w-24 shrink-0 rounded-xl border border-slate-200 object-cover"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="truncate font-display text-lg sm:text-xl font-bold tracking-tight text-[#0B1528]">
                      {event.name}
                    </h1>
                    <span
                      className={`text-xs font-semibold capitalize shrink-0 ${
                        event.status === 'published'
                          ? 'text-emerald-700'
                          : event.status === 'takedown' || event.status === 'cancelled'
                            ? 'text-red-700'
                            : event.status === 'closed'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                      }`}
                    >
                      · {event.status === 'takedown' ? 'Taken Down' : event.status}
                    </span>
                  </div>

                  <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Calendar className="h-3.5 w-3.5 text-slate-400" />
                      {formatEventDate(event.eventDate)} · {event.startTime}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      {event.venue}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {event.status === 'published' && (
                  <button
                    type="button"
                    onClick={() => onNavigate(`/event/${event.slug}`)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    View Public Page
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setTab('details')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit Event
                </button>

                <a
                  href={`/api/events/${event.id}/registrations/export`}
                  download
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </a>

                {event.status === 'draft' || event.status === 'closed' ? (
                  <button
                    type="button"
                    onClick={() => changeStatus('published')}
                    className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] shadow-xs cursor-pointer"
                  >
                    Publish Event
                  </button>
                ) : event.status === 'published' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => changeStatus('closed')}
                      className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                    >
                      Close Registrations
                    </button>
                    <button
                      type="button"
                      onClick={() => changeStatus('draft')}
                      className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Unpublish
                    </button>
                  </>
                ) : null}
              </div>
            </div>

            {/* Underline Navigation Tabs */}
            <nav className="mt-5 flex gap-6 overflow-x-auto border-t border-slate-100 pt-3 text-xs font-semibold">
              {(
                [
                  {id: 'overview', label: 'Overview'},
                  {id: 'landing', label: 'Landing Page'},
                  {id: 'form', label: 'Registration Form'},
                  {id: 'tickets', label: 'Tickets & Capacity'},
                  {id: 'participants', label: `Participants (${totalRegs})`},
                  {id: 'details', label: 'Details & Media'},
                  {id: 'emails', label: 'Email Outbox'},
                ] as {id: ManageTab; label: string}[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`whitespace-nowrap pb-2 border-b-2 transition-colors cursor-pointer ${
                    tab === item.id
                      ? 'border-[#1D4ED8] text-[#1D4ED8]'
                      : 'border-transparent text-slate-500 hover:text-[#0B1528]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-8 sm:py-8">
          {error && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}

          {event.status === 'takedown' && (
            <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              Platform Takedown Notice: {event.takedownReason || 'This event was taken down by an administrator.'}
            </div>
          )}

          {tab === 'overview' && (
            <div className="space-y-6">
              {/* KPI Stat Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Total Registrations</span>
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-[#1D4ED8]">
                      <Users className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2.5">
                    <p className="font-mono text-3xl font-bold text-[#0B1528] tabular-nums">
                      {totalRegs}
                    </p>
                    <span className="text-xs font-semibold text-emerald-700 tabular-nums">
                      {fillPercent}% filled
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Seats Remaining</span>
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#4338CA]">
                      <Ticket className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-1.5">
                    <p className="font-mono text-3xl font-bold text-[#0B1528] tabular-nums">
                      {remainingSeats}
                    </p>
                    <span className="font-mono text-sm font-semibold text-slate-400 tabular-nums">
                      / {maxCap}
                    </span>
                  </div>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-[#1D4ED8] transition-all"
                      style={{width: `${fillPercent}%`}}
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500">Ticket Categories</span>
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                      <TrendingUp className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <p className="font-mono text-3xl font-bold text-[#0B1528] tabular-nums">
                      {ticketCategories.length}
                    </p>
                    <span className="text-xs text-slate-500">Free tiers active</span>
                  </div>
                </div>
              </div>

              {/* Analytics Charts + Category Capacity */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                {/* Registrations Over Time SVG Area Chart */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#0B1528]">
                        Registrations Over Time
                      </h2>
                      <p className="text-xs text-slate-500">
                        Daily registration velocity across all free ticket categories
                      </p>
                    </div>
                    {activePoint && timeline.length > 0 && (
                      <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-right">
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {activePoint.day === 'Start' ? 'Baseline' : activePoint.day}
                        </p>
                        <p className="text-xs font-bold text-[#1D4ED8] tabular-nums">
                          {activePoint.count} {activePoint.count === 1 ? 'registration' : 'registrations'}
                        </p>
                      </div>
                    )}
                  </div>

                  {timeline.length === 0 ? (
                    <div className="mt-6 flex h-48 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center">
                      <TrendingUp className="h-6 w-6 text-slate-400" />
                      <p className="mt-2 text-xs font-medium text-slate-600">
                        Registrations over time will appear here as attendees sign up.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4">
                      <svg
                        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                        className="h-52 w-full overflow-visible"
                        aria-label="Registrations over time chart"
                      >
                        <defs>
                          <linearGradient id="esRegAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#1D4ED8" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="#1D4ED8" stopOpacity="0.01" />
                          </linearGradient>
                        </defs>

                        {/* Horizontal subtle grid lines */}
                        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                          const y = padY + plotH * (1 - ratio);
                          return (
                            <line
                              key={ratio}
                              x1={padX}
                              y1={y}
                              x2={svgWidth - padX}
                              y2={y}
                              stroke="#E2E8F0"
                              strokeDasharray={ratio === 0 ? undefined : '4 4'}
                              strokeWidth="1"
                            />
                          );
                        })}

                        {/* Area Fill */}
                        <path d={areaPath} fill="url(#esRegAreaGrad)" />

                        {/* Main Line */}
                        <path
                          d={linePath}
                          fill="none"
                          stroke="#1D4ED8"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />

                        {/* Data Nodes */}
                        {coords.map((pt, idx) => {
                          const isHovered =
                            hoveredTimelineIndex === idx ||
                            (hoveredTimelineIndex === null && idx === coords.length - 1);
                          return (
                            <g
                              key={`${pt.day}-${idx}`}
                              className="cursor-pointer"
                              onMouseEnter={() => setHoveredTimelineIndex(idx)}
                              onMouseLeave={() => setHoveredTimelineIndex(null)}
                            >
                              <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                              <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={isHovered ? 5.5 : 4}
                                fill={isHovered ? '#1D4ED8' : '#FFFFFF'}
                                stroke="#1D4ED8"
                                strokeWidth="2.5"
                              />
                              <text
                                x={pt.x}
                                y={svgHeight - 2}
                                textAnchor="middle"
                                className="fill-slate-400 font-mono text-[10px]"
                              >
                                {pt.day === 'Start' ? '' : pt.day.slice(5)}
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  )}
                </section>

                {/* Ticket Categories Progress Breakdown */}
                <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-[#0B1528]">
                      Ticket Categories
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('tickets')}
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Manage Tiers
                    </button>
                  </div>

                  <div className="mt-5 space-y-4">
                    {ticketCategories.map((cat) => {
                      const pct =
                        cat.quantity > 0
                          ? Math.min(100, Math.round((cat.registeredCount / cat.quantity) * 100))
                          : 0;
                      const left = Math.max(0, cat.quantity - cat.registeredCount);
                      return (
                        <div key={cat.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[#0B1528]">{cat.name}</span>
                            <span className="font-mono text-slate-600 tabular-nums">
                              {cat.registeredCount} / {cat.quantity} ({left} left)
                            </span>
                          </div>
                          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                            <div
                              className="h-full rounded-full bg-[#1D4ED8] transition-all"
                              style={{width: `${pct}%`}}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* Participants Table Preview in Overview */}
              <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0B1528]">Participants</h2>
                    <p className="text-xs text-slate-500">
                      Search attendees, filter by ticket category or registration date, or inspect full submissions
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                    <div className="relative flex-1 min-w-[200px] lg:w-56">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={searchQ}
                        onChange={(e) => setSearchQ(e.target.value)}
                        placeholder="Search name, email, phone..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <select
                      value={filterCat}
                      onChange={(e) => setFilterCat(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                    >
                      <option value="">All Tickets</option>
                      {ticketCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={filterDate}
                      onChange={(e) => setFilterDate(e.target.value)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setTab('participants')}
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-slate-50 cursor-pointer"
                    >
                      Open Full Table
                    </button>
                  </div>
                </div>

                {participants.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
                    No matching participants yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500">
                          <th className="px-6 py-3 font-semibold">#</th>
                          <th className="px-4 py-3 font-semibold">Participant</th>
                          <th className="px-4 py-3 font-semibold">Phone</th>
                          <th className="px-4 py-3 font-semibold">Ticket Type</th>
                          <th className="px-6 py-3 font-semibold text-right">Registered On</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {participants.slice(0, 8).map((p, idx) => (
                          <tr
                            key={p.id}
                            onClick={() => {
                              setSelectedParticipant(p);
                              setTab('participants');
                            }}
                            className="cursor-pointer hover:bg-slate-50 transition-colors"
                          >
                            <td className="px-6 py-3.5 font-mono text-slate-400 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-[#0B1528]">{p.participantName}</div>
                              <div className="text-slate-500">{p.participantEmail}</div>
                            </td>
                            <td className="px-4 py-3.5 font-mono text-slate-600 tabular-nums">
                              {p.participantPhone}
                            </td>
                            <td className="px-4 py-3.5 font-medium text-[#1D4ED8]">
                              {p.ticketCategoryName}
                            </td>
                            <td className="px-6 py-3.5 text-right font-mono text-slate-500 tabular-nums">
                              {formatDateTime(p.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Event Lifecycle Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
                <div>
                  <h3 className="text-sm font-bold text-[#0B1528]">Event Lifecycle Controls</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Cancel the event to keep participant records while halting new registrations, or permanently remove it.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {event.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => changeStatus('cancelled')}
                      className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                    >
                      Cancel Event
                    </button>
                  )}
                  {confirmingDelete ? (
                    <div className="inline-flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDeleteEvent}
                        className="rounded-xl bg-red-700 px-4 py-2 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
                      >
                        Confirm Permanent Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmingDelete(false)}
                        className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                      >
                        Keep Event
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Event
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'landing' && (
            <LandingPageBuilder
              event={event}
              initialLandingPage={landingPage}
              formFields={formFields}
              ticketCategories={ticketCategories}
              onSaved={(updated) => setLandingPage(updated)}
              onEventUpdated={(updatedEvent) => setEvent(updatedEvent)}
              onStatusChange={changeStatus}
            />
          )}

          {tab === 'form' && (
            <FormBuilder
              eventId={event.id}
              eventName={event.name}
              initialFields={formFields}
              onSaved={(updated) => setFormFields(updated)}
            />
          )}

          {tab === 'tickets' && (
            <TicketManager
              event={event}
              initialCategories={ticketCategories}
              onSaved={(cats, updEvt) => {
                setTicketCategories(cats);
                setEvent(updEvt);
              }}
            />
          )}

          {tab === 'participants' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto flex-1">
                  <div className="relative w-full sm:w-auto sm:min-w-[220px] sm:flex-1 sm:max-w-sm">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={searchQ}
                      onChange={(e) => setSearchQ(e.target.value)}
                      placeholder="Search name, email, phone, ID..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <select
                    value={filterCat}
                    onChange={(e) => setFilterCat(e.target.value)}
                    className="w-full sm:w-auto rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <option value="">All Ticket Categories</option>
                    {ticketCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="w-full sm:w-auto rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  />
                </div>

                <a
                  href={`/api/events/${event.id}/registrations/export`}
                  download
                  className="inline-flex w-full sm:w-auto justify-center items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </a>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
                <div
                  className={`${
                    selectedParticipant ? 'lg:col-span-7' : 'lg:col-span-12'
                  } overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs`}
                >
                  {participants.length === 0 ? (
                    <div className="p-12 text-center text-xs text-slate-500">
                      No matching participants found.
                    </div>
                  ) : (
                    <>
                      <div className="md:hidden divide-y divide-slate-100">
                        {participants.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setSelectedParticipant(p)}
                            className={`w-full p-4 text-left text-xs transition-colors cursor-pointer ${
                              selectedParticipant?.id === p.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-mono font-semibold text-[#1D4ED8] tabular-nums">
                                  {p.registrationCode}
                                </p>
                                <p className="mt-1 font-semibold text-[#0B1528]">{p.participantName}</p>
                                <p className="text-slate-500 break-all">{p.participantEmail}</p>
                              </div>
                              <span className="font-medium text-slate-700 shrink-0">
                                {p.ticketCategoryName}
                              </span>
                            </div>
                            <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums">
                              <span>{p.participantPhone}</span>
                              <span>{formatDateTime(p.createdAt)}</span>
                            </div>
                          </button>
                        ))}
                      </div>
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500">
                              <th className="px-5 py-3 font-semibold">Registration ID</th>
                              <th className="px-4 py-3 font-semibold">Participant</th>
                              <th className="px-4 py-3 font-semibold">Phone</th>
                              <th className="px-4 py-3 font-semibold">Ticket</th>
                              <th className="px-5 py-3 font-semibold text-right">Date</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {participants.map((p) => (
                              <tr
                                key={p.id}
                                onClick={() => setSelectedParticipant(p)}
                                className={`cursor-pointer transition-colors ${
                                  selectedParticipant?.id === p.id ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                                }`}
                              >
                                <td className="px-5 py-3.5 font-mono font-semibold text-[#1D4ED8] tabular-nums">
                                  {p.registrationCode}
                                </td>
                                <td className="px-4 py-3.5">
                                  <div className="font-semibold text-[#0B1528]">{p.participantName}</div>
                                  <div className="text-slate-500">{p.participantEmail}</div>
                                </td>
                                <td className="px-4 py-3.5 font-mono text-slate-600 tabular-nums">
                                  {p.participantPhone}
                                </td>
                                <td className="px-4 py-3.5 font-medium text-slate-700">
                                  {p.ticketCategoryName}
                                </td>
                                <td className="px-5 py-3.5 text-right font-mono text-slate-500 tabular-nums">
                                  {formatDateTime(p.createdAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>

                {selectedParticipant && (
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs lg:col-span-5">
                    <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                      <div>
                        <p className="font-mono text-xs font-semibold text-[#1D4ED8]">
                          {selectedParticipant.registrationCode}
                        </p>
                        <h3 className="mt-0.5 font-display text-base font-bold text-[#0B1528]">
                          {selectedParticipant.participantName}
                        </h3>
                        <p className="text-xs text-slate-500">{selectedParticipant.ticketCategoryName}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedParticipant(null)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <dl className="mt-4 space-y-3 text-xs">
                      {Object.entries(selectedParticipant.responses).map(([key, value]) => {
                        const label = formFields.find((f) => f.fieldKey === key)?.label || key;
                        const display = Array.isArray(value) ? value.join(', ') : String(value || '—');
                        return (
                          <div key={key} className="border-b border-slate-100 pb-2">
                            <dt className="font-medium text-slate-500">{label}</dt>
                            <dd className="mt-0.5 font-medium text-[#0B1528] break-words">
                              {display.startsWith('/uploads/') ? (
                                <a
                                  href={display}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#1D4ED8] underline"
                                >
                                  View Uploaded File
                                </a>
                              ) : (
                                display
                              )}
                            </dd>
                          </div>
                        );
                      })}
                    </dl>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'details' && editDetails && (
            <form
              onSubmit={handleSaveDetails}
              className="max-w-3xl rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <h2 className="font-display text-base font-bold text-[#0B1528]">
                  Edit Event Details &amp; Media
                </h2>
                {detailsNotice && <span className="text-xs font-semibold text-emerald-700">{detailsNotice}</span>}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Event Name *</label>
                  <input
                    type="text"
                    required
                    value={editDetails.name}
                    onChange={(e) => setEditDetails({...editDetails, name: e.target.value})}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Public URL Slug *</label>
                  <input
                    type="text"
                    required
                    value={editDetails.slug}
                    onChange={(e) => setEditDetails({...editDetails, slug: e.target.value})}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Category *</label>
                <select
                  value={editDetails.category}
                  onChange={(e) => setEditDetails({...editDetails, category: e.target.value})}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                >
                  <option>Technology &amp; Engineering</option>
                  <option>Design &amp; Product</option>
                  <option>Workshop</option>
                  <option>Hackathon</option>
                  <option>Business &amp; Leadership</option>
                  <option>Community Meetup</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={editDetails.description}
                  onChange={(e) => setEditDetails({...editDetails, description: e.target.value})}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Date</label>
                  <input
                    type="date"
                    value={editDetails.eventDate}
                    onChange={(e) => setEditDetails({...editDetails, eventDate: e.target.value})}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Start</label>
                  <input
                    type="time"
                    value={editDetails.startTime}
                    onChange={(e) => setEditDetails({...editDetails, startTime: e.target.value})}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">End</label>
                  <input
                    type="time"
                    value={editDetails.endTime}
                    onChange={(e) => setEditDetails({...editDetails, endTime: e.target.value})}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Mode</label>
                  <select
                    value={editDetails.mode}
                    onChange={(e) => setEditDetails({...editDetails, mode: e.target.value as EventMode})}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                  >
                    <option value="offline">Offline</option>
                    <option value="online">Online</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Venue / Location</label>
                  <input
                    type="text"
                    value={editDetails.venue}
                    onChange={(e) => setEditDetails({...editDetails, venue: e.target.value})}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              {(editDetails.mode === 'online' || editDetails.mode === 'hybrid') && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Online Stream / Meeting Link
                  </label>
                  <input
                    type="url"
                    value={editDetails.onlineLink}
                    onChange={(e) => setEditDetails({...editDetails, onlineLink: e.target.value})}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Organizer Name *</label>
                  <input
                    type="text"
                    required
                    value={editDetails.organizerName}
                    onChange={(e) => setEditDetails({...editDetails, organizerName: e.target.value})}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Contact Email *</label>
                  <input
                    type="email"
                    required
                    value={editDetails.contactEmail}
                    onChange={(e) => setEditDetails({...editDetails, contactEmail: e.target.value})}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Contact Phone *</label>
                  <input
                    type="tel"
                    required
                    value={editDetails.contactPhone}
                    onChange={(e) => setEditDetails({...editDetails, contactPhone: e.target.value})}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Banner Image</label>
                  <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center gap-2">
                    <input
                      type="text"
                      value={editDetails.bannerUrl}
                      onChange={(e) => setEditDetails({...editDetails, bannerUrl: e.target.value})}
                      className="w-full min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    />
                    <label className="inline-flex justify-center items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0">
                      <Upload className="h-3.5 w-3.5" /> Upload
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const res = await uploadFile(f);
                          setEditDetails({...editDetails, bannerUrl: res.url});
                        }}
                      />
                    </label>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Event Logo</label>
                  <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center gap-2">
                    <input
                      type="text"
                      value={editDetails.logoUrl}
                      onChange={(e) => setEditDetails({...editDetails, logoUrl: e.target.value})}
                      className="w-full min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    />
                    <label className="inline-flex justify-center items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0">
                      <Upload className="h-3.5 w-3.5" /> Upload
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const res = await uploadFile(f);
                          setEditDetails({...editDetails, logoUrl: res.url});
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">Gallery Images (Optional)</label>
                  <label className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer">
                    <Plus className="h-3.5 w-3.5" /> Add Gallery Image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        const res = await uploadFile(f);
                        setEditDetails({...editDetails, galleryUrls: [...editDetails.galleryUrls, res.url]});
                      }}
                    />
                  </label>
                </div>
                {editDetails.galleryUrls.length > 0 && (
                  <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {editDetails.galleryUrls.map((url, idx) => (
                      <div key={idx} className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                        <img
                          src={url}
                          alt={`Gallery ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="h-20 w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditDetails({
                              ...editDetails,
                              galleryUrls: editDetails.galleryUrls.filter((_, i) => i !== idx),
                            })
                          }
                          className="absolute right-1 top-1 rounded-lg bg-white/95 p-1 text-slate-700 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Promo Video URL (Optional)</label>
                <input
                  type="url"
                  value={editDetails.promoVideoUrl}
                  onChange={(e) => setEditDetails({...editDetails, promoVideoUrl: e.target.value})}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingDetails}
                  className="w-full sm:w-auto rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
                >
                  {savingDetails ? 'Saving...' : 'Save Event Details'}
                </button>
              </div>
            </form>
          )}

          {tab === 'emails' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              <div
                className={`${
                  selectedEmail ? 'lg:col-span-6' : 'lg:col-span-12'
                } overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs`}
              >
                <div className="border-b border-slate-100 px-6 py-4">
                  <h2 className="font-display text-base font-bold text-[#0B1528]">
                    Confirmation Email Outbox
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Click any dispatched confirmation email to inspect its formatted receipt.
                  </p>
                </div>
                {emails.length === 0 ? (
                  <div className="p-12 text-center text-xs text-slate-500">
                    <Mail className="mx-auto h-6 w-6 text-slate-400" />
                    <p className="mt-2">No confirmation emails sent yet for this event.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {emails.map((em) => (
                      <div
                        key={em.id}
                        onClick={() => setSelectedEmail(em)}
                        className={`cursor-pointer px-6 py-4 transition-colors ${
                          selectedEmail?.id === em.id ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#0B1528] break-words">{em.subject}</span>
                          <span className="font-mono text-slate-500 tabular-nums">
                            {formatDateTime(em.createdAt)}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                          <span className="break-all">To: {em.recipientEmail}</span>
                          <span>·</span>
                          <span className="font-semibold text-emerald-700">{em.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {selectedEmail && (
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs lg:col-span-6">
                  <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50 px-5 py-3">
                    <span className="text-xs font-semibold text-[#0B1528]">Email Receipt Preview</span>
                    <button
                      type="button"
                      onClick={() => setSelectedEmail(null)}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <iframe
                    sandbox=""
                    title="Email confirmation preview"
                    srcDoc={selectedEmail.bodyHtml}
                    className="h-[420px] w-full bg-white"
                  />
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
