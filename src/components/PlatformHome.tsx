import {useEffect, useMemo, useState, type FormEvent} from 'react';
import {ArrowRight, Calendar, MapPin, Search, Ticket, Users} from 'lucide-react';
import {apiFetch, formatEventDate} from '../lib/api';
import type {AuthSession, EventRecord} from '../types';
import {BrandLogo} from './BrandLogo';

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
    const preferredOrder = ['Tech', 'Business', 'Design', 'Education', 'Health', 'Entertainment'];
    const present = Array.from(new Set(events.map((e) => e.category))).filter(Boolean);
    const ordered = [
      ...preferredOrder.filter((c) => present.includes(c)),
      ...present.filter((c) => !preferredOrder.includes(c)),
    ];
    return ['All', ...ordered];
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
      {/* Panoramic Full-Bleed SaaS Hero matching design mockup */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-br from-white via-[#F6F8FF] to-[#EAEFFF]">
        {/* Blended Right Conference Photography Backdrop (Desktop) with diagonal alpha mask — no seam or white wash */}
        <div
          className="pointer-events-none absolute inset-y-0 right-0 hidden lg:block lg:w-[68%]"
          style={{
            WebkitMaskImage:
              'linear-gradient(102deg, transparent 0%, rgba(0,0,0,0.08) 14%, rgba(0,0,0,0.58) 30%, rgba(0,0,0,0.92) 44%, #000000 56%)',
            maskImage:
              'linear-gradient(102deg, transparent 0%, rgba(0,0,0,0.08) 14%, rgba(0,0,0,0.58) 30%, rgba(0,0,0,0.92) 44%, #000000 56%)',
          }}
        >
          <img
            src="/src/assets/images/hero_conference_blue_1796800950530.jpg"
            alt="Conference keynote stage and audience"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center brightness-110 contrast-105 saturate-115"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1528]/25 via-transparent to-[#0B1528]/20" />
        </div>

        <div className="relative mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 sm:px-6 py-10 sm:py-16 lg:grid-cols-12 lg:items-center lg:py-24">
          {/* Hero Left Headline & Pill CTAs */}
          <div className="lg:col-span-6">
            <h1
              className="font-display text-[2.35rem] leading-[1.08] font-bold tracking-tight text-[#0B1528] sm:text-5xl lg:text-[3.65rem] lg:leading-[1.05]"
              style={{textWrap: 'balance'}}
            >
              Every Event.
              <br />
              One <span className="text-[#2563EB]">Stage.</span>
            </h1>

            <p className="mt-4 sm:mt-5 max-w-lg text-sm sm:text-base leading-relaxed text-slate-600">
              The complete event management platform to build stunning event pages, collect registrations, and engage your community with instant QR passes.
            </p>

            <div className="mt-7 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  document.getElementById('events-directory')?.scrollIntoView({behavior: 'smooth'})
                }
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#0B1528] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#16233C] transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore Events
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate(session?.role === 'org' ? '/dashboard' : '/login')}
                className="rounded-full border border-slate-200/90 bg-white px-6 py-3 text-sm font-semibold text-[#0B1528] shadow-2xs hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                {session?.role === 'org' ? 'Open Org Dashboard' : 'For Organizers'}
              </button>
            </div>
          </div>

          {/* Right Photography Spotlight Overlay (Responsive on Mobile & Floating on Desktop) */}
          <div className="lg:col-span-6 lg:flex lg:justify-end">
            {/* Mobile / Tablet visual conference frame */}
            <div className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-[#0B1528] shadow-md lg:hidden">
              <div className="aspect-[16/9] w-full">
                <img
                  src="/src/assets/images/hero_conference_blue_1796800950530.jpg"
                  alt="Conference keynote stage"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1528]/90 via-[#0B1528]/35 to-transparent" />
              {heroSpotlightEvent && (
                <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                  <p className="text-[11px] font-semibold text-blue-200">
                    Featured · {heroSpotlightEvent.category}
                  </p>
                  <div className="mt-1 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold">{heroSpotlightEvent.name}</p>
                      <p className="truncate text-[11px] text-slate-200 tabular-nums">
                        {formatEventDate(heroSpotlightEvent.eventDate)} · {heroSpotlightEvent.venue}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/event/${heroSpotlightEvent.slug}`)}
                      className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B1528] cursor-pointer"
                    >
                      Register
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Desktop Floating Spotlight Pill over Blended Backdrop */}
            {heroSpotlightEvent && (
              <button
                type="button"
                onClick={() => onNavigate(`/event/${heroSpotlightEvent.slug}`)}
                className="hidden lg:inline-flex items-center gap-3.5 rounded-full border border-white/25 bg-[#0B1528]/85 py-2.5 pl-3 pr-5 text-left text-white shadow-2xl backdrop-blur-md transition-transform hover:scale-[1.02] hover:bg-[#0B1528]/95 cursor-pointer"
              >
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#0B1528] shadow-sm">
                  <ArrowRight className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-blue-200">
                    Featured · {heroSpotlightEvent.remainingSeats ?? heroSpotlightEvent.maxCapacity} seats open
                  </p>
                  <p className="max-w-[260px] truncate font-display text-sm font-bold text-white">
                    {heroSpotlightEvent.name}
                  </p>
                </div>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Category Filter Strip + Featured Events Grid */}
      <section id="events-directory" className="scroll-mt-24 mx-auto max-w-7xl px-4 sm:px-6 py-8 sm:py-12">
        {/* Category Pills + Search Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  selectedCategory === cat
                    ? 'bg-[#0B1528] text-white shadow-xs'
                    : 'border border-slate-200/90 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 shadow-2xs'
                }`}
              >
                {cat === 'All' ? 'All Events' : cat}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72 shrink-0">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="events-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search events, venues..."
              className="w-full rounded-full border border-slate-200 bg-white py-2 pl-10 pr-4 text-xs text-[#0B1528] shadow-2xs focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>

        {/* Section Heading */}
        <div className="flex flex-wrap items-end justify-between gap-3 pb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1528]">
              Featured Events
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore live event pages published by organizations, check remaining seats, and register free.
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono text-slate-500 tabular-nums">
              {filteredEvents.length} of {events.length} event{events.length === 1 ? '' : 's'}
            </span>
            {(searchQuery || selectedCategory !== 'All') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                }}
                className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                View All Events →
              </button>
            )}
          </div>
        </div>

        {loadError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {loadError}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-88 animate-pulse rounded-2xl border border-slate-200/80 bg-white" />
            ))}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/80 bg-white p-10 sm:p-12 text-center shadow-xs">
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
                className="mt-4 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0B1528] hover:bg-slate-50 cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filteredEvents.map((evt) => {
              const seatsLeft = evt.remainingSeats ?? evt.maxCapacity;
              const registeredCount = evt.totalRegistrations ?? 0;
              return (
                <article
                  key={evt.id}
                  onClick={() => onNavigate(`/event/${evt.slug}`)}
                  className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_4px_20px_rgba(11,21,40,0.04)] transition-all hover:border-slate-300 hover:shadow-md"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100">
                    {evt.bannerUrl ? (
                      <img
                        src={evt.bannerUrl}
                        alt={evt.name}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-xs font-medium text-slate-500">
                        {evt.name}
                      </div>
                    )}
                    <span className="absolute top-3 right-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#0B1528] shadow-sm backdrop-blur-xs">
                      {evt.category}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#0B1528] group-hover:text-[#2563EB] transition-colors">
                        {evt.name}
                      </h3>

                      <p className="mt-1.5 line-clamp-2 text-xs sm:text-sm leading-relaxed text-slate-600">
                        {evt.description}
                      </p>
                    </div>

                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3.5 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                          <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          {formatEventDate(evt.eventDate)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{evt.venue}</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold tabular-nums ${
                              seatsLeft > 0
                                ? 'bg-slate-100 text-[#0B1528]'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            <Users className="h-3 w-3 text-[#2563EB]" />
                            {registeredCount} attending · {seatsLeft} left
                          </span>
                        </div>
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-[#0B1528] transition-colors group-hover:border-[#2563EB] group-hover:bg-[#2563EB] group-hover:text-white">
                          <ArrowRight className="h-3.5 w-3.5" />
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

      {/* Compact QR Pass Retrieval Band */}
      <section id="ticket-lookup" className="scroll-mt-24 mx-auto max-w-7xl px-4 sm:px-6 pb-10 sm:pb-14">
        <form
          onSubmit={handleTicketLookup}
          className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 sm:p-6 shadow-[0_4px_20px_rgba(11,21,40,0.05)]"
        >
          <div>
            <h2 className="font-display text-base font-bold text-[#0B1528]">
              Already Registered? Retrieve Your QR Ticket
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Enter your registration code (sample:{' '}
              <button
                type="button"
                onClick={() => setTicketCode('EVT-2027-4A91BC')}
                className="font-mono font-semibold text-[#2563EB] hover:underline cursor-pointer"
              >
                EVT-2027-4A91BC
              </button>
              ) to download or print your check-in pass.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Ticket className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="ticket-lookup-input"
                type="text"
                value={ticketCode}
                onChange={(e) => setTicketCode(e.target.value)}
                placeholder="EVT-2027-XXXXXX"
                className="w-full rounded-full border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-4 font-mono text-xs text-[#0B1528] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-full bg-[#0B1528] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#16233C] transition-colors cursor-pointer whitespace-nowrap"
            >
              View Ticket
            </button>
          </div>
        </form>
      </section>

      {/* Editorial 01–04 Workflow */}
      <section id="platform-workflow" className="scroll-mt-24 border-t border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#2563EB]">Platform Architecture</p>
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
                <span className="text-[#2563EB]">01.</span> Organization Workspace
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Dedicated dashboard per organization with isolated event records, upcoming/past timelines, and live metrics.
              </p>
            </div>
            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display text-base font-semibold text-[#0B1528]">
                <span className="text-[#2563EB]">02.</span> 3-Column Page Studio
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Choose layouts, reorder 7 modular sections, customize themes and fonts, and preview desktop or mobile live.
              </p>
            </div>
            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display text-base font-semibold text-[#0B1528]">
                <span className="text-[#2563EB]">03.</span> Dynamic Forms &amp; Tiers
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Configure 10 field types with custom options and validation alongside free ticket categories and capacity caps.
              </p>
            </div>
            <div className="border-t border-slate-200 pt-4">
              <h3 className="font-display text-base font-semibold text-[#0B1528]">
                <span className="text-[#2563EB]">04.</span> QR Passes &amp; Rosters
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Participants receive confirmation receipts and downloadable QR tickets while organizers filter and export CSVs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Professional SaaS Footer */}
      <footer className="border-t border-slate-800 bg-[#0B1528] text-slate-300">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 sm:py-14">
          {/* Footer Top CTA Banner */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-white/10 pb-8 sm:pb-10">
            <div className="max-w-xl">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                Ready to launch your next event?
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-slate-400">
                Build your branded event landing page, configure custom registration fields, and issue instant QR passes in minutes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate(session?.role === 'org' ? '/events/new' : '/signup')}
                className="inline-flex items-center gap-2 rounded-full bg-[#2563EB] px-5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
              >
                {session?.role === 'org' ? 'Create New Event' : 'Register Organization'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => document.getElementById('events-directory')?.scrollIntoView({behavior: 'smooth'})}
                className="rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                Explore Events
              </button>
            </div>
          </div>

          {/* Main 12-Column Footer Grid */}
          <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <button
                type="button"
                aria-label="EventStage Home"
                onClick={() => window.scrollTo({top: 0, behavior: 'smooth'})}
                className="inline-flex items-center cursor-pointer"
              >
                <BrandLogo size="sm" variant="badge" />
              </button>
              <p className="mt-4 max-w-sm text-xs leading-relaxed text-slate-400">
                Every Event. One Stage. Full-stack event management, modular landing page studio, dynamic registration forms, and free QR ticketing for organizations.
              </p>
              <div className="mt-5 flex flex-wrap gap-2 text-[11px] text-slate-300">
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Landing Page Builder</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Dynamic Forms</span>
                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">QR Check-In</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 lg:col-span-8 text-xs">
              <div>
                <p className="font-semibold text-white">Discover</p>
                <ul className="mt-3.5 space-y-2.5 text-slate-400">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('All');
                        document.getElementById('events-directory')?.scrollIntoView({behavior: 'smooth'});
                      }}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      All Events
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('Tech');
                        document.getElementById('events-directory')?.scrollIntoView({behavior: 'smooth'});
                      }}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Tech &amp; Engineering
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('Business');
                        document.getElementById('events-directory')?.scrollIntoView({behavior: 'smooth'});
                      }}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Business &amp; Growth
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('Design');
                        document.getElementById('events-directory')?.scrollIntoView({behavior: 'smooth'});
                      }}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Design &amp; Product
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <p className="font-semibold text-white">Attendees</p>
                <ul className="mt-3.5 space-y-2.5 text-slate-400">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        document.getElementById('ticket-lookup')?.scrollIntoView({behavior: 'smooth', block: 'center'});
                        setTimeout(() => {
                          (document.getElementById('ticket-lookup-input') as HTMLInputElement | null)?.focus({preventScroll: true});
                        }, 350);
                      }}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Find QR Ticket
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate('/ticket/EVT-2027-4A91BC')}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Sample QR Pass
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate('/event/techfest-2027')}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      TechFest 2027
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => document.getElementById('platform-workflow')?.scrollIntoView({behavior: 'smooth'})}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      How Registration Works
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <p className="font-semibold text-white">For Organizers</p>
                <ul className="mt-3.5 space-y-2.5 text-slate-400">
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate(session?.role === 'org' ? '/dashboard' : '/login')}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Organization Login
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate('/signup')}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Register Organization
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate(session?.role === 'org' ? '/dashboard' : '/login')}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Organization Dashboard
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate(session?.role === 'org' ? '/events/new' : '/signup')}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Create New Event
                    </button>
                  </li>
                </ul>
              </div>

              <div>
                <p className="font-semibold text-white">Platform</p>
                <ul className="mt-3.5 space-y-2.5 text-slate-400">
                  <li>
                    <button
                      type="button"
                      onClick={() => document.getElementById('platform-workflow')?.scrollIntoView({behavior: 'smooth'})}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Landing Page Studio
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => document.getElementById('platform-workflow')?.scrollIntoView({behavior: 'smooth'})}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Form Builder Engine
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => document.getElementById('platform-workflow')?.scrollIntoView({behavior: 'smooth'})}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Ticket Capacity &amp; CSV
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onNavigate('/admin')}
                      className="hover:text-white transition-colors cursor-pointer text-left"
                    >
                      Platform Admin Console
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-t border-white/10 pt-6 text-[11px] text-slate-400">
            <span>© 2026 EventStage. All rights reserved.</span>
            <span>Free Event Registrations · Instant QR Passes · CSV Attendee Exports</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
