import {useState, type FormEvent} from 'react';
import {ArrowLeft, ArrowRight, Plus, Trash2, Upload} from 'lucide-react';
import {ApiError, apiFetch, uploadFile} from '../lib/api';
import type {AuthSession, EventMode, EventRecord} from '../types';

interface CreateEventWizardProps {
  session: AuthSession;
  onNavigate: (path: string) => void;
}

const BANNER_PRESETS = [
  {label: 'Blue Tech Auditorium', url: '/src/assets/images/hero_conference_blue_1796800950530.jpg'},
  {label: 'Business Summit', url: '/src/assets/images/event_business_summit_1796800952098.jpg'},
  {label: 'TechFest Atrium', url: '/src/assets/images/event_techfest_banner_1796748980893.jpg'},
  {label: 'AI & Cloud Workshop', url: '/src/assets/images/event_ai_education_1796800952863.jpg'},
  {label: 'Design Symposium', url: '/src/assets/images/event_design_summit_banner_1796748981362.jpg'},
  {label: 'HealthTech Pavilion', url: '/src/assets/images/event_health_wellness_1796800952772.jpg'},
];

export function CreateEventWizard({session, onNavigate}: CreateEventWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Tech');
  const [eventDate, setEventDate] = useState('2027-04-15');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('17:00');
  const [mode, setMode] = useState<EventMode>('offline');
  const [venue, setVenue] = useState('');
  const [onlineLink, setOnlineLink] = useState('');
  const [organizerName, setOrganizerName] = useState(session.organization?.name || session.name);
  const [contactEmail, setContactEmail] = useState(session.email);
  const [contactPhone, setContactPhone] = useState(session.organization?.phone || '+91 98000 00000');

  const [bannerUrl, setBannerUrl] = useState(BANNER_PRESETS[0].url);
  const [logoUrl, setLogoUrl] = useState(session.organization?.logoUrl || '');
  const [galleryUrls, setGalleryUrls] = useState<string[]>([]);
  const [promoVideoUrl, setPromoVideoUrl] = useState('');

  const [maxCapacity, setMaxCapacity] = useState(150);
  const [registrationStart, setRegistrationStart] = useState(new Date().toISOString().slice(0, 16));
  const [registrationEnd, setRegistrationEnd] = useState('2027-04-14T23:59');

  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  function handleNameChange(value: string) {
    setName(value);
    const autoSlug = value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
    setSlug(autoSlug);
  }

  async function handleFileUpload(file: File | undefined, target: 'banner' | 'logo' | 'gallery') {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const uploaded = await uploadFile(file);
      if (target === 'banner') setBannerUrl(uploaded.url);
      else if (target === 'logo') setLogoUrl(uploaded.url);
      else setGalleryUrls((prev) => [...prev, uploaded.url]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  function nextStep() {
    setError('');
    if (step === 1) {
      if (name.trim().length < 3 || description.trim().length < 10 || !venue.trim() || !eventDate) {
        setError('Please complete event name, description (min 10 chars), date, and venue.');
        return;
      }
      setStep(2);
    } else if (step === 2) {
      setStep(3);
    }
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{event: EventRecord}>('/api/events', {
        method: 'POST',
        body: JSON.stringify({
          name,
          slug,
          description,
          category,
          eventDate,
          startTime,
          endTime,
          mode,
          venue,
          onlineLink,
          organizerName,
          contactEmail,
          contactPhone,
          bannerUrl,
          logoUrl,
          galleryUrls,
          promoVideoUrl,
          maxCapacity,
          registrationStart,
          registrationEnd,
        }),
      });
      onNavigate(`/events/${res.event.id}/manage`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create event.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 sm:px-6 py-4">
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer py-1"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </button>
          <span className="font-mono text-xs text-slate-500 tabular-nums">Step {step} of 3</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-8 sm:py-10">
        <div className="mb-6 sm:mb-8">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Create New Event
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure your core details first—next you will customize the landing page, registration form, and ticket tiers.
          </p>

          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              {n: 1, label: '01. Basic Details'},
              {n: 2, label: '02. Media & Branding'},
              {n: 3, label: '03. Capacity & Dates'},
            ].map((item) => (
              <button
                key={item.n}
                type="button"
                onClick={() => setStep(item.n as 1 | 2 | 3)}
                className={`rounded-md border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                  step === item.n
                    ? 'border-[#1D4ED8] bg-white text-[#1D4ED8]'
                    : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mb-6 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-xs">
          {step === 1 && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">Event Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g. Campus Cloud & AI Summit 2027"
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Public URL Slug</label>
                  <div className="mt-1.5 flex items-center rounded-md border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs">
                    <span className="text-slate-400 shrink-0">/event/</span>
                    <input
                      type="text"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="campus-cloud-summit"
                      className="min-w-0 flex-1 bg-transparent pl-1 font-mono text-slate-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Category *</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  >
                    <option value="Tech">Tech</option>
                    <option value="Business">Business</option>
                    <option value="Design">Design</option>
                    <option value="Education">Education</option>
                    <option value="Health">Health</option>
                    <option value="Entertainment">Entertainment</option>
                    <option value="Workshop">Workshop</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Description *</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the agenda, audience, and key takeaways."
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Event Date *</label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Start Time *</label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">End Time *</label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Format *</label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as EventMode)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  >
                    <option value="offline">Offline (In-Person)</option>
                    <option value="online">Online (Virtual)</option>
                    <option value="hybrid">Hybrid (In-Person + Stream)</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">Venue / Location *</label>
                  <input
                    type="text"
                    required
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder={mode === 'online' ? 'Zoom / Google Meet Webinar' : 'Main Auditorium, Bengaluru'}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>

              {(mode === 'online' || mode === 'hybrid') && (
                <div>
                  <label className="block text-xs font-medium text-slate-700">Online Meeting / Stream Link</label>
                  <input
                    type="url"
                    value={onlineLink}
                    onChange={(e) => setOnlineLink(e.target.value)}
                    placeholder="https://meet.example.com/your-event"
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Organizer Name *</label>
                  <input
                    type="text"
                    required
                    value={organizerName}
                    onChange={(e) => setOrganizerName(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Contact Email *</label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Contact Phone *</label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <label className="block text-xs font-medium text-slate-700">Event Banner Image</label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {BANNER_PRESETS.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setBannerUrl(preset.url)}
                      className={`rounded-md border px-3 py-2 text-xs font-medium cursor-pointer ${
                        bannerUrl === preset.url
                          ? 'border-[#1D4ED8] bg-blue-50 text-[#1D4ED8]'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <input
                    type="text"
                    value={bannerUrl}
                    onChange={(e) => setBannerUrl(e.target.value)}
                    placeholder="Banner image URL or upload"
                    className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? 'Uploading...' : 'Upload Banner'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e.target.files?.[0], 'banner')}
                    />
                  </label>
                </div>

                {bannerUrl && (
                  <div className="mt-3 aspect-[16/9] max-h-56 w-full overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                    <img src={bannerUrl} alt="Banner preview" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">Event Logo (Optional)</label>
                <div className="mt-1.5 flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <input
                    type="text"
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    placeholder="Event logo URL"
                    className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                  <label className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    Upload Logo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e.target.files?.[0], 'logo')}
                    />
                  </label>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-700">Additional Gallery Images (Bonus)</label>
                  <label className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer">
                    <Plus className="h-3.5 w-3.5" />
                    Add Gallery Image
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => handleFileUpload(e.target.files?.[0], 'gallery')}
                    />
                  </label>
                </div>
                {galleryUrls.length > 0 && (
                  <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {galleryUrls.map((url, idx) => (
                      <div key={idx} className="relative overflow-hidden rounded border border-slate-200 bg-slate-50">
                        <img src={url} alt={`Gallery ${idx + 1}`} referrerPolicy="no-referrer" className="h-24 w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setGalleryUrls((prev) => prev.filter((_, i) => i !== idx))}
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
                <label className="block text-xs font-medium text-slate-700">Promotional Video Link (Bonus, Optional)</label>
                <input
                  type="url"
                  value={promoVideoUrl}
                  onChange={(e) => setPromoVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-slate-700">Maximum Total Registration Capacity *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={maxCapacity}
                  onChange={(e) => setMaxCapacity(Number(e.target.value))}
                  className="mt-1.5 w-full sm:max-w-xs rounded-md border border-slate-300 px-3 py-2.5 font-mono text-sm focus:border-[#1D4ED8] focus:outline-none"
                />
                <p className="mt-1 text-xs text-slate-500">
                  A default "General Admission" free ticket tier will be created; you can add more categories (e.g. Student Pass, VIP) next.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Registration Opens *</label>
                  <input
                    type="datetime-local"
                    required
                    value={registrationStart}
                    onChange={(e) => setRegistrationStart(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Registration Closes *</label>
                  <input
                    type="datetime-local"
                    required
                    value={registrationEnd}
                    onChange={(e) => setRegistrationEnd(e.target.value)}
                    className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Previous
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={nextStep}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
              >
                Continue
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-[#1D4ED8] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Creating Event...' : 'Create Event & Open Builder'}
              </button>
            )}
          </div>
        </form>
      </main>
    </div>
  );
}
