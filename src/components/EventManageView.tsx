import {useCallback, useEffect, useState, type FormEvent} from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Mail,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {ApiError, apiFetch, formatDateTime, uploadFile} from '../lib/api';
import type {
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
import {TicketManager} from './TicketManager';

interface EventManageViewProps {
  eventId: string;
  onNavigate: (path: string) => void;
}

type ManageTab =
  | 'overview'
  | 'landing'
  | 'form'
  | 'tickets'
  | 'details'
  | 'participants'
  | 'emails';

export function EventManageView({eventId, onNavigate}: EventManageViewProps) {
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
    if (tab === 'participants') {
      loadParticipants();
    } else if (tab === 'emails') {
      apiFetch<{emails: EmailLogRecord[]}>(`/api/events/${eventId}/emails`)
        .then((res) => setEmails(res.emails))
        .catch(() => setEmails([]));
    }
  }, [tab, eventId, loadParticipants]);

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

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-6 py-10 space-y-6">
        <div className="h-12 w-64 animate-pulse rounded bg-slate-200" />
        <div className="h-72 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!event || !landingPage) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-16 text-center">
        <p className="text-sm font-medium text-red-700">{error || 'Event not found.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('/dashboard')}
          className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const maxTimeline = Math.max(1, ...timeline.map((t) => t.count));

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#F8F9FB]">
      {/* Top Management Bar */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
                Dashboard
              </button>
              <span className="text-slate-300">/</span>
              <h1 className="truncate font-display text-sm sm:text-base font-bold text-slate-900 max-w-[200px] sm:max-w-md">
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
                {event.status === 'takedown' ? 'Taken Down' : event.status}
              </span>
            </div>

            <div className="flex w-full lg:w-auto flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={copyPublicUrl}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? 'Copied URL' : `/event/${event.slug}`}
              </button>

              {event.status === 'published' && (
                <button
                  type="button"
                  onClick={() => onNavigate(`/event/${event.slug}`)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Open Live Page
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}

              {event.status === 'draft' || event.status === 'closed' ? (
                <button
                  type="button"
                  onClick={() => changeStatus('published')}
                  className="rounded-md bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                >
                  Publish Event
                </button>
              ) : event.status === 'published' ? (
                <>
                  <button
                    type="button"
                    onClick={() => changeStatus('closed')}
                    className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    Close Registrations
                  </button>
                  <button
                    type="button"
                    onClick={() => changeStatus('draft')}
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Unpublish
                  </button>
                </>
              ) : null}
            </div>
          </div>

          <nav className="mt-4 flex gap-5 sm:gap-6 overflow-x-auto border-t border-slate-100 pt-3 text-xs font-semibold">
            {(
              [
                {id: 'overview', label: 'Overview & Stats'},
                {id: 'landing', label: 'Landing Page Builder'},
                {id: 'form', label: 'Registration Form'},
                {id: 'tickets', label: 'Tickets & Capacity'},
                {id: 'participants', label: `Participants (${event.totalRegistrations ?? 0})`},
                {id: 'details', label: 'Event Details & Media'},
                {id: 'emails', label: 'Email Outbox'},
              ] as {id: ManageTab; label: string}[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`whitespace-nowrap pb-1 border-b-2 transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'border-[#1E40AF] text-[#1E40AF]'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        {error && (
          <div className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {event.status === 'takedown' && (
          <div className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            Platform Takedown Notice: {event.takedownReason || 'This event was taken down by an administrator.'}
          </div>
        )}

        {tab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Total Registrations</p>
                <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {event.totalRegistrations ?? 0}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Remaining Seats</p>
                <p className="mt-2 font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {event.remainingSeats ?? event.maxCapacity}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-slate-500">Total Capacity</p>
                <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {event.maxCapacity}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-6">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Registrations by Ticket Category
                </h2>
                <div className="mt-5 space-y-4">
                  {ticketCategories.map((cat) => {
                    const pct = cat.quantity > 0 ? Math.min(100, Math.round((cat.registeredCount / cat.quantity) * 100)) : 0;
                    return (
                      <div key={cat.id}>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-slate-800">{cat.name}</span>
                          <span className="font-mono text-slate-600 tabular-nums">
                            {cat.registeredCount} / {cat.quantity} ({Math.max(0, cat.quantity - cat.registeredCount)} left)
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full bg-[#1E40AF]" style={{width: `${pct}%`}} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-6 lg:col-span-6">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Registrations Over Time
                </h2>
                {timeline.length === 0 ? (
                  <p className="mt-8 text-center text-xs text-slate-500">
                    Registration timeline chart populates once participants register.
                  </p>
                ) : (
                  <div className="mt-6 flex h-44 items-end gap-2 sm:gap-3 overflow-x-auto border-b border-slate-200 pb-2">
                    {timeline.map((point) => {
                      const heightPct = Math.max(12, Math.round((point.count / maxTimeline) * 100));
                      return (
                        <div key={point.day} className="flex flex-1 min-w-[36px] flex-col items-center gap-1.5 h-full justify-end">
                          <span className="font-mono text-[11px] font-semibold text-slate-700 tabular-nums">
                            {point.count}
                          </span>
                          <div
                            className="w-full max-w-[42px] rounded-t bg-[#1E40AF]"
                            style={{height: `${heightPct}%`}}
                          />
                          <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                            {point.day.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-6">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Event Lifecycle Controls</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Cancel the event to keep records while stopping new entries, or permanently delete it.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {event.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => changeStatus('cancelled')}
                    className="rounded-md border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                  >
                    Cancel Event
                  </button>
                )}
                {confirmingDelete ? (
                  <div className="inline-flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDeleteEvent}
                      className="rounded-md bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
                    >
                      Confirm Permanent Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      Keep Event
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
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
          />
        )}

        {tab === 'form' && (
          <FormBuilder
            eventId={event.id}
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
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto flex-1">
                <div className="relative w-full sm:w-auto sm:min-w-[220px] sm:flex-1 sm:max-w-sm">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQ}
                    onChange={(e) => setSearchQ(e.target.value)}
                    placeholder="Search name, email, phone, ID..."
                    className="w-full rounded-md border border-slate-300 py-2 sm:py-1.5 pl-8 pr-3 text-xs focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>

                <select
                  value={filterCat}
                  onChange={(e) => setFilterCat(e.target.value)}
                  className="w-full sm:w-auto rounded-md border border-slate-300 bg-white px-3 py-2 sm:py-1.5 text-xs"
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
                  className="w-full sm:w-auto rounded-md border border-slate-300 px-3 py-2 sm:py-1.5 text-xs"
                />
              </div>

              <a
                href={`/api/events/${event.id}/registrations/export`}
                download
                className="inline-flex w-full sm:w-auto justify-center items-center gap-1.5 rounded-md bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A]"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </a>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
              <div className={`${selectedParticipant ? 'lg:col-span-7' : 'lg:col-span-12'} overflow-hidden rounded-lg border border-slate-200 bg-white`}>
                {participants.length === 0 ? (
                  <div className="p-10 text-center text-xs text-slate-500">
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
                              <p className="font-mono font-semibold text-[#1E40AF] tabular-nums">
                                {p.registrationCode}
                              </p>
                              <p className="mt-1 font-semibold text-slate-900">{p.participantName}</p>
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
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                            <th className="px-5 py-3 font-medium">Registration ID</th>
                            <th className="px-4 py-3 font-medium">Participant</th>
                            <th className="px-4 py-3 font-medium">Phone</th>
                            <th className="px-4 py-3 font-medium">Ticket</th>
                            <th className="px-5 py-3 font-medium text-right">Date</th>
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
                              <td className="px-5 py-3 font-mono font-semibold text-slate-900 tabular-nums">
                                {p.registrationCode}
                              </td>
                              <td className="px-4 py-3">
                                <div className="font-medium text-slate-900">{p.participantName}</div>
                                <div className="text-slate-500">{p.participantEmail}</div>
                              </td>
                              <td className="px-4 py-3 font-mono text-slate-600 tabular-nums">{p.participantPhone}</td>
                              <td className="px-4 py-3 text-slate-700">{p.ticketCategoryName}</td>
                              <td className="px-5 py-3 text-right font-mono text-slate-500 tabular-nums">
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
                <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
                  <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                    <div>
                      <p className="font-mono text-xs font-semibold text-[#1E40AF]">
                        {selectedParticipant.registrationCode}
                      </p>
                      <h3 className="mt-0.5 font-display text-base font-bold text-slate-900">
                        {selectedParticipant.participantName}
                      </h3>
                      <p className="text-xs text-slate-500">{selectedParticipant.ticketCategoryName}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedParticipant(null)}
                      className="rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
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
                          <dd className="mt-0.5 font-medium text-slate-900 break-words">
                            {display.startsWith('/uploads/') ? (
                              <a
                                href={display}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#1E40AF] underline"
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
          <form onSubmit={handleSaveDetails} className="max-w-3xl rounded-lg border border-slate-200 bg-white p-4 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <h2 className="font-display text-base font-bold text-slate-900">Edit Event Details &amp; Media</h2>
              {detailsNotice && <span className="text-xs font-medium text-emerald-700">{detailsNotice}</span>}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Event Name *</label>
                <input
                  type="text"
                  required
                  value={editDetails.name}
                  onChange={(e) => setEditDetails({...editDetails, name: e.target.value})}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Public URL Slug *</label>
                <input
                  type="text"
                  required
                  value={editDetails.slug}
                  onChange={(e) => setEditDetails({...editDetails, slug: e.target.value})}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Category *</label>
              <select
                value={editDetails.category}
                onChange={(e) => setEditDetails({...editDetails, category: e.target.value})}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm"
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
              <label className="block text-xs font-medium text-slate-700">Description *</label>
              <textarea
                rows={3}
                required
                value={editDetails.description}
                onChange={(e) => setEditDetails({...editDetails, description: e.target.value})}
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Date</label>
                <input
                  type="date"
                  value={editDetails.eventDate}
                  onChange={(e) => setEditDetails({...editDetails, eventDate: e.target.value})}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Start</label>
                <input
                  type="time"
                  value={editDetails.startTime}
                  onChange={(e) => setEditDetails({...editDetails, startTime: e.target.value})}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">End</label>
                <input
                  type="time"
                  value={editDetails.endTime}
                  onChange={(e) => setEditDetails({...editDetails, endTime: e.target.value})}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Mode</label>
                <select
                  value={editDetails.mode}
                  onChange={(e) => setEditDetails({...editDetails, mode: e.target.value as EventMode})}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="offline">Offline</option>
                  <option value="online">Online</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Venue / Location</label>
                <input
                  type="text"
                  value={editDetails.venue}
                  onChange={(e) => setEditDetails({...editDetails, venue: e.target.value})}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            {(editDetails.mode === 'online' || editDetails.mode === 'hybrid') && (
              <div>
                <label className="block text-xs font-medium text-slate-700">Online Stream / Meeting Link</label>
                <input
                  type="url"
                  value={editDetails.onlineLink}
                  onChange={(e) => setEditDetails({...editDetails, onlineLink: e.target.value})}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Organizer Name *</label>
                <input
                  type="text"
                  required
                  value={editDetails.organizerName}
                  onChange={(e) => setEditDetails({...editDetails, organizerName: e.target.value})}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Contact Email *</label>
                <input
                  type="email"
                  required
                  value={editDetails.contactEmail}
                  onChange={(e) => setEditDetails({...editDetails, contactEmail: e.target.value})}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Contact Phone *</label>
                <input
                  type="tel"
                  required
                  value={editDetails.contactPhone}
                  onChange={(e) => setEditDetails({...editDetails, contactPhone: e.target.value})}
                  className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">Banner Image</label>
                <div className="mt-1 flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    type="text"
                    value={editDetails.bannerUrl}
                    onChange={(e) => setEditDetails({...editDetails, bannerUrl: e.target.value})}
                    className="w-full min-w-0 flex-1 rounded border border-slate-300 px-3 py-2 text-xs"
                  />
                  <label className="inline-flex justify-center items-center gap-1 rounded border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium cursor-pointer shrink-0">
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
                <label className="block text-xs font-medium text-slate-700">Event Logo</label>
                <div className="mt-1 flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    type="text"
                    value={editDetails.logoUrl}
                    onChange={(e) => setEditDetails({...editDetails, logoUrl: e.target.value})}
                    className="w-full min-w-0 flex-1 rounded border border-slate-300 px-3 py-2 text-xs"
                  />
                  <label className="inline-flex justify-center items-center gap-1 rounded border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium cursor-pointer shrink-0">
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
                <label className="block text-xs font-medium text-slate-700">Gallery Images (Bonus)</label>
                <label className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E40AF] hover:underline cursor-pointer">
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
                <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {editDetails.galleryUrls.map((url, idx) => (
                    <div key={idx} className="relative overflow-hidden rounded border border-slate-200 bg-slate-50">
                      <img src={url} alt={`Gallery ${idx + 1}`} referrerPolicy="no-referrer" className="h-20 w-full object-cover" />
                      <button
                        type="button"
                        onClick={() =>
                          setEditDetails({
                            ...editDetails,
                            galleryUrls: editDetails.galleryUrls.filter((_, i) => i !== idx),
                          })
                        }
                        className="absolute right-1 top-1 rounded bg-white/90 p-1 text-slate-700 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Promo Video URL (Optional)</label>
              <input
                type="url"
                value={editDetails.promoVideoUrl}
                onChange={(e) => setEditDetails({...editDetails, promoVideoUrl: e.target.value})}
                placeholder="https://www.youtube.com/watch?v=..."
                className="mt-1 w-full rounded border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingDetails}
                className="w-full sm:w-auto rounded-md bg-[#1E40AF] px-5 py-2.5 sm:py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-60 cursor-pointer"
              >
                {savingDetails ? 'Saving...' : 'Save Event Details'}
              </button>
            </div>
          </form>
        )}

        {tab === 'emails' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
            <div className={`${selectedEmail ? 'lg:col-span-6' : 'lg:col-span-12'} rounded-lg border border-slate-200 bg-white`}>
              <div className="border-b border-slate-200 px-4 py-4 sm:px-6">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Confirmation Email Outbox
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Click any dispatched confirmation email to inspect its formatted receipt.
                </p>
              </div>
              {emails.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500">
                  <Mail className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-2">No confirmation emails sent yet for this event.</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-200">
                  {emails.map((em) => (
                    <div
                      key={em.id}
                      onClick={() => setSelectedEmail(em)}
                      className={`cursor-pointer px-4 py-3.5 sm:px-6 sm:py-4 transition-colors ${
                        selectedEmail?.id === em.id ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900 break-words">{em.subject}</span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {formatDateTime(em.createdAt)}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                        <span className="break-all">To: {em.recipientEmail}</span>
                        <span>·</span>
                        <span className="font-medium text-emerald-700">{em.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedEmail && (
              <div className="rounded-lg border border-slate-200 bg-white overflow-hidden lg:col-span-6">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3">
                  <span className="text-xs font-semibold text-slate-800">Email Receipt Preview</span>
                  <button
                    type="button"
                    onClick={() => setSelectedEmail(null)}
                    className="rounded p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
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
  );
}
