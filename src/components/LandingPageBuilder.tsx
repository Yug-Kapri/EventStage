import {useState} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  GripVertical,
  Monitor,
  Plus,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import {apiFetch, uploadFile} from '../lib/api';
import type {
  EventRecord,
  FormField,
  LandingPageConfig,
  LandingSection,
  LandingSectionType,
  LandingTemplateId,
  TicketCategory,
} from '../types';
import {EventLandingRenderer} from './EventLandingRenderer';

interface LandingPageBuilderProps {
  event: EventRecord;
  initialLandingPage: LandingPageConfig;
  formFields: FormField[];
  ticketCategories: TicketCategory[];
  onSaved: (updated: LandingPageConfig) => void;
  onEventUpdated?: (updated: EventRecord) => void;
}

const SECTION_CATALOG: {type: LandingSectionType; label: string}[] = [
  {type: 'about', label: 'About the Event'},
  {type: 'schedule', label: 'Event Schedule'},
  {type: 'speakers', label: 'Speakers / Guests'},
  {type: 'sponsors', label: 'Sponsors'},
  {type: 'venue', label: 'Venue Details'},
  {type: 'faqs', label: 'FAQs'},
  {type: 'contact', label: 'Contact Information'},
];

export function LandingPageBuilder({
  event,
  initialLandingPage,
  formFields,
  ticketCategories,
  onSaved,
  onEventUpdated,
}: LandingPageBuilderProps) {
  const [config, setConfig] = useState<LandingPageConfig>(initialLandingPage);
  const [bannerUrl, setBannerUrl] = useState(event.bannerUrl);
  const [selectedSectionId, setSelectedSectionId] = useState<string>(
    initialLandingPage.sections[0]?.id || ''
  );
  const [builderMode, setBuilderMode] = useState<'edit' | 'full-preview'>('edit');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const previewEvent: EventRecord = {...event, bannerUrl};

  async function saveLandingPage() {
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const [landingRes, eventRes] = await Promise.all([
        apiFetch<{landingPage: LandingPageConfig}>(`/api/events/${event.id}/landing-page`, {
          method: 'PUT',
          body: JSON.stringify({
            templateId: config.templateId,
            theme: config.theme,
            hero: config.hero,
            sections: config.sections,
          }),
        }),
        bannerUrl !== event.bannerUrl
          ? apiFetch<{event: EventRecord}>(`/api/events/${event.id}`, {
              method: 'PUT',
              body: JSON.stringify({bannerUrl}),
            })
          : Promise.resolve(null),
      ]);

      setConfig(landingRes.landingPage);
      onSaved(landingRes.landingPage);
      if (eventRes && onEventUpdated) {
        onEventUpdated(eventRes.event);
      }
      setNotice('Landing page saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save landing page.');
    } finally {
      setSaving(false);
    }
  }

  async function handleBannerUpload(file: File | undefined) {
    if (!file) return;
    setUploadingBanner(true);
    setError('');
    try {
      const uploaded = await uploadFile(file);
      setBannerUrl(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Banner upload failed.');
    } finally {
      setUploadingBanner(false);
    }
  }

  function moveSection(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= config.sections.length) return;
    const next = [...config.sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    setConfig((prev) => ({...prev, sections: next}));
  }

  function handleDrop(targetIndex: number) {
    if (draggedIndex === null || draggedIndex === targetIndex) {
      setDraggedIndex(null);
      return;
    }
    const next = [...config.sections];
    const [moved] = next.splice(draggedIndex, 1);
    next.splice(targetIndex, 0, moved);
    setConfig((prev) => ({...prev, sections: next}));
    setDraggedIndex(null);
  }

  function addSection(type: LandingSectionType) {
    const id = `sec_${type}_${Date.now()}`;
    const label = SECTION_CATALOG.find((s) => s.type === type)?.label || type;
    const newSection: LandingSection = {
      id,
      type,
      title: label,
      visible: true,
      data:
        type === 'about'
          ? {body: event.description}
          : type === 'schedule'
            ? {items: [{id: `it_${Date.now()}`, time: '10:00 AM', title: 'Opening Session', speaker: 'Host', track: 'Main Hall'}]}
            : type === 'speakers'
              ? {speakers: [{id: `sp_${Date.now()}`, name: 'Guest Speaker', role: 'Keynote Speaker', organization: '', bio: '', photoUrl: '/src/assets/images/speaker_portrait_arjun_1796748981928.jpg'}]}
              : type === 'sponsors'
                ? {sponsors: [{id: `sn_${Date.now()}`, name: 'Partner Organization', tier: 'Gold Sponsor', website: ''}]}
                : type === 'venue'
                  ? {address: event.venue, directions: '', mapUrl: ''}
                  : type === 'faqs'
                    ? {faqs: [{id: `fq_${Date.now()}`, question: 'Is registration free?', answer: 'Yes, admission is free.'}]}
                    : {email: event.contactEmail, phone: event.contactPhone, hours: 'Mon–Fri, 9:00 AM – 6:00 PM'},
    };
    setConfig((prev) => ({...prev, sections: [...prev.sections, newSection]}));
    setSelectedSectionId(id);
  }

  function removeSection(id: string) {
    setConfig((prev) => {
      const next = prev.sections.filter((s) => s.id !== id);
      if (selectedSectionId === id) setSelectedSectionId(next[0]?.id || '');
      return {...prev, sections: next};
    });
  }

  function updateSection(id: string, updater: (sec: LandingSection) => LandingSection) {
    setConfig((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === id ? updater(s) : s)),
    }));
  }

  async function handleSpeakerPhotoUpload(secId: string, speakerId: string, file: File | undefined) {
    if (!file) return;
    try {
      const uploaded = await uploadFile(file);
      updateSection(secId, (sec) => ({
        ...sec,
        data: {
          ...sec.data,
          speakers: (sec.data.speakers || []).map((sp) =>
            sp.id === speakerId ? {...sp, photoUrl: uploaded.url} : sp
          ),
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Photo upload failed.');
    }
  }

  const activeSection = config.sections.find((s) => s.id === selectedSectionId);

  return (
    <div className="space-y-4">
      {/* Builder Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 rounded-lg border border-slate-200 bg-white px-4 py-3 sm:px-5 sm:py-3.5">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setBuilderMode('edit')}
              className={`rounded px-2.5 sm:px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                builderMode === 'edit' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Builder &amp; Preview
            </button>
            <button
              type="button"
              onClick={() => setBuilderMode('full-preview')}
              className={`rounded px-2.5 sm:px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                builderMode === 'full-preview' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Full Preview
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1 rounded-md bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              title="Desktop preview"
              className={`rounded p-1.5 cursor-pointer ${
                previewDevice === 'desktop' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              title="Mobile preview"
              className={`rounded p-1.5 cursor-pointer ${
                previewDevice === 'mobile' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex w-full sm:w-auto flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
          {notice && <span className="text-xs font-medium text-emerald-700">{notice}</span>}
          {error && <span className="text-xs font-medium text-red-600">{error}</span>}
          <button
            type="button"
            onClick={saveLandingPage}
            disabled={saving || uploadingBanner}
            className="w-full sm:w-auto rounded-md bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Landing Page'}
          </button>
        </div>
      </div>

      {builderMode === 'full-preview' ? (
        <div className="overflow-hidden rounded-lg border border-slate-300 bg-white">
          <div className={previewDevice === 'mobile' ? 'mx-auto max-w-[400px] border-x border-slate-200' : ''}>
            <EventLandingRenderer
              event={previewEvent}
              landingPage={config}
              formFields={formFields}
              ticketCategories={ticketCategories}
              registrationState={{isOpen: true, closedReason: ''}}
              isPreview
            />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
          {/* Left Editor Controls */}
          <div className="space-y-5 xl:col-span-5">
            {/* Template & Theme */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
              <h3 className="font-display text-sm font-bold text-slate-900">01. Template &amp; Appearance</h3>

              <div>
                <label className="block text-xs font-medium text-slate-600">Layout Template</label>
                <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    {id: 'editorial-summit', label: 'Editorial', desc: 'Split hero + full sections'},
                    {id: 'modern-grid', label: 'Modern Grid', desc: 'Sticky form sidebar'},
                    {id: 'minimal-spotlight', label: 'Minimal', desc: 'Centered spotlight'},
                  ].map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        setConfig((prev) => ({...prev, templateId: tpl.id as LandingTemplateId}))
                      }
                      className={`rounded-md border p-2 text-left cursor-pointer ${
                        config.templateId === tpl.id
                          ? 'border-[#1E40AF] bg-blue-50 text-[#1E40AF]'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-semibold">{tpl.label}</div>
                      <div className="mt-0.5 text-[10px] opacity-75">{tpl.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-[11px] text-slate-500">Primary</label>
                  <input
                    type="color"
                    value={config.theme.primaryColor}
                    onChange={(e) =>
                      setConfig((p) => ({...p, theme: {...p.theme, primaryColor: e.target.value}}))
                    }
                    className="mt-1 h-8 w-full cursor-pointer rounded border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500">Accent CTA</label>
                  <input
                    type="color"
                    value={config.theme.accentColor}
                    onChange={(e) =>
                      setConfig((p) => ({...p, theme: {...p.theme, accentColor: e.target.value}}))
                    }
                    className="mt-1 h-8 w-full cursor-pointer rounded border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500">Background</label>
                  <input
                    type="color"
                    value={config.theme.backgroundColor}
                    onChange={(e) =>
                      setConfig((p) => ({...p, theme: {...p.theme, backgroundColor: e.target.value}}))
                    }
                    className="mt-1 h-8 w-full cursor-pointer rounded border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500">Text</label>
                  <input
                    type="color"
                    value={config.theme.textColor}
                    onChange={(e) =>
                      setConfig((p) => ({...p, theme: {...p.theme, textColor: e.target.value}}))
                    }
                    className="mt-1 h-8 w-full cursor-pointer rounded border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500">Heading Font</label>
                  <select
                    value={config.theme.headingFont}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        theme: {...p.theme, headingFont: e.target.value as LandingPageConfig['theme']['headingFont']},
                      }))
                    }
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                    <option value="Fraunces">Fraunces Serif</option>
                    <option value="DM Sans">DM Sans</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500">Body Font</label>
                  <select
                    value={config.theme.bodyFont}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        theme: {...p.theme, bodyFont: e.target.value as LandingPageConfig['theme']['bodyFont']},
                      }))
                    }
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="DM Sans">DM Sans</option>
                    <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500">Button Style</label>
                  <select
                    value={config.theme.buttonStyle}
                    onChange={(e) =>
                      setConfig((p) => ({
                        ...p,
                        theme: {...p.theme, buttonStyle: e.target.value as 'rounded' | 'sharp'},
                      }))
                    }
                    className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
                  >
                    <option value="rounded">Rounded</option>
                    <option value="sharp">Sharp</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Hero, Banner & Highlights */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-slate-900">02. Hero Banner, Heading &amp; Highlights</h3>
              <div>
                <label className="block text-xs font-medium text-slate-600">Hero Banner Image</label>
                <div className="mt-1 flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    type="text"
                    value={bannerUrl}
                    onChange={(e) => setBannerUrl(e.target.value)}
                    placeholder="Banner image URL"
                    className="w-full min-w-0 flex-1 rounded-md border border-slate-300 px-2.5 py-2 sm:py-1.5 text-xs"
                  />
                  <label className="inline-flex justify-center items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-3 py-2 sm:py-1.5 text-xs font-medium cursor-pointer shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingBanner ? 'Uploading...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) => handleBannerUpload(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600">Headline</label>
                <input
                  type="text"
                  value={config.hero.headline}
                  onChange={(e) =>
                    setConfig((p) => ({...p, hero: {...p.hero, headline: e.target.value}}))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">Subheadline</label>
                <textarea
                  rows={2}
                  value={config.hero.subheadline}
                  onChange={(e) =>
                    setConfig((p) => ({...p, hero: {...p.hero, subheadline: e.target.value}}))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600">CTA Button Text</label>
                <input
                  type="text"
                  value={config.hero.ctaText}
                  onChange={(e) =>
                    setConfig((p) => ({...p, hero: {...p.hero, ctaText: e.target.value}}))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-medium text-slate-600">Event Highlights</label>
                  <button
                    type="button"
                    onClick={() =>
                      setConfig((p) => ({
                        ...p,
                        hero: {...p.hero, highlights: [...p.hero.highlights, 'New highlight point']},
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#1E40AF] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3 w-3" /> Add
                  </button>
                </div>
                <div className="mt-1.5 space-y-2">
                  {config.hero.highlights.map((hl, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={hl}
                        onChange={(e) =>
                          setConfig((p) => ({
                            ...p,
                            hero: {
                              ...p.hero,
                              highlights: p.hero.highlights.map((item, i) =>
                                i === idx ? e.target.value : item
                              ),
                            },
                          }))
                        }
                        className="flex-1 rounded border border-slate-300 px-2.5 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            hero: {
                              ...p.hero,
                              highlights: p.hero.highlights.filter((_, i) => i !== idx),
                            },
                          }))
                        }
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Sections Order & Drag-and-Drop */}
            <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  03. Sections (Drag or Arrow to Reorder)
                </h3>
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) {
                      addSection(e.target.value as LandingSectionType);
                      e.target.value = '';
                    }
                  }}
                  className="w-full sm:w-auto rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 sm:py-1 text-xs font-medium text-slate-700"
                >
                  <option value="">+ Add Section</option>
                  {SECTION_CATALOG.map((cat) => (
                    <option key={cat.type} value={cat.type}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                {config.sections.map((sec, idx) => (
                  <div
                    key={sec.id}
                    draggable
                    onDragStart={() => setDraggedIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(idx)}
                    onClick={() => setSelectedSectionId(sec.id)}
                    className={`flex items-center justify-between gap-2 rounded-md border px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                      selectedSectionId === sec.id
                        ? 'border-[#1E40AF] bg-blue-50/60'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <GripVertical className="h-3.5 w-3.5 text-slate-400 shrink-0 cursor-grab" />
                      <span className="truncate font-semibold text-slate-800">{sec.title}</span>
                    </div>

                    <div className="flex items-center gap-0.5 sm:gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === config.sections.length - 1}
                        className="p-1.5 text-slate-500 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateSection(sec.id, (s) => ({...s, visible: !s.visible}))
                        }
                        className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
                        title={sec.visible ? 'Hide section' : 'Show section'}
                      >
                        {sec.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSection(sec.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Remove section"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Active Section Content Editor */}
            {activeSection && (
              <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Edit: {activeSection.title}
                  </h3>
                  <span className="font-mono text-[11px] text-slate-400">{activeSection.type}</span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">Section Heading</label>
                  <input
                    type="text"
                    value={activeSection.title}
                    onChange={(e) =>
                      updateSection(activeSection.id, (s) => ({...s, title: e.target.value}))
                    }
                    className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
                  />
                </div>

                {activeSection.type === 'about' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600">About Copy</label>
                    <textarea
                      rows={4}
                      value={activeSection.data.body || ''}
                      onChange={(e) =>
                        updateSection(activeSection.id, (s) => ({
                          ...s,
                          data: {...s.data, body: e.target.value},
                        }))
                      }
                      className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                )}

                {activeSection.type === 'schedule' && (
                  <div className="space-y-3">
                    {(activeSection.data.items || []).map((item) => (
                      <div key={item.id} className="rounded border border-slate-200 bg-slate-50 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={item.time}
                            placeholder="10:00 AM – 11:00 AM"
                            onChange={(e) =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  items: (s.data.items || []).map((i) =>
                                    i.id === item.id ? {...i, time: e.target.value} : i
                                  ),
                                },
                              }))
                            }
                            className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  items: (s.data.items || []).filter((i) => i.id !== item.id),
                                },
                              }))
                            }
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <input
                          type="text"
                          value={item.title}
                          placeholder="Session Title"
                          onChange={(e) =>
                            updateSection(activeSection.id, (s) => ({
                              ...s,
                              data: {
                                ...s.data,
                                items: (s.data.items || []).map((i) =>
                                  i.id === item.id ? {...i, title: e.target.value} : i
                                ),
                              },
                            }))
                          }
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={item.speaker}
                            placeholder="Speaker"
                            onChange={(e) =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  items: (s.data.items || []).map((i) =>
                                    i.id === item.id ? {...i, speaker: e.target.value} : i
                                  ),
                                },
                              }))
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                          <input
                            type="text"
                            value={item.track}
                            placeholder="Hall / Track"
                            onChange={(e) =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  items: (s.data.items || []).map((i) =>
                                    i.id === item.id ? {...i, track: e.target.value} : i
                                  ),
                                },
                              }))
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateSection(activeSection.id, (s) => ({
                          ...s,
                          data: {
                            ...s.data,
                            items: [
                              ...(s.data.items || []),
                              {
                                id: `sch_${Date.now()}`,
                                time: '02:00 PM',
                                title: 'New Session',
                                speaker: 'Speaker Name',
                                track: 'Main Stage',
                              },
                            ],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E40AF] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Schedule Item
                    </button>
                  </div>
                )}

                {activeSection.type === 'speakers' && (
                  <div className="space-y-3">
                    {(activeSection.data.speakers || []).map((spk) => (
                      <div key={spk.id} className="rounded border border-slate-200 bg-slate-50 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={spk.name}
                            placeholder="Speaker Name"
                            onChange={(e) =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  speakers: (s.data.speakers || []).map((x) =>
                                    x.id === spk.id ? {...x, name: e.target.value} : x
                                  ),
                                },
                              }))
                            }
                            className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  speakers: (s.data.speakers || []).filter((x) => x.id !== spk.id),
                                },
                              }))
                            }
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={spk.role}
                            placeholder="Role"
                            onChange={(e) =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  speakers: (s.data.speakers || []).map((x) =>
                                    x.id === spk.id ? {...x, role: e.target.value} : x
                                  ),
                                },
                              }))
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                          <input
                            type="text"
                            value={spk.organization}
                            placeholder="Organization"
                            onChange={(e) =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  speakers: (s.data.speakers || []).map((x) =>
                                    x.id === spk.id ? {...x, organization: e.target.value} : x
                                  ),
                                },
                              }))
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                        </div>
                        <textarea
                          rows={2}
                          value={spk.bio}
                          placeholder="Short bio"
                          onChange={(e) =>
                            updateSection(activeSection.id, (s) => ({
                              ...s,
                              data: {
                                ...s.data,
                                speakers: (s.data.speakers || []).map((x) =>
                                  x.id === spk.id ? {...x, bio: e.target.value} : x
                                ),
                              },
                            }))
                          }
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        />
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <input
                            type="text"
                            value={spk.photoUrl}
                            placeholder="Photo URL"
                            onChange={(e) =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  speakers: (s.data.speakers || []).map((x) =>
                                    x.id === spk.id ? {...x, photoUrl: e.target.value} : x
                                  ),
                                },
                              }))
                            }
                            className="w-full min-w-0 flex-1 rounded border border-slate-300 bg-white px-2 py-1.5 sm:py-1 text-xs"
                          />
                          <label className="inline-flex justify-center items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 sm:py-1 text-[11px] font-medium cursor-pointer shrink-0">
                            <Upload className="h-3 w-3" /> Photo
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              className="hidden"
                              onChange={(e) =>
                                handleSpeakerPhotoUpload(activeSection.id, spk.id, e.target.files?.[0])
                              }
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateSection(activeSection.id, (s) => ({
                          ...s,
                          data: {
                            ...s.data,
                            speakers: [
                              ...(s.data.speakers || []),
                              {
                                id: `spk_${Date.now()}`,
                                name: 'New Speaker',
                                role: 'Guest Speaker',
                                organization: '',
                                bio: '',
                                photoUrl: '/src/assets/images/speaker_portrait_arjun_1796748981928.jpg',
                              },
                            ],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E40AF] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Speaker
                    </button>
                  </div>
                )}

                {activeSection.type === 'sponsors' && (
                  <div className="space-y-3">
                    {(activeSection.data.sponsors || []).map((spn) => (
                      <div key={spn.id} className="rounded border border-slate-200 bg-slate-50 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={spn.name}
                            placeholder="Sponsor Name"
                            onChange={(e) =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  sponsors: (s.data.sponsors || []).map((x) =>
                                    x.id === spn.id ? {...x, name: e.target.value} : x
                                  ),
                                },
                              }))
                            }
                            className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  sponsors: (s.data.sponsors || []).filter((x) => x.id !== spn.id),
                                },
                              }))
                            }
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={spn.tier}
                            placeholder="Tier (e.g. Gold)"
                            onChange={(e) =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  sponsors: (s.data.sponsors || []).map((x) =>
                                    x.id === spn.id ? {...x, tier: e.target.value} : x
                                  ),
                                },
                              }))
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                          <input
                            type="url"
                            value={spn.website}
                            placeholder="https://..."
                            onChange={(e) =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  sponsors: (s.data.sponsors || []).map((x) =>
                                    x.id === spn.id ? {...x, website: e.target.value} : x
                                  ),
                                },
                              }))
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                        </div>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateSection(activeSection.id, (s) => ({
                          ...s,
                          data: {
                            ...s.data,
                            sponsors: [
                              ...(s.data.sponsors || []),
                              {id: `spn_${Date.now()}`, name: 'New Partner', tier: 'Partner', website: ''},
                            ],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E40AF] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Sponsor
                    </button>
                  </div>
                )}

                {activeSection.type === 'venue' && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-600">Address / Room</label>
                      <input
                        type="text"
                        value={activeSection.data.address || ''}
                        onChange={(e) =>
                          updateSection(activeSection.id, (s) => ({
                            ...s,
                            data: {...s.data, address: e.target.value},
                          }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600">Access Directions</label>
                      <textarea
                        rows={2}
                        value={activeSection.data.directions || ''}
                        onChange={(e) =>
                          updateSection(activeSection.id, (s) => ({
                            ...s,
                            data: {...s.data, directions: e.target.value},
                          }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600">Map Link (Optional)</label>
                      <input
                        type="url"
                        value={activeSection.data.mapUrl || ''}
                        onChange={(e) =>
                          updateSection(activeSection.id, (s) => ({
                            ...s,
                            data: {...s.data, mapUrl: e.target.value},
                          }))
                        }
                        className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                )}

                {activeSection.type === 'faqs' && (
                  <div className="space-y-3">
                    {(activeSection.data.faqs || []).map((faq) => (
                      <div key={faq.id} className="rounded border border-slate-200 bg-slate-50 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <input
                            type="text"
                            value={faq.question}
                            placeholder="Question"
                            onChange={(e) =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  faqs: (s.data.faqs || []).map((x) =>
                                    x.id === faq.id ? {...x, question: e.target.value} : x
                                  ),
                                },
                              }))
                            }
                            className="flex-1 rounded border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateSection(activeSection.id, (s) => ({
                                ...s,
                                data: {
                                  ...s.data,
                                  faqs: (s.data.faqs || []).filter((x) => x.id !== faq.id),
                                },
                              }))
                            }
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <textarea
                          rows={2}
                          value={faq.answer}
                          placeholder="Answer"
                          onChange={(e) =>
                            updateSection(activeSection.id, (s) => ({
                              ...s,
                              data: {
                                ...s.data,
                                faqs: (s.data.faqs || []).map((x) =>
                                  x.id === faq.id ? {...x, answer: e.target.value} : x
                                ),
                              },
                            }))
                          }
                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateSection(activeSection.id, (s) => ({
                          ...s,
                          data: {
                            ...s.data,
                            faqs: [
                              ...(s.data.faqs || []),
                              {id: `faq_${Date.now()}`, question: 'New Question?', answer: 'Answer here.'},
                            ],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E40AF] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add FAQ
                    </button>
                  </div>
                )}

                {activeSection.type === 'contact' && (
                  <div className="space-y-2.5">
                    <input
                      type="email"
                      value={activeSection.data.email || ''}
                      placeholder="Contact Email"
                      onChange={(e) =>
                        updateSection(activeSection.id, (s) => ({
                          ...s,
                          data: {...s.data, email: e.target.value},
                        }))
                      }
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="tel"
                      value={activeSection.data.phone || ''}
                      placeholder="Contact Phone"
                      onChange={(e) =>
                        updateSection(activeSection.id, (s) => ({
                          ...s,
                          data: {...s.data, phone: e.target.value},
                        }))
                      }
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={activeSection.data.hours || ''}
                      placeholder="Support Hours"
                      onChange={(e) =>
                        updateSection(activeSection.id, (s) => ({
                          ...s,
                          data: {...s.data, hours: e.target.value},
                        }))
                      }
                      className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Live Interactive Preview Pane */}
          <div className="xl:col-span-7">
            <div className="xl:sticky xl:top-6 overflow-hidden rounded-lg border border-slate-300 bg-white">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-600">
                <span className="truncate font-mono">/event/{event.slug}</span>
                <span className="shrink-0">Live Preview</span>
              </div>
              <div className="xl:max-h-[78vh] xl:overflow-y-auto">
                <div className={previewDevice === 'mobile' ? 'mx-auto max-w-[390px] border-x border-slate-200' : ''}>
                  <EventLandingRenderer
                    event={previewEvent}
                    landingPage={config}
                    formFields={formFields}
                    ticketCategories={ticketCategories}
                    registrationState={{isOpen: true, closedReason: ''}}
                    isPreview
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
