import {useState, type FormEvent} from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  Phone,
  Upload,
  Video,
} from 'lucide-react';
import {formatEventDate, uploadFile} from '../lib/api';
import type {
  EventRecord,
  FormField,
  LandingPageConfig,
  LandingSection,
  TicketCategory,
} from '../types';

interface EventLandingRendererProps {
  event: EventRecord;
  landingPage: LandingPageConfig;
  formFields: FormField[];
  ticketCategories: TicketCategory[];
  registrationState: {isOpen: boolean; closedReason: string};
  isPreview?: boolean;
  onSubmitRegistration?: (payload: {
    ticketCategoryId: string;
    responses: Record<string, string | string[]>;
  }) => Promise<void>;
  serverFieldErrors?: Record<string, string>;
  submitError?: string;
}

function getSafeVideoEmbedUrl(rawUrl: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      return v && /^[a-zA-Z0-9_-]{6,20}$/.test(v) ? `https://www.youtube.com/embed/${v}` : null;
    }
    if (parsed.hostname === 'youtu.be') {
      const v = parsed.pathname.slice(1);
      return v && /^[a-zA-Z0-9_-]{6,20}$/.test(v) ? `https://www.youtube.com/embed/${v}` : null;
    }
    if (parsed.hostname.includes('vimeo.com')) {
      const v = parsed.pathname.split('/').filter(Boolean)[0];
      return v && /^\d+$/.test(v) ? `https://player.vimeo.com/video/${v}` : null;
    }
    return null;
  } catch {
    return null;
  }
}

