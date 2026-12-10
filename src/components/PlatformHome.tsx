import {useEffect, useMemo, useState, type FormEvent} from 'react';
import {ArrowRight, Calendar, MapPin, Search, Ticket, Users} from 'lucide-react';
import {apiFetch, formatEventDate} from '../lib/api';
import type {AuthSession, EventRecord} from '../types';

interface PlatformHomeProps {
  session: AuthSession | null;
  onNavigate: (path: string) => void;
}

export function PlatformHome({session, onNavigate}: PlatformHomeProps) {
  const [events, setEvents] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [ticketCode, setTicketCode] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError('');
    apiFetch<{events: EventRecord[]}>('/api/public/events')
      .then((data) => {
        if (active) setEvents(data.events);
      })
      .catch((err) => {
        if (active) {
          setEvents([]);
          setLoadError(err instanceof Error ? err.message : 'Could not load public events.');
        }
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

  const heroSpotlightEvent = events[0] || null;

  function handleTicketLookup(e: FormEvent) {
    e.preventDefault();
    const cleaned = ticketCode.trim().toUpperCase();
    if (cleaned) {
      onNavigate(`/ticket/${encodeURIComponent(cleaned)}`);
    }
  }

  return (
    <main className="overflow-x-hidden bg-[#F8FAFC]">
      {/* Hero Section */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 sm:gap-12 px-4 sm:px-6 py-10 sm:py-14 lg:grid-cols-12 lg:items-stretch lg:py-20">
          <div className="flex flex-col justify-between lg:col-span-6">
            <div>
              <p className="text-xs font-semibold tracking-wide text-[#1D4ED8]">
                Event Publishing &amp; Free Registration Platform
              </p>

              <h1
                className="mt-3 font-display text-3xl font-bold tracking-tight text-[#0B1528] sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]"
                style={{textWrap: 'balance'}}
              >
                Create, manage, and grow your <span className="text-[#1D4ED8]">events.</span>
              </h1>

              <p className="mt-4 sm:mt-5 max-w-xl text-sm sm:text-base leading-relaxed text-slate-600">
                Give your organization a focused studio to build custom event pages without code, design dynamic registration forms, enforce free seat caps, and issue instant QR tickets.
              </p>

              <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('events-directory')?.scrollIntoView({behavior: 'smooth'})
                  }
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B1528] px-5 py-3 text-sm font-semibold text-white shadow-xs hover:bg-[#16233C] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Explore Events
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(session?.role === 'org' ? '/dashboard' : '/login')}
                  className="rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0B1528] hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  {session?.role === 'org' ? 'Open Org Dashboard' : 'For Organizers'}
                </button>
              </div>
            </div>

            {/* Inline QR Pass Lookup */}
            <form
              onSubmit={handleTicketLookup}
              className="mt-8 sm:mt-10 border-t border-slate-200/80 pt-6"
            >
              <label className="block text-xs font-medium text-slate-600">
                Already registered? Retrieve your QR entry pass (sample:{' '}
                <button
                  type="button"
                  onClick={() => setTicketCode('EVT-2027-4A91BC')}
                  className="font-mono font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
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
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-9 pr-3 font-mono text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  View Ticket
                </button>
              </div>
            </form>
          </div>

          {/* Right Photography Card with Live Featured Event Scrim */}
          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[260px] sm:min-h-[360px] overflow-hidden rounded-2xl border border-slate-200/80 bg-[#0B1528] shadow-sm">
              <img
                src="/src/assets/images/hero_platform_showcase_1796748980696.jpg"
                alt="Live conference audience inside a modern auditorium"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1528]/90 via-[#0B1528]/35 to-transparent" />

              {heroSpotlightEvent && (
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 text-white">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
                    <span className="font-semibold text-white">Next Live Event</span>
                    <span aria-hidden="true">·</span>
                    <span>{heroSpotlightEvent.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums font-medium text-emerald-300">
                      {heroSpotlightEvent.remainingSeats ?? heroSpotlightEvent.maxCapacity} seats open
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight truncate">
                        {heroSpotlightEvent.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-300 truncate tabular-nums">
                        {formatEventDate(heroSpotlightEvent.eventDate)} · {heroSpotlightEvent.venue}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/event/${heroSpotlightEvent.slug}`)}
                      className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#0B1528] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
                    >
                      Register Free
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Featured & Upcoming Events Directory */}
      <section id="events-directory" className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/80 pb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1528]">
              Featured &amp; Upcoming Events
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore live event pages published by organizations, inspect seat availability, and register in seconds.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            Showing {filteredEvents.length} of {events.length} event{events.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Category Filter Tabs & Live Search */}
        <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200/80 bg-white p-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-[#0B1528] text-white'
                    : 'text-slate-600 hover:text-[#0B1528] hover:bg-slate-50'
                }`}
              >
                {cat === 'All' ? 'All Events' : cat}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events, venues, organizers..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-xs text-slate-900 shadow-2xs focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
        </div>

        {loadError && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {loadError}
          </div>
        )}

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-88 animate-pulse rounded-2xl border border-slate-200/80 bg-white" />
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-slate-200/80 bg-white p-12 text-center shadow-2xs">
            <Search className="mx-auto h-6 w-6 text-slate-400" />
            <p className="mt-3 font-display text-base font-semibold text-[#0B1528]">No matching events found</p>
            <p className="mt-1 text-xs text-slate-500">
              {events.length === 0
                ? 'Register an organization account to publish the first event landing page.'
                : 'Try clearing your search filter or choosing All Events.'}
            </p>
            {(searchQuery || selectedCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="mt-4 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((evt) => {
              const seatsLeft = evt.remainingSeats ?? evt.maxCapacity;
              return (
                <article
                  key={evt.id}
                  onClick={() => onNavigate(`/event/${evt.slug}`)}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all hover:border-slate-300 hover:shadow-md"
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
                      <div className="flex h-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-xs font-medium text-slate-500">
                        {evt.name}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-medium text-[#1D4ED8]">{evt.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{evt.mode}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 tabular-nums font-semibold ${
                            seatsLeft > 0 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          <Users className="h-3 w-3" />
                          {seatsLeft} seats left
                        </span>
                      </div>

                      <h3 className="mt-2.5 font-display text-lg font-bold text-[#0B1528] group-hover:text-[#1D4ED8] transition-colors">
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
                        <span className="truncate pr-2">By {evt.organizerName}</span>
                        <span className="font-semibold text-[#1D4ED8] group-hover:underline shrink-0">
                          View Event →
                        </span>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Editorial 01–04 Workflow */}
      <section id="platform-workflow" className="border-t border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#1D4ED8]">Platform Architecture</p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-[#0B1528]">
              Built for end-to-end event operations
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Every module enforces organization-level access control, server-validated registration capacity, and clean exportable attendee records.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-4">
            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display text-base font-semibold text-[#0B1528]">
                <span className="text-[#1D4ED8]">01.</span> Organization Workspace
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Dedicated dashboard per organization with isolated event records, upcoming/past timelines, and live metrics.
              </p>
            </div>
            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display text-base font-semibold text-[#0B1528]">
                <span className="text-[#1D4ED8]">02.</span> 3-Column Page Studio
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Choose layouts, reorder 7 modular sections, customize themes and fonts, and preview desktop or mobile live.
              </p>
            </div>
            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display text-base font-semibold text-[#0B1528]">
                <span className="text-[#1D4ED8]">03.</span> Dynamic Forms &amp; Tiers
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Configure 10 field types with custom options and validation alongside free ticket categories and capacity caps.
              </p>
            </div>
            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display text-base font-semibold text-[#0B1528]">
                <span className="text-[#1D4ED8]">04.</span> QR Passes &amp; Rosters
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Participants receive confirmation receipts and downloadable QR tickets while organizers filter and export CSVs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SaaS Footer */}
      <footer className="border-t border-slate-200 bg-[#0B1528] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 sm:py-12">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
            <div className="md:col-span-5">
              <div className="inline-flex items-center gap-2 font-display text-base font-bold text-white">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#1D4ED8] text-white">
                  <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4">
                    <path d="M5 17L12 5l7 12H5z" strokeLinejoin="round" />
                  </svg>
                </span>
                EventStage
              </div>
              <p className="mt-3 max-w-sm text-xs leading-relaxed text-slate-400">
                Full-stack event management, visual landing page builder, dynamic registration form engine, and free QR ticketing platform.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-7 text-xs">
              <div>
                <p className="font-semibold text-white">Platform</p>
                <ul className="mt-3 space-y-2">
                  <li>
                    <button
                      type="button"
                      onClick={() => document.getElementById('events-directory')?.scrollIntoView({behavior: 'smooth'})}
                      className="hover:text-white cursor-pointer"
                    >
                      Explore Events
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => document.getElementById('platform-workflow')?.scrollIntoView({behavior: 'smooth'})}
                      className="hover:text-white cursor-pointer"
                    >
                      How It Works
                    </button>
                  </li>
                </ul>
              </div>
              <div>
                <p className="font-semibold text-white">For Organizers</p>
                <ul className="mt-3 space-y-2">
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate(session?.role === 'org' ? '/dashboard' : '/login')}
                      className="hover:text-white cursor-pointer"
                    >
                      Organization Login
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate(session?.role === 'org' ? '/events/new' : '/signup')}
                      className="hover:text-white cursor-pointer"
                    >
                      {session?.role === 'org' ? 'Create New Event' : 'Register Organization'}
                    </button>
                  </li>
                </ul>
              </div>
              <div>
                <p className="font-semibold text-white">Administration</p>
                <ul className="mt-3 space-y-2">
                  <li>
                    <button type="button" onClick={() => onNavigate('/admin')} className="hover:text-white cursor-pointer">
                      Platform Admin Console
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-[11px] text-slate-400">
            <span>EventStage · Event Management &amp; Registration Platform</span>
            <span>Free Event Registrations &amp; Instant QR Passes</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
