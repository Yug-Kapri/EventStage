import {useEffect, useState} from 'react';
import {ArrowLeft, Calendar, CheckCircle2, Download, Mail, MapPin, Printer} from 'lucide-react';
import {ApiError, apiFetch, formatEventDate} from '../lib/api';

interface TicketConfirmationViewProps {
  registrationCode: string;
  onNavigate: (path: string) => void;
}

interface TicketPayload {
  ticket: {
    id: string;
    registrationCode: string;
    eventName: string;
    eventSlug: string;
    eventDate: string;
    startTime: string;
    endTime: string;
    venue: string;
    mode: string;
    organizerName: string;
    contactEmail: string;
    ticketCategoryName: string;
    participantName: string;
    participantEmail: string;
    participantPhone: string;
    responses: Record<string, string | string[]>;
    qrDataUrl: string;
    createdAt: string;
  };
  emailStatus: {
    deliveryMode: string;
    status: string;
    sentAt: string;
  } | null;
}

export function TicketConfirmationView({registrationCode, onNavigate}: TicketConfirmationViewProps) {
  const [data, setData] = useState<TicketPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<TicketPayload>(`/api/public/tickets/${encodeURIComponent(registrationCode)}`)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Ticket not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [registrationCode]);

  function downloadQrPng() {
    if (!data) return;
    const link = document.createElement('a');
    link.href = data.ticket.qrDataUrl;
    link.download = `${data.ticket.registrationCode}-qr-ticket.png`;
    link.click();
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-16">
        <div className="h-96 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-lg px-4 sm:px-6 py-24 text-center">
        <h1 className="font-display text-2xl font-bold text-slate-900">Ticket Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="mt-6 rounded-md bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white cursor-pointer"
        >
          Back to Home
        </button>
      </div>
    );
  }

  const {ticket, emailStatus} = data;
  const responseEntries = Object.entries(ticket.responses || {});

  return (
    <main className="mx-auto max-w-3xl px-4 sm:px-6 py-8 sm:py-12 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <button
          type="button"
          onClick={() => onNavigate(`/event/${ticket.eventSlug}`)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1528] cursor-pointer py-1"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Event Page
        </button>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={downloadQrPng}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download QR PNG
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] shadow-xs cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save Pass PDF
          </button>
        </div>
      </div>

      {/* Confirmation Banner */}
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900 no-print">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
        <div className="text-xs leading-relaxed min-w-0">
          <p className="font-semibold">Registration confirmed for {ticket.participantName}</p>
          <p className="mt-0.5 break-words">
            Confirmation email status:{' '}
            <span className="font-medium">
              {emailStatus ? `${emailStatus.status} (${ticket.participantEmail})` : `Recorded for ${ticket.participantEmail}`}
            </span>
          </p>
        </div>
      </div>

      {/* Printable QR Pass Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        <div className="border-b border-slate-200 bg-[#0B1528] px-5 py-5 sm:px-8 sm:py-6 text-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs text-slate-300">{ticket.organizerName}</p>
              <h1 className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight">
                {ticket.eventName}
              </h1>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] text-slate-400">Registration ID</p>
              <p className="font-mono text-base font-bold tracking-wider text-white tabular-nums">
                {ticket.registrationCode}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:gap-8 p-5 sm:p-8 sm:grid-cols-12 items-center">
          <div className="space-y-4 sm:col-span-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-100 pb-4">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500">Attendee</p>
                <p className="mt-0.5 text-sm font-bold text-[#0B1528]">{ticket.participantName}</p>
                <p className="text-xs text-slate-600 break-all">{ticket.participantEmail}</p>
              </div>
              <div>
                <p className="text-[11px] font-medium text-slate-500">Ticket Category</p>
                <p className="mt-0.5 text-sm font-bold text-[#1D4ED8]">{ticket.ticketCategoryName}</p>
                <p className="text-xs text-slate-500">Free Admission</p>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-700">
              <div className="flex items-start gap-2">
                <Calendar className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <span className="tabular-nums">
                  {formatEventDate(ticket.eventDate)} · {ticket.startTime} – {ticket.endTime}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <span className="break-words">
                  {ticket.venue} ({ticket.mode})
                </span>
              </div>
              <div className="flex items-start gap-2">
                <Mail className="mt-0.5 h-4 w-4 text-slate-400 shrink-0" />
                <span className="break-all">Organizer contact: {ticket.contactEmail}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center border-t border-slate-100 pt-6 sm:col-span-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
            <img
              src={ticket.qrDataUrl}
              alt={`QR Pass ${ticket.registrationCode}`}
              className="h-40 w-40 rounded-xl border border-slate-200 p-1.5"
            />
            <span className="mt-2 font-mono text-[11px] text-slate-500">Scan at Check-In</span>
          </div>
        </div>
      </div>

      {/* Submitted Registration Details Summary */}
      {responseEntries.length > 0 && (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-xs no-print">
          <h2 className="font-display text-sm font-bold text-[#0B1528]">
            Submitted Registration Details
          </h2>
          <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
            {responseEntries.map(([key, val]) => {
              const display = Array.isArray(val) ? val.join(', ') : String(val || '—');
              return (
                <div key={key} className="border-b border-slate-100 pb-2">
                  <dt className="font-medium capitalize text-slate-500">{key.replace(/_/g, ' ')}</dt>
                  <dd className="mt-0.5 font-medium text-[#0B1528] break-words">
                    {display.startsWith('/uploads/') ? (
                      <a href={display} target="_blank" rel="noopener noreferrer" className="text-[#1D4ED8] underline">
                        View Uploaded Attachment
                      </a>
                    ) : (
                      display
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      )}
    </main>
  );
}