export function EventLandingRenderer({
  event,
  landingPage,
  formFields,
  ticketCategories,
  registrationState,
  isPreview = false,
  onSubmitRegistration,
  serverFieldErrors = {},
  submitError = '',
}: EventLandingRendererProps) {
  const {theme, hero, sections, templateId} = landingPage;

  const firstOpenCat = ticketCategories.find((t) => t.registeredCount < t.quantity);
  const [selectedTicketId, setSelectedTicketId] = useState(firstOpenCat?.id || ticketCategories[0]?.id || '');
  const [responses, setResponses] = useState<Record<string, string | string[]>>({});
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const combinedErrors = {...serverFieldErrors, ...clientErrors};
  const totalRegistered = ticketCategories.reduce((sum, t) => sum + t.registeredCount, 0);
  const overallRemaining = Math.max(0, event.maxCapacity - totalRegistered);
  const embedVideoUrl = getSafeVideoEmbedUrl(event.promoVideoUrl);
  const visibleSections = sections.filter((s) => s.visible);

  const headingFontStyle =
    theme.headingFont === 'Fraunces'
      ? "'Fraunces', Georgia, serif"
      : theme.headingFont === 'DM Sans'
        ? "'DM Sans', sans-serif"
        : "'Plus Jakarta Sans', sans-serif";
  const bodyFontStyle =
    theme.bodyFont === 'Plus Jakarta Sans'
      ? "'Plus Jakarta Sans', sans-serif"
      : "'DM Sans', sans-serif";
  const buttonRadius = theme.buttonStyle === 'sharp' ? '4px' : '8px';

  function updateField(key: string, value: string | string[]) {
    setResponses((prev) => ({...prev, [key]: value}));
    if (clientErrors[key]) {
      setClientErrors((prev) => {
        const next = {...prev};
        delete next[key];
        return next;
      });
    }
  }

  function toggleCheckboxOption(key: string, option: string) {
    const current = Array.isArray(responses[key]) ? (responses[key] as string[]) : [];
    const exists = current.includes(option);
    updateField(key, exists ? current.filter((v) => v !== option) : [...current, option]);
  }

  async function handleFileInput(key: string, file: File | undefined) {
    if (!file) return;
    setUploadingKey(key);
    try {
      const uploaded = await uploadFile(file);
      updateField(key, uploaded.url);
    } catch (err) {
      setClientErrors((prev) => ({
        ...prev,
        [key]: err instanceof Error ? err.message : 'File upload failed.',
      }));
    } finally {
      setUploadingKey(null);
    }
  }

  function validateClient(): boolean {
    const nextErrors: Record<string, string> = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const phoneRegex = /^[+\d][\d\s\-()]{6,19}$/;

    for (const field of formFields) {
      const raw = responses[field.fieldKey];
      if (field.fieldType === 'checkbox') {
        const arr = Array.isArray(raw) ? raw : [];
        if (field.required && arr.length === 0) {
          nextErrors[field.fieldKey] = `${field.label} requires at least one option.`;
        }
        continue;
      }

      const str = typeof raw === 'string' ? raw.trim() : '';
      if (field.required && !str) {
        nextErrors[field.fieldKey] = `${field.label} is required.`;
        continue;
      }
      if (!str) continue;

      if (field.fieldType === 'email' && !emailRegex.test(str)) {
        nextErrors[field.fieldKey] = 'Enter a valid email address.';
      } else if (field.fieldType === 'phone' && !phoneRegex.test(str)) {
        nextErrors[field.fieldKey] = 'Enter a valid phone number.';
      } else if (field.fieldType === 'number') {
        const n = Number(str);
        if (Number.isNaN(n)) {
          nextErrors[field.fieldKey] = 'Enter a valid number.';
        } else {
          if (typeof field.validation.min === 'number' && n < field.validation.min) {
            nextErrors[field.fieldKey] = `Must be at least ${field.validation.min}.`;
          }
          if (typeof field.validation.max === 'number' && n > field.validation.max) {
            nextErrors[field.fieldKey] = `Must be at most ${field.validation.max}.`;
          }
        }
      } else {
        if (typeof field.validation.minLength === 'number' && str.length < field.validation.minLength) {
          nextErrors[field.fieldKey] = `Minimum ${field.validation.minLength} characters required.`;
        }
        if (typeof field.validation.maxLength === 'number' && str.length > field.validation.maxLength) {
          nextErrors[field.fieldKey] = `Maximum ${field.validation.maxLength} characters allowed.`;
        }
      }
    }

    setClientErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    if (isPreview) return;
    if (!registrationState.isOpen || !onSubmitRegistration) return;
    if (!validateClient()) return;

    setSubmitting(true);
    try {
      await onSubmitRegistration({
        ticketCategoryId: selectedTicketId,
        responses,
      });
    } finally {
      setSubmitting(false);
    }
  }

  function renderSection(sec: LandingSection) {
    if (!sec.visible) return null;

    return (
      <section key={sec.id} id={`section-${sec.id}`} className="border-t border-black/10 py-8 sm:py-12 scroll-mt-12">
        <h2
          className="text-xl sm:text-2xl font-bold tracking-tight"
          style={{fontFamily: headingFontStyle, color: theme.primaryColor}}
        >
          {sec.title}
        </h2>

        {sec.type === 'about' && (
          <div className="mt-4 space-y-5">
            <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-start">
              <div
                className={`${
                  event.bannerUrl || event.galleryUrls.length > 0 ? 'md:col-span-8' : 'md:col-span-12 max-w-3xl'
                } text-sm sm:text-base leading-relaxed opacity-90`}
              >
                <p className="whitespace-pre-line">{sec.data.body || event.description}</p>
              </div>
              {(event.bannerUrl || event.galleryUrls[0]) && (
                <div className="md:col-span-4 overflow-hidden rounded-xl border border-black/10 bg-slate-100 shadow-xs">
                  <img
                    src={event.bannerUrl || event.galleryUrls[0]}
                    alt={`${event.name} highlight`}
                    referrerPolicy="no-referrer"
                    className="aspect-[16/10] w-full object-cover"
                  />
                </div>
              )}
            </div>
            {event.galleryUrls.length >= 2 && (
              <div
                className={`grid grid-cols-1 gap-4 pt-1 ${
                  event.galleryUrls.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'
                }`}
              >
                {event.galleryUrls.map((url, idx) => (
                  <div key={idx} className="overflow-hidden rounded-xl border border-black/10 bg-slate-100 shadow-xs">
                    <img
                      src={url}
                      alt={`${event.name} gallery ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="aspect-[16/10] w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}
            {embedVideoUrl ? (
              <div className="aspect-video w-full overflow-hidden rounded-xl border border-black/10 bg-black">
                <iframe
                  src={embedVideoUrl}
                  title="Event Promotional Video"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            ) : event.promoVideoUrl ? (
              <a
                href={event.promoVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4"
                style={{color: theme.accentColor}}
              >
                <Video className="h-4 w-4" />
                Watch Event Promo Video
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : null}
          </div>
        )}

        {sec.type === 'schedule' && (
          <div className="mt-6 divide-y divide-black/10 rounded-lg border border-black/10 bg-white/80">
            {(sec.data.items || []).length === 0 ? (
              <p className="p-6 text-sm opacity-60">Schedule sessions will be announced soon.</p>
            ) : (
              (sec.data.items || []).map((item) => (
                <div key={item.id} className="grid grid-cols-1 gap-2 p-5 sm:grid-cols-12 sm:items-center">
                  <div className="font-mono text-xs font-medium opacity-75 sm:col-span-3 tabular-nums">
                    {item.time}
                  </div>
                  <div className="sm:col-span-6">
                    <p className="font-semibold" style={{color: theme.primaryColor}}>
                      {item.title}
                    </p>
                    {item.speaker && <p className="mt-0.5 text-xs opacity-75">{item.speaker}</p>}
                  </div>
                  <div className="text-xs opacity-70 sm:col-span-3 sm:text-right">{item.track}</div>
                </div>
              ))
            )}
          </div>
        )}

        {sec.type === 'speakers' && (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {(sec.data.speakers || []).map((spk) => (
              <div key={spk.id} className="overflow-hidden rounded-lg border border-black/10 bg-white/85">
                <div className="aspect-square w-full overflow-hidden bg-slate-100">
                  {spk.photoUrl ? (
                    <img
                      src={spk.photoUrl}
                      alt={spk.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm font-semibold text-slate-400">
                      {spk.name}
                    </div>
                  )}
                </div>
                <div className="p-5">
                  <h3 className="text-base font-bold" style={{color: theme.primaryColor}}>
                    {spk.name}
                  </h3>
                  <p className="mt-0.5 text-xs font-medium opacity-75">
                    {spk.role}
                    {spk.organization ? ` · ${spk.organization}` : ''}
                  </p>
                  {spk.bio && <p className="mt-2.5 text-sm leading-relaxed opacity-85">{spk.bio}</p>}
                </div>
              </div>
            ))}
          </div>
        )}

        {sec.type === 'sponsors' && (
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(sec.data.sponsors || []).map((spn) => (
              <div key={spn.id} className="rounded-lg border border-black/10 bg-white/80 p-5">
                <p className="text-xs font-medium opacity-65">{spn.tier}</p>
                <p className="mt-1 text-base font-bold" style={{color: theme.primaryColor}}>
                  {spn.name}
                </p>
                {spn.website && (
                  <a
                    href={spn.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-xs font-medium underline underline-offset-4"
                    style={{color: theme.accentColor}}
                  >
                    Visit Partner <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}

        {sec.type === 'venue' && (
          <div className="mt-5 rounded-lg border border-black/10 bg-white/80 p-4 sm:p-6 space-y-3">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0" style={{color: theme.accentColor}} />
              <div className="min-w-0">
                <p className="font-semibold break-words" style={{color: theme.primaryColor}}>
                  {sec.data.address || event.venue}
                </p>
                {sec.data.directions && (
                  <p className="mt-1.5 text-sm leading-relaxed opacity-80 break-words">{sec.data.directions}</p>
                )}
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  {sec.data.mapUrl && (
                    <a
                      href={sec.data.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-4"
                      style={{color: theme.accentColor}}
                    >
                      Open Map Directions <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {(event.mode === 'online' || event.mode === 'hybrid') && event.onlineLink && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium opacity-80">
                      <Globe className="h-3.5 w-3.5 shrink-0" />
                      Virtual stream link provided upon registration
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {sec.type === 'faqs' && (
          <div className="mt-6 space-y-4">
            {(sec.data.faqs || []).map((faq) => (
              <div key={faq.id} className="rounded-lg border border-black/10 bg-white/80 p-5">
                <h3 className="text-sm font-bold" style={{color: theme.primaryColor}}>
                  {faq.question}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed opacity-85">{faq.answer}</p>
              </div>
            ))}
          </div>
        )}

        {sec.type === 'contact' && (
          <div className="mt-5 grid grid-cols-1 gap-4 rounded-lg border border-black/10 bg-white/80 p-4 sm:p-6 sm:grid-cols-3">
            <div className="flex items-center gap-2.5 text-sm min-w-0">
              <Mail className="h-4 w-4 opacity-60 shrink-0" />
              <span className="break-all">{sec.data.email || event.contactEmail}</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm min-w-0">
              <Phone className="h-4 w-4 opacity-60 shrink-0" />
              <span className="break-words">{sec.data.phone || event.contactPhone}</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm min-w-0">
              <Clock className="h-4 w-4 opacity-60 shrink-0" />
              <span className="break-words">{sec.data.hours || 'Mon–Sat, 9:00 AM – 6:00 PM'}</span>
            </div>
          </div>
        )}
      </section>
    );
  }

  const registrationCard = (
    <section
      id="register-form"
      className="rounded-xl border border-black/10 bg-white p-5 shadow-sm sm:p-8 scroll-mt-12"
      style={{color: '#0F172A'}}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-bold" style={{fontFamily: headingFontStyle, color: theme.primaryColor}}>
            Event Registration
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">All passes are free · Instant QR ticket on submission</p>
        </div>
        <span className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
          {overallRemaining} / {event.maxCapacity} seats left
        </span>
      </div>

      {!registrationState.isOpen ? (
        <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-5 text-sm font-medium text-amber-900">
          {registrationState.closedReason || 'Registrations are currently closed for this event.'}
        </div>
      ) : (
        <form onSubmit={handleFormSubmit} className="mt-6 space-y-6">
          {submitError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              {submitError}
            </div>
          )}

          {/* Ticket Category Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              1. Choose Ticket Category *
            </label>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {ticketCategories.map((cat) => {
                const remaining = Math.max(0, cat.quantity - cat.registeredCount);
                const soldOut = remaining === 0;
                const selected = selectedTicketId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={soldOut}
                    onClick={() => setSelectedTicketId(cat.id)}
                    className={`rounded-lg border p-4 text-left transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 ${
                      selected
                        ? 'border-2 bg-slate-50'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                    style={selected ? {borderColor: theme.accentColor} : undefined}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{cat.name}</span>
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          soldOut ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {soldOut ? 'Sold Out' : `${remaining} left`}
                      </span>
                    </div>
                    {cat.description && (
                      <p className="mt-1 text-xs text-slate-600">{cat.description}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Registration Form Fields */}
          <div className="space-y-4 border-t border-slate-100 pt-5">
            <p className="text-xs font-semibold text-slate-700">2. Participant Information</p>
            {formFields.map((field) => {
              const err = combinedErrors[field.fieldKey];
              const val = responses[field.fieldKey];

              return (
                <div key={field.id}>
                  <label className="block text-xs font-medium text-slate-700">
                    {field.label} {field.required && <span className="text-red-600">*</span>}
                  </label>

                  {field.fieldType === 'long_text' ? (
                    <textarea
                      rows={3}
                      value={typeof val === 'string' ? val : ''}
                      onChange={(e) => updateField(field.fieldKey, e.target.value)}
                      placeholder={field.placeholder}
                      className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E40AF] focus:outline-none"
                    />
                  ) : field.fieldType === 'dropdown' ? (
                    <select
                      value={typeof val === 'string' ? val : ''}
                      onChange={(e) => updateField(field.fieldKey, e.target.value)}
                      className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1E40AF] focus:outline-none"
                    >
                      <option value="">{field.placeholder || 'Select an option'}</option>
                      {field.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : field.fieldType === 'radio' ? (
                    <div className="mt-2 space-y-2">
                      {field.options.map((opt) => (
                        <label key={opt} className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                          <input
                            type="radio"
                            name={field.fieldKey}
                            checked={val === opt}
                            onChange={() => updateField(field.fieldKey, opt)}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  ) : field.fieldType === 'checkbox' ? (
                    <div className="mt-2 space-y-2">
                      {field.options.map((opt) => {
                        const checked = Array.isArray(val) && val.includes(opt);
                        return (
                          <label key={opt} className="flex items-center gap-2 text-sm text-slate-800 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCheckboxOption(field.fieldKey, opt)}
                            />
                            <span>{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : field.fieldType === 'file' ? (
                    <div className="mt-1.5 flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer">
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingKey === field.fieldKey ? 'Uploading...' : val ? 'Replace File' : 'Upload File'}
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.webp,.pdf"
                          className="hidden"
                          onChange={(e) => handleFileInput(field.fieldKey, e.target.files?.[0])}
                        />
                      </label>
                      {typeof val === 'string' && val && (
                        <span className="truncate font-mono text-xs text-emerald-700">Uploaded</span>
                      )}
                    </div>
                  ) : (
                    <input
                      type={
                        field.fieldType === 'email'
                          ? 'email'
                          : field.fieldType === 'phone'
                            ? 'tel'
                            : field.fieldType === 'number'
                              ? 'number'
                              : field.fieldType === 'date'
                                ? 'date'
                                : 'text'
                      }
                      value={typeof val === 'string' ? val : ''}
                      onChange={(e) => updateField(field.fieldKey, e.target.value)}
                      placeholder={field.placeholder}
                      className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1E40AF] focus:outline-none"
                    />
                  )}

                  {err && <p className="mt-1 text-xs font-medium text-red-600">{err}</p>}
                </div>
              );
            })}
          </div>

          <button
            type="submit"
            disabled={submitting || isPreview || !selectedTicketId || uploadingKey !== null}
            className="w-full px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60 cursor-pointer"
            style={{backgroundColor: theme.accentColor, borderRadius: buttonRadius}}
          >
            {isPreview
              ? `${hero.ctaText || 'Register'} (Preview Mode)`
              : submitting
                ? 'Completing Registration...'
                : hero.ctaText || 'Complete Free Registration'}
          </button>
        </form>
      )}
    </section>
  );

  const isCenteredMinimal = templateId === 'minimal-spotlight';
  const isModernGrid = templateId === 'modern-grid';

  return (
    <div
      style={{
        backgroundColor: theme.backgroundColor,
        color: theme.textColor,
        fontFamily: bodyFontStyle,
      }}
      className="min-h-screen overflow-x-hidden"
    >
      {/* Hero Banner Header */}
      {templateId === 'editorial-summit' ? (
        <header className="relative overflow-hidden bg-[#0B1528] text-white">
          {event.bannerUrl && (
            <img
              src={event.bannerUrl}
              alt={event.name}
              referrerPolicy="no-referrer"
              className="absolute inset-0 h-full w-full object-cover opacity-55"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B1528]/95 via-[#0B1528]/80 to-[#1E3A8A]/45" />

          <div className="relative mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-blue-200">
              {event.logoUrl && (
                <img
                  src={event.logoUrl}
                  alt={event.organizerName}
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-md object-cover border border-white/20"
                />
              )}
              <span className="font-semibold text-white">{event.organizerName}</span>
              <span aria-hidden="true">·</span>
              <span>{event.category}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{event.mode}</span>
            </div>

            <div className="mt-4 max-w-3xl">
              <h1
                className="text-3xl font-bold tracking-tight text-white sm:text-5xl"
                style={{fontFamily: headingFontStyle, textWrap: 'balance'}}
              >
                {hero.headline || event.name}
              </h1>
              <p className="mt-3.5 max-w-2xl text-sm sm:text-base leading-relaxed text-slate-200">
                {hero.subheadline || event.description}
              </p>

              <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm font-medium text-slate-200">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar className="h-4 w-4 text-blue-300" />
                  {formatEventDate(event.eventDate)} · {event.startTime} – {event.endTime}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-blue-300" />
                  {event.venue}
                </span>
              </div>

              {hero.highlights && hero.highlights.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm text-slate-100">
                  {hero.highlights.map((h, i) => (
                    <li key={i} className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-300" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-7">
                <a
                  href="#register-form"
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById('register-form')?.scrollIntoView({behavior: 'smooth'});
                  }}
                  className="inline-block w-full sm:w-auto text-center px-6 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
                  style={{backgroundColor: theme.accentColor, borderRadius: buttonRadius}}
                >
                  {hero.ctaText || 'Register Now'} →
                </a>
              </div>
            </div>
          </div>
        </header>
      ) : (
        <header className="border-b border-black/10">
          <div
            className={`mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12 ${
              isCenteredMinimal ? 'text-center' : ''
            }`}
          >
            <div
              className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium opacity-75 ${
                isCenteredMinimal ? 'justify-center' : ''
              }`}
            >
              {event.logoUrl && (
                <img
                  src={event.logoUrl}
                  alt={event.organizerName}
                  referrerPolicy="no-referrer"
                  className="h-7 w-7 rounded object-cover border border-black/10"
                />
              )}
              <span>{event.organizerName}</span>
              <span aria-hidden="true">·</span>
              <span>{event.category}</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{event.mode}</span>
            </div>

            <div
              className={`mt-6 grid grid-cols-1 gap-10 ${
                isCenteredMinimal ? '' : 'lg:grid-cols-12 lg:items-center'
              }`}
            >
              <div className={isCenteredMinimal ? 'mx-auto max-w-3xl' : 'lg:col-span-6'}>
                <h1
                  className="text-3xl font-bold tracking-tight sm:text-5xl"
                  style={{
                    fontFamily: headingFontStyle,
                    color: theme.primaryColor,
                    textWrap: 'balance',
                  }}
                >
                  {hero.headline || event.name}
                </h1>
                <p className="mt-4 text-base leading-relaxed opacity-85">
                  {hero.subheadline || event.description}
                </p>

                <div
                  className={`mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium ${
                    isCenteredMinimal ? 'justify-center' : ''
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Calendar className="h-4 w-4 opacity-70" />
                    {formatEventDate(event.eventDate)} · {event.startTime} – {event.endTime}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 opacity-70" />
                    {event.venue}
                  </span>
                </div>

                {hero.highlights && hero.highlights.length > 0 && (
                  <ul
                    className={`mt-6 space-y-2 text-sm ${
                      isCenteredMinimal ? 'inline-block text-left' : ''
                    }`}
                  >
                    {hero.highlights.map((h, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0"
                          style={{color: theme.accentColor}}
                        />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-7 sm:mt-8">
                  <a
                    href="#register-form"
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById('register-form')?.scrollIntoView({behavior: 'smooth'});
                    }}
                    className="inline-block w-full sm:w-auto text-center px-6 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-95"
                    style={{backgroundColor: theme.accentColor, borderRadius: buttonRadius}}
                  >
                    {hero.ctaText || 'Register Free'}
                  </a>
                </div>
              </div>

              {event.bannerUrl && (
                <div className={isCenteredMinimal ? 'mx-auto w-full max-w-4xl' : 'lg:col-span-6'}>
                  <div className="aspect-[16/9] overflow-hidden rounded-xl border border-black/10 bg-slate-100">
                    <img
                      src={event.bannerUrl}
                      alt={event.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Section Anchor Navigation */}
      {visibleSections.length > 0 && (
        <nav className="border-b border-black/10 bg-white/70 backdrop-blur-sm">
          <div className="mx-auto flex max-w-6xl items-center gap-5 sm:gap-6 overflow-x-auto px-4 sm:px-6 py-3 text-xs font-semibold">
            {visibleSections.map((sec) => (
              <a
                key={sec.id}
                href={`#section-${sec.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById(`section-${sec.id}`)?.scrollIntoView({behavior: 'smooth'});
                }}
                className="whitespace-nowrap opacity-75 hover:opacity-100 transition-opacity"
              >
                {sec.title}
              </a>
            ))}
            <a
              href="#register-form"
              onClick={(e) => {
                e.preventDefault();
                document.getElementById('register-form')?.scrollIntoView({behavior: 'smooth'});
              }}
              className="ml-auto whitespace-nowrap underline underline-offset-4"
              style={{color: theme.accentColor}}
            >
              Register ({overallRemaining} left)
            </a>
          </div>
        </nav>
      )}

      {/* Main Content Body */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {isModernGrid ? (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7">
              {sections.map(renderSection)}
              {event.galleryUrls.length > 0 && (
                <section className="border-t border-black/10 py-10">
                  <h2 className="text-xl font-bold" style={{fontFamily: headingFontStyle, color: theme.primaryColor}}>
                    Event Gallery
                  </h2>
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {event.galleryUrls.map((url, idx) => (
                      <img
                        key={idx}
                        src={url}
                        alt={`Event visual ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="aspect-[4/3] w-full rounded-lg border border-black/10 object-cover"
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
            <div className="lg:col-span-5 lg:sticky lg:top-8">{registrationCard}</div>
          </div>
        ) : (
          <div>
            {sections.map(renderSection)}
            {event.galleryUrls.length > 0 && (
              <section className="border-t border-black/10 py-12">
                <h2 className="text-2xl font-bold" style={{fontFamily: headingFontStyle, color: theme.primaryColor}}>
                  Event Gallery
                </h2>
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {event.galleryUrls.map((url, idx) => (
                    <img
                      key={idx}
                      src={url}
                      alt={`Event visual ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="aspect-[4/3] w-full rounded-lg border border-black/10 object-cover"
                    />
                  ))}
                </div>
              </section>
            )}
            <div className="border-t border-black/10 pt-12">{registrationCard}</div>
          </div>
        )}
      </main>
    </div>
  );
}
