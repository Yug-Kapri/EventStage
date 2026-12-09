import {useEffect, useMemo, useState, type FormEvent} from 'react';
import {ArrowRight, Calendar, MapPin, Search, Ticket} from 'lucide-react';
import {apiFetch, formatEventDate} from '../lib/api';
import type {AuthSession, EventRecord} from '../types';

interface PlatformHomeProps {
  session: AuthSession | null;
  onNavigate: (path: string) => void;
}

export function PlatformHome({session, onNavigate}: PlatformHomeProps) {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [ticketCode, setTicketCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    let active = true;
    apiFetch<{events: EventRecord[]}>('/api/public/events')
      .then((data) => {
        if (active) setEvents(data.events);
      })
      .catch(() => {
        if (active) setEvents([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(events.map((e) => e.category))).filter(Boolean);
    return ['All', ...unique];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((evt) => {
      const catOk = selectedCategory === 'All' || evt.category === selectedCategory;
      const qOk =
        !q ||
        evt.name.toLowerCase().includes(q) ||
        evt.description.toLowerCase().includes(q) ||
        evt.venue.toLowerCase().includes(q) ||
        (evt.organizationName || '').toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [events, searchQuery, selectedCategory]);

  function handleTicketLookup(e: FormEvent) {
    e.preventDefault();
    const cleaned = ticketCode.trim().toUpperCase();
    if (cleaned) {
      onNavigate(`/ticket/${encodeURIComponent(cleaned)}`);
    }
  }

  return (
    <main className="overflow-x-hidden">
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 sm:gap-12 px-4 sm:px-6 py-10 sm:py-14 lg:grid-cols-12 lg:items-stretch lg:py-20">
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Event Publishing &amp; Free Registration Platform
              </p>
              <h1
                className="mt-3 sm:mt-4 font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:leading-[1.12]"
                style={{textWrap: 'balance'}}
              >
                Build custom event pages, registration forms, and QR passes in minutes
              </h1>
              <p className="mt-4 sm:mt-5 max-w-xl text-sm sm:text-base leading-relaxed text-slate-600">
                Give your organization a dedicated workspace to design landing pages without code, collect tailored participant details, enforce free ticket capacities, and export attendee rosters.
              </p>

              <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate(session?.role === 'org' ? '/dashboard' : '/signup')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1E40AF] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1E3A8A] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {session?.role === 'org' ? 'Open Organization Dashboard' : 'Register Organization'}
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(session?.role === 'org' ? '/events/new' : '/login')}
                  className="rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {session?.role === 'org' ? 'Create New Event' : 'Sign In with Demo Org'}
                </button>
              </div>
            </div>

            {/* Ticket Pass Lookup */}
            <form
              onSubmit={handleTicketLookup}
              className="mt-8 sm:mt-10 border-t border-slate-200 pt-6"
            >
              <label className="block text-xs font-medium text-slate-600">
                Already registered? Retrieve your QR pass by registration ID (example:{' '}
                <button
                  type="button"
                  onClick={() => setTicketCode('EVT-2027-4A91BC')}
                  className="font-mono font-semibold text-[#1E40AF] hover:underline cursor-pointer"
                >
                  EVT-2027-4A91BC
                </button>
                )
              </label>
              <div className="mt-2.5 flex flex-col sm:flex-row max-w-md items-stretch sm:items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Ticket className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={ticketCode}
                    onChange={(e) => setTicketCode(e.target.value)}
                    placeholder="EVT-2027-XXXXXX"
                    className="w-full rounded-md border border-slate-300 bg-white py-2.5 pl-9 pr-3 font-mono text-xs text-slate-900 focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-md border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  View Ticket
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[220px] sm:min-h-[320px] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
              <img
                src="/src/assets/images/hero_platform_showcase_1796748980696.jpg"
                alt="Modern conference auditorium during a keynote event"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Live Published Events Directory */}
      <section id="events-directory" className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              Published Public Events
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Open any live event landing page below to explore custom sections, live seat counts, and free registration.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {filteredEvents.length} of {events.length} event{events.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Search & Category Segmented Controls */}
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events, venues, organizers..."
              className="w-full rounded-md border border-slate-300 bg-white py-2.5 pl-8 pr-3 text-xs text-slate-900 focus:border-[#1E40AF] focus:outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-80 animate-pulse rounded-lg border border-slate-200 bg-white" />
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="mt-8 rounded-lg border border-slate-200 bg-white p-10 text-center">
            <Search className="mx-auto h-6 w-6 text-slate-400" />
            <p className="mt-3 text-sm font-semibold text-slate-900">No matching events found</p>
            <p className="mt-1 text-xs text-slate-500">
              {events.length === 0
                ? 'Register an organization account to publish the first event landing page.'
                : 'Try clearing your search filter or selecting All categories.'}
            </p>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((evt) => (
              <article
                key={evt.id}
                onClick={() => onNavigate(`/event/${evt.slug}`)}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-lg border border-slate-200 bg-white transition-all hover:border-slate-400"
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100">
                  {evt.bannerUrl ? (
                    <img
                      src={evt.bannerUrl}
                      alt={evt.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      {evt.name}
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{evt.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{evt.mode}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`tabular-nums font-semibold ${
                          (evt.remainingSeats ?? evt.maxCapacity) > 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {evt.remainingSeats ?? evt.maxCapacity} seats left
                      </span>
                    </div>

                    <h3 className="mt-2 font-display text-lg font-bold text-slate-900 group-hover:text-[#1E40AF] transition-colors">
                      {evt.name}
                    </h3>

                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600">
                      {evt.description}
                    </p>
                  </div>

                  <div className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="tabular-nums">
                        {formatEventDate(evt.eventDate)} · {evt.startTime} – {evt.endTime}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{evt.venue}</span>
                    </div>
                    <div className="flex items-center justify-between pt-2 text-[11px] text-slate-500">
                      <span className="truncate pr-2">Hosted by {evt.organizerName}</span>
                      <span className="font-semibold text-[#1E40AF] group-hover:underline shrink-0">
                        Open Event →
                      </span>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Editorial 01-04 Workflow Section */}
      <section id="platform-workflow" className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              End-to-end organizer workflow
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Every module enforces server-side organization isolation, capacity limits, and clean exportable attendee records.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                01. Organization Workspace
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Dedicated dashboard per organization with hashed password auth, upcoming and past event views, and instant metrics.
              </p>
            </div>
            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                02. No-Code Page Builder
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Switch between 3 page templates, reorder 7 modular sections via drag-and-drop, customize fonts and colors, and preview live.
              </p>
            </div>
            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                03. Dynamic Forms &amp; Tickets
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Configure 10 field types with client and server validation alongside free ticket tiers, dates, and atomic seat caps.
              </p>
            </div>
            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                04. QR Passes &amp; CSV Export
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Visitors receive instant confirmation emails and downloadable QR tickets while organizers search, filter, and export rosters.
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-[#F8F9FB]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 py-8 text-xs text-slate-500">
          <span>EventStage · Organization Event Management &amp; Registration Platform</span>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => onNavigate('/login')} className="hover:text-slate-900 cursor-pointer">
              Organization Portal
            </button>
            <button type="button" onClick={() => onNavigate('/admin')} className="hover:text-slate-900 cursor-pointer">
              Platform Admin
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
}
