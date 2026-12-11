import {useState} from 'react';
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  Award,
  Calendar,
  Eye,
  EyeOff,
  GripVertical,
  HelpCircle,
  Layout,
  Mail,
  MapPin,
  Monitor,
  Palette,
  Plus,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import {apiFetch, uploadFile} from '../lib/api';
import type {
  EventRecord,
  EventStatus,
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
  onStatusChange?: (status: EventStatus) => Promise<void>;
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

const COLOR_SWATCHES = ['#2563EB', '#4338CA', '#0B1528', '#DC2626', '#D97706', '#0D9488'];

function getSectionIcon(type: LandingSectionType) {
  switch (type) {
    case 'about':
      return AlignLeft;
    case 'schedule':
      return Calendar;
    case 'speakers':
      return Users;
    case 'sponsors':
      return Award;
    case 'venue':
      return MapPin;
    case 'faqs':
      return HelpCircle;
    case 'contact':
      return Mail;
    default:
      return Layout;
  }
}

export function LandingPageBuilder({
  event,
  initialLandingPage,
  formFields,
  ticketCategories,
  onSaved,
  onEventUpdated,
  onStatusChange,
}: LandingPageBuilderProps) {
  const [config, setConfig] = useState<LandingPageConfig>(initialLandingPage);
  const [bannerUrl, setBannerUrl] = useState(event.bannerUrl);
  const [selectionTarget, setSelectionTarget] = useState<'hero' | string>('hero');
  const [inspectorTab, setInspectorTab] = useState<'content' | 'theme'>('content');
  const [builderMode, setBuilderMode] = useState<'edit' | 'full-preview'>('edit');
  const [mobilePane, setMobilePane] = useState<'sections' | 'preview' | 'customize'>('preview');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const previewEvent: EventRecord = {...event, bannerUrl};
  const activeSection =
    selectionTarget !== 'hero'
      ? config.sections.find((s) => s.id === selectionTarget) || null
      : null;

  async function saveLandingPage(targetStatus?: EventStatus) {
    if (targetStatus) setPublishing(true);
    else setSaving(true);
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

      if (targetStatus && onStatusChange && event.status !== targetStatus) {
        await onStatusChange(targetStatus);
        setNotice(targetStatus === 'published' ? 'Landing page saved and published!' : 'Saved as draft.');
      } else {
        setNotice('Landing page changes saved.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save landing page.');
    } finally {
      setSaving(false);
      setPublishing(false);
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
    setSelectionTarget(id);
    setInspectorTab('content');
  }

  function removeSection(id: string) {
    setConfig((prev) => {
      const next = prev.sections.filter((s) => s.id !== id);
      if (selectionTarget === id) setSelectionTarget(next[0]?.id || 'hero');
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

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 sm:px-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setBuilderMode('edit')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                builderMode === 'edit' ? 'bg-white text-[#0B1528] shadow-2xs' : 'text-slate-600'
              }`}
            >
              3-Column Studio
            </button>
            <button
              type="button"
              onClick={() => setBuilderMode('full-preview')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                builderMode === 'full-preview' ? 'bg-white text-[#0B1528] shadow-2xs' : 'text-slate-600'
              }`}
            >
              Full Preview
            </button>
          </div>

          <div className="hidden sm:flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setPreviewDevice('desktop')}
              title="Desktop preview"
              className={`rounded-lg p-1.5 cursor-pointer ${
                previewDevice === 'desktop' ? 'bg-white text-[#0B1528] shadow-2xs' : 'text-slate-500'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice('mobile')}
              title="Mobile preview"
              className={`rounded-lg p-1.5 cursor-pointer ${
                previewDevice === 'mobile' ? 'bg-white text-[#0B1528] shadow-2xs' : 'text-slate-500'
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex w-full sm:w-auto flex-wrap items-center justify-end gap-2.5">
          {notice && <span className="text-xs font-semibold text-emerald-700">{notice}</span>}
          {error && <span className="text-xs font-semibold text-red-600">{error}</span>}

          {onStatusChange && event.status === 'published' ? (
            <button
              type="button"
              onClick={() => saveLandingPage('draft')}
              disabled={saving || publishing || uploadingBanner}
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              Save as Draft
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => saveLandingPage()}
            disabled={saving || publishing || uploadingBanner}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B1528] hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>

          {onStatusChange && event.status !== 'published' && (
            <button
              type="button"
              onClick={() => saveLandingPage('published')}
              disabled={saving || publishing || uploadingBanner}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1E40AF] disabled:opacity-60 cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              {publishing ? 'Publishing...' : 'Save & Publish'}
            </button>
          )}
        </div>
      </div>

      {builderMode === 'full-preview' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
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
        <div className="space-y-4">
          {/* Mobile/Tablet Pane Switcher */}
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200/80 bg-white p-1 shadow-2xs xl:hidden">
            {(
              [
                {id: 'sections', label: 'Sections'},
                {id: 'preview', label: 'Live Preview'},
                {id: 'customize', label: 'Style & Edit'},
              ] as const
            ).map((pane) => (
              <button
                key={pane.id}
                type="button"
                onClick={() => setMobilePane(pane.id)}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  mobilePane === pane.id ? 'bg-[#0B1528] text-white shadow-2xs' : 'text-slate-600'
                }`}
              >
                {pane.label}
              </button>
            ))}
          </div>

          {/* Three-Column Studio Workspace: Left Sections (3) | Center Live Preview (6) | Right Customization (3) */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
            {/* COLUMN 1: Left Sidebar — Manage Page Sections */}
            <aside
              className={`${
                mobilePane === 'sections' ? 'block' : 'hidden xl:block'
              } rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4 xl:col-span-3`}
            >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500">
                Page Sections
              </h3>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {config.sections.length + 1} blocks
              </span>
            </div>

            {/* Hero Banner Selector */}
            <button
              type="button"
              onClick={() => {
                setSelectionTarget('hero');
                setInspectorTab('content');
                setMobilePane('customize');
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer ${
                selectionTarget === 'hero' && inspectorTab === 'content'
                  ? 'border-[#1D4ED8] bg-blue-50/70 text-[#1D4ED8]'
                  : 'border-slate-200 bg-slate-50/60 text-[#0B1528] hover:bg-slate-50'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                Hero Banner &amp; CTA
              </span>
              <span className="text-[10px] font-medium opacity-75">Pinned</span>
            </button>

            {/* Draggable Sections Stack */}
            <div className="space-y-1.5">
              {config.sections.map((sec, idx) => {
                const isSelected = selectionTarget === sec.id && inspectorTab === 'content';
                const SecIcon = getSectionIcon(sec.type);
                return (
                  <div
                    key={sec.id}
                    draggable
                    onDragStart={() => setDraggedIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDrop(idx)}
                    onClick={() => {
                      setSelectionTarget(sec.id);
                      setInspectorTab('content');
                      setMobilePane('customize');
                    }}
                    className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#2563EB] bg-blue-50/70 text-[#0B1528]'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <GripVertical className="h-3.5 w-3.5 text-slate-300 shrink-0 cursor-grab" />
                      <SecIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className={`truncate font-semibold ${!sec.visible ? 'line-through opacity-50' : ''}`}>
                        {sec.title}
                      </span>
                    </div>

                    <div className="flex items-center shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 text-slate-400 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveSection(idx, 1)}
                        disabled={idx === config.sections.length - 1}
                        className="p-1 text-slate-400 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSection(sec.id, (s) => ({...s, visible: !s.visible}))}
                        className="p-1 text-slate-400 hover:text-slate-900 cursor-pointer"
                        title={sec.visible ? 'Hide section' : 'Show section'}
                      >
                        {sec.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSection(sec.id)}
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Remove section"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Add Section Menu */}
            <div className="border-t border-slate-100 pt-3">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1.5">
                Add New Section
              </label>
              <select
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) {
                    addSection(e.target.value as LandingSectionType);
                    e.target.value = '';
                  }
                }}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-[#0B1528] focus:border-[#1D4ED8] focus:outline-none cursor-pointer"
              >
                <option value="">+ Choose section block...</option>
                {SECTION_CATALOG.map((cat) => (
                  <option key={cat.type} value={cat.type}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </aside>

          {/* COLUMN 2: Center Live Event Page Canvas */}
          <div className={`${mobilePane === 'preview' ? 'block' : 'hidden xl:block'} xl:col-span-6`}>
            <div className="xl:sticky xl:top-20 rounded-2xl border border-slate-200/80 bg-[#F1F5F9] p-2.5 sm:p-3 shadow-inner">
              <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-sm">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-white px-4 py-2 text-xs text-slate-500">
                  <span className="font-mono truncate text-[11px]">/event/{event.slug}</span>
                  <span className="shrink-0 font-semibold text-[#2563EB]">Live Preview</span>
                </div>
                <div className="xl:max-h-[76vh] xl:overflow-y-auto">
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

          {/* COLUMN 3: Right Sidebar — Section & Theme Customization */}
          <aside
            className={`${
              mobilePane === 'customize' ? 'block' : 'hidden xl:block'
            } rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-4 xl:col-span-3`}
          >
            {/* Inspector Mode Switch */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setInspectorTab('content')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold cursor-pointer ${
                  inspectorTab === 'content' ? 'bg-white text-[#0B1528] shadow-2xs' : 'text-slate-600'
                }`}
              >
                <Layout className="h-3.5 w-3.5" />
                Customize
              </button>
              <button
                type="button"
                onClick={() => setInspectorTab('theme')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold cursor-pointer ${
                  inspectorTab === 'theme' ? 'bg-white text-[#0B1528] shadow-2xs' : 'text-slate-600'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                Theme
              </button>
            </div>

            {inspectorTab === 'theme' ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Theme &amp; Layout</label>
                  <div className="mt-2 grid grid-cols-3 gap-2">
                    {[
                      {
                        id: 'editorial-summit',
                        label: 'Summit',
                        previewBg: 'bg-[#0B1528]',
                        previewBar: 'bg-[#2563EB]',
                      },
                      {
                        id: 'modern-grid',
                        label: 'Split Grid',
                        previewBg: 'bg-slate-100',
                        previewBar: 'bg-[#0B1528]',
                      },
                      {
                        id: 'minimal-spotlight',
                        label: 'Minimal',
                        previewBg: 'bg-white border border-slate-200',
                        previewBar: 'bg-slate-800',
                      },
                    ].map((tpl) => {
                      const active = config.templateId === tpl.id;
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({...prev, templateId: tpl.id as LandingTemplateId}))
                          }
                          className={`rounded-xl border p-2 text-center transition-all cursor-pointer ${
                            active
                              ? 'border-[#2563EB] bg-blue-50/70 ring-1 ring-[#2563EB]/30'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <div className={`h-9 w-full rounded-lg p-1.5 ${tpl.previewBg}`}>
                            <div className={`h-2 w-2/3 rounded-xs ${tpl.previewBar}`} />
                            <div className="mt-1.5 h-1.5 w-1/2 rounded-xs bg-white/40" />
                          </div>
                          <div className="mt-1.5 text-[11px] font-semibold text-[#0B1528]">{tpl.label}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <label className="block text-xs font-semibold text-slate-700">Primary Brand Swatches</label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {COLOR_SWATCHES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() =>
                          setConfig((p) => ({
                            ...p,
                            theme: {...p.theme, primaryColor: hex, accentColor: hex},
                          }))
                        }
                        className={`h-6 w-6 rounded-full border cursor-pointer transition-transform ${
                          config.theme.primaryColor.toLowerCase() === hex.toLowerCase()
                            ? 'ring-2 ring-[#1D4ED8] ring-offset-2 scale-105'
                            : 'border-slate-200'
                        }`}
                        style={{backgroundColor: hex}}
                        title={`Set primary color ${hex}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-500">Primary</label>
                    <input
                      type="color"
                      value={config.theme.primaryColor}
                      onChange={(e) =>
                        setConfig((p) => ({...p, theme: {...p.theme, primaryColor: e.target.value}}))
                      }
                      className="mt-1 h-8 w-full cursor-pointer rounded-lg border border-slate-200"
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
                      className="mt-1 h-8 w-full cursor-pointer rounded-lg border border-slate-200"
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
                      className="mt-1 h-8 w-full cursor-pointer rounded-lg border border-slate-200"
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
                      className="mt-1 h-8 w-full cursor-pointer rounded-lg border border-slate-200"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 border-t border-slate-100 pt-3">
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
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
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
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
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
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <option value="rounded">Rounded</option>
                      <option value="sharp">Sharp</option>
                    </select>
                  </div>
                </div>
              </div>
            ) : selectionTarget === 'hero' || !activeSection ? (
              <div className="space-y-3">
                <div className="border-b border-slate-100 pb-2">
                  <h4 className="font-display text-sm font-bold text-[#0B1528]">Hero Banner &amp; Intro</h4>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">Hero Banner Image</label>
                  <div className="mt-1 flex flex-col gap-2">
                    <input
                      type="text"
                      value={bannerUrl}
                      onChange={(e) => setBannerUrl(e.target.value)}
                      placeholder="Banner image URL"
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                    />
                    <label className="inline-flex justify-center items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-slate-100">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingBanner ? 'Uploading...' : 'Upload Custom Banner'}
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
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600">Subheadline</label>
                  <textarea
                    rows={3}
                    value={config.hero.subheadline}
                    onChange={(e) =>
                      setConfig((p) => ({...p, hero: {...p.hero, subheadline: e.target.value}}))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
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
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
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
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Add
                    </button>
                  </div>
                  <div className="mt-1.5 space-y-1.5">
                    {config.hero.highlights.map((hl, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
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
                          className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2 py-1 text-xs"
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
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <h4 className="font-display text-sm font-bold text-[#0B1528] truncate">
                    {activeSection.title}
                  </h4>
                  <span className="font-mono text-[10px] text-slate-400 uppercase">{activeSection.type}</span>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600">Section Heading</label>
                  <input
                    type="text"
                    value={activeSection.title}
                    onChange={(e) =>
                      updateSection(activeSection.id, (s) => ({...s, title: e.target.value}))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium"
                  />
                </div>

                {activeSection.type === 'about' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600">About Copy</label>
                    <textarea
                      rows={6}
                      value={activeSection.data.body || ''}
                      onChange={(e) =>
                        updateSection(activeSection.id, (s) => ({
                          ...s,
                          data: {...s.data, body: e.target.value},
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs leading-relaxed"
                    />
                  </div>
                )}

                {activeSection.type === 'schedule' && (
                  <div className="space-y-2.5">
                    {(activeSection.data.items || []).map((item) => (
                      <div key={item.id} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5">
                          <input
                            type="text"
                            value={item.time}
                            placeholder="10:00 AM"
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
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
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
                            className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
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
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
                        />
                        <div className="grid grid-cols-2 gap-1.5">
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
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                          <input
                            type="text"
                            value={item.track}
                            placeholder="Track"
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
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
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
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Schedule Item
                    </button>
                  </div>
                )}

                {activeSection.type === 'speakers' && (
                  <div className="space-y-2.5">
                    {(activeSection.data.speakers || []).map((spk) => (
                      <div key={spk.id} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5">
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
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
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
                            className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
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
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                          <input
                            type="text"
                            value={spk.organization}
                            placeholder="Company"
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
                            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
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
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                        />
                        <div className="flex items-center gap-1.5">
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
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                          <label className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium cursor-pointer shrink-0">
                            <Upload className="h-3 w-3" />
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
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Speaker
                    </button>
                  </div>
                )}

                {activeSection.type === 'sponsors' && (
                  <div className="space-y-2.5">
                    {(activeSection.data.sponsors || []).map((spn) => (
                      <div key={spn.id} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5">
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
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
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
                            className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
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
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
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
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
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
                            sponsors: [
                              ...(s.data.sponsors || []),
                              {id: `spn_${Date.now()}`, name: 'New Partner', tier: 'Partner', website: ''},
                            ],
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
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
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600">Access Directions</label>
                      <textarea
                        rows={3}
                        value={activeSection.data.directions || ''}
                        onChange={(e) =>
                          updateSection(activeSection.id, (s) => ({
                            ...s,
                            data: {...s.data, directions: e.target.value},
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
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
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                )}

                {activeSection.type === 'faqs' && (
                  <div className="space-y-2.5">
                    {(activeSection.data.faqs || []).map((faq) => (
                      <div key={faq.id} className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-1.5">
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
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-semibold"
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
                            className="text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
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
                          className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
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
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add FAQ
                    </button>
                  </div>
                )}

                {activeSection.type === 'contact' && (
                  <div className="space-y-2.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-600">Contact Email</label>
                      <input
                        type="email"
                        value={activeSection.data.email || ''}
                        onChange={(e) =>
                          updateSection(activeSection.id, (s) => ({
                            ...s,
                            data: {...s.data, email: e.target.value},
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600">Contact Phone</label>
                      <input
                        type="tel"
                        value={activeSection.data.phone || ''}
                        onChange={(e) =>
                          updateSection(activeSection.id, (s) => ({
                            ...s,
                            data: {...s.data, phone: e.target.value},
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600">Support Hours</label>
                      <input
                        type="text"
                        value={activeSection.data.hours || ''}
                        onChange={(e) =>
                          updateSection(activeSection.id, (s) => ({
                            ...s,
                            data: {...s.data, hours: e.target.value},
                          }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
        </div>
      )}
    </div>
  );
}
