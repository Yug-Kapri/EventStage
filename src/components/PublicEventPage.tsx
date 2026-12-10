import {useEffect, useState} from 'react';
import {ArrowLeft} from 'lucide-react';
import {ApiError, apiFetch} from '../lib/api';
import type {
  EventRecord,
  FormField,
  LandingPageConfig,
  RegistrationRecord,
  TicketCategory,
} from '../types';
import {EventLandingRenderer} from './EventLandingRenderer';

interface PublicEventPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export function PublicEventPage({slug, onNavigate}: PublicEventPageProps) {
  const [data, setData] = useState<{
    event: EventRecord;
    landingPage: LandingPageConfig;
    formFields: FormField[];
    ticketCategories: TicketCategory[];
    registrationState: {isOpen: boolean; closedReason: string};
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiFetch<{
      event: EventRecord;
      landingPage: LandingPageConfig;
      formFields: FormField[];
      ticketCategories: TicketCategory[];
      registrationState: {isOpen: boolean; closedReason: string};
    }>(`/api/public/events/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Event unavailable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function handleRegistration(payload: {
    ticketCategoryId: string;
    responses: Record<string, string | string[]>;
  }) {
    setSubmitError('');
    setFieldErrors({});
    try {
      const res = await apiFetch<{
        registration: RegistrationRecord;
        emailDelivery: {deliveryMode: string; status: string};
      }>(`/api/public/events/${encodeURIComponent(slug)}/register`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onNavigate(`/ticket/${encodeURIComponent(res.registration.registrationCode)}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
        if (err.fieldErrors) setFieldErrors(err.fieldErrors);
      } else {
        setSubmitError('Could not complete registration.');
      }
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-6 py-16 space-y-6">
        <div className="h-10 w-72 animate-pulse rounded bg-slate-200" />
        <div className="h-80 animate-pulse rounded-xl bg-slate-200" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">Event Unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">{error || 'This event could not be found.'}</p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="mt-6 inline-flex items-center gap-1.5 rounded-xl bg-[#0B1528] px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Browse Public Events
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="border-b border-slate-200/80 bg-white px-4 sm:px-6 py-2.5 text-xs text-slate-600">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 font-semibold hover:text-[#0B1528] cursor-pointer shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Events on EventStage
          </button>
          <span className="truncate font-mono text-[11px] text-slate-500">/event/{data.event.slug}</span>
        </div>
      </div>

      <EventLandingRenderer
        event={data.event}
        landingPage={data.landingPage}
        formFields={data.formFields}
        ticketCategories={data.ticketCategories}
        registrationState={data.registrationState}
        onSubmitRegistration={handleRegistration}
        serverFieldErrors={fieldErrors}
        submitError={submitError}
      />
    </div>
  );
}
