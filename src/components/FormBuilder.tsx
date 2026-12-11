import {useState} from 'react';
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  Calendar,
  CheckSquare,
  ChevronDownSquare,
  CircleDot,
  Eye,
  Hash,
  Mail,
  PencilLine,
  Phone,
  Plus,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import {apiFetch} from '../lib/api';
import type {FormField, FormFieldType} from '../types';

interface FormBuilderProps {
  eventId: string;
  eventName?: string;
  initialFields: FormField[];
  onSaved: (fields: FormField[]) => void;
}

const FIELD_TYPES: {value: FormFieldType; label: string; icon: typeof Type}[] = [
  {value: 'short_text', label: 'Text Input', icon: Type},
  {value: 'email', label: 'Email', icon: Mail},
  {value: 'phone', label: 'Phone', icon: Phone},
  {value: 'number', label: 'Number', icon: Hash},
  {value: 'dropdown', label: 'Dropdown', icon: ChevronDownSquare},
  {value: 'radio', label: 'Radio Button', icon: CircleDot},
  {value: 'checkbox', label: 'Checkbox', icon: CheckSquare},
  {value: 'date', label: 'Date Picker', icon: Calendar},
  {value: 'long_text', label: 'Textarea', icon: AlignLeft},
  {value: 'file', label: 'File Upload', icon: Upload},
];

const QUICK_PRESETS: {label: string; type: FormFieldType; placeholder?: string; options?: string[]; required?: boolean}[] = [
  {label: 'Full Name', type: 'short_text', placeholder: 'Enter your full name', required: true},
  {label: 'Email Address', type: 'email', placeholder: 'you@example.com', required: true},
  {label: 'Phone Number', type: 'phone', placeholder: '+91 98765 43210', required: true},
  {label: 'College / University', type: 'short_text', placeholder: 'e.g. NIT Surathkal'},
  {label: 'Course / Branch', type: 'short_text', placeholder: 'e.g. B.Tech Computer Science'},
  {label: 'Year of Study', type: 'dropdown', options: ['1st Year', '2nd Year', '3rd Year', 'Final Year', 'Graduated']},
  {label: 'Company', type: 'short_text', placeholder: 'Company name'},
  {label: 'Designation', type: 'short_text', placeholder: 'e.g. Software Engineer'},
  {label: 'Age', type: 'number', placeholder: '18'},
  {label: 'Gender', type: 'radio', options: ['Female', 'Male', 'Non-binary', 'Prefer not to say']},
  {label: 'Address', type: 'long_text', placeholder: 'City, State, Postal Code'},
];

export function FormBuilder({eventId, eventName = 'Event', initialFields, onSaved}: FormBuilderProps) {
  const [fields, setFields] = useState<FormField[]>(initialFields);
  const [selectedFieldId, setSelectedFieldId] = useState<string>(initialFields[0]?.id || '');
  const [mobilePane, setMobilePane] = useState<'fields' | 'canvas' | 'settings'>('canvas');
  const [previewMode, setPreviewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  const selectedField = fields.find((f) => f.id === selectedFieldId) || fields[0] || null;

  function addFieldByType(fieldType: FormFieldType, preset?: (typeof QUICK_PRESETS)[number]) {
    const defaultLabel =
      preset?.label ||
      FIELD_TYPES.find((t) => t.value === fieldType)?.label ||
      'Custom Field';
    const key = defaultLabel
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const id = `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const hasOptions = ['dropdown', 'radio', 'checkbox'].includes(fieldType);
    const newField: FormField = {
      id,
      eventId,
      label: defaultLabel,
      fieldKey: `${key || 'field'}_${fields.length + 1}`,
      fieldType,
      placeholder: preset?.placeholder || (hasOptions ? '' : `Enter ${defaultLabel.toLowerCase()}`),
      required: Boolean(preset?.required),
      options: preset?.options || (hasOptions ? ['Option 1', 'Option 2'] : []),
      validation: {},
      sortOrder: fields.length,
    };
    setFields((prev) => [...prev, newField]);
    setSelectedFieldId(id);
    setPreviewMode(false);
    setMobilePane('canvas');
  }

  function updateField(id: string, patch: Partial<FormField>) {
    setFields((prev) => prev.map((f) => (f.id === id ? {...f, ...patch} : f)));
  }

  function moveField(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= fields.length) return;
    const next = [...fields];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    setFields(next);
  }

  function removeField(id: string) {
    if (fields.length <= 1) return;
    const next = fields.filter((f) => f.id !== id);
    setFields(next);
    if (selectedFieldId === id) {
      setSelectedFieldId(next[0]?.id || '');
    }
  }

  async function saveFields() {
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await apiFetch<{formFields: FormField[]}>(`/api/events/${eventId}/form-fields`, {
        method: 'PUT',
        body: JSON.stringify({fields}),
      });
      setFields(res.formFields);
      if (res.formFields.length > 0 && !res.formFields.some((f) => f.id === selectedFieldId)) {
        setSelectedFieldId(res.formFields[0].id);
      }
      onSaved(res.formFields);
      setNotice('Registration form saved and synced.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save form fields.');
    } finally {
      setSaving(false);
    }
  }

  function renderPreviewControl(field: FormField) {
    if (field.fieldType === 'long_text') {
      return (
        <textarea
          rows={2}
          readOnly
          placeholder={field.placeholder || 'Enter detailed response...'}
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-600 focus:outline-none"
        />
      );
    }
    if (field.fieldType === 'dropdown') {
      return (
        <select
          disabled
          className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-600"
        >
          <option>{field.placeholder || 'Select an option'}</option>
          {field.options.map((opt, i) => (
            <option key={i}>{opt}</option>
          ))}
        </select>
      );
    }
    if (field.fieldType === 'radio') {
      return (
        <div className="mt-2 space-y-1.5">
          {field.options.map((opt, i) => (
            <div key={i} className="flex items-center gap-2 text-xs text-slate-600">
              <span className="h-3.5 w-3.5 rounded-full border border-slate-300 bg-white" />
              <span>{opt}</span>
            </div>
          ))}
        </div>
      );
    }
    if (field.fieldType === 'checkbox') {
      return (
        <div className="mt-2 space-y-1.5">
          {field.options.map((opt, i) => (
            <div key={i} className="flex items-center gap-2 text-xs text-slate-600">
              <span className="h-3.5 w-3.5 rounded border border-slate-300 bg-white" />
              <span>{opt}</span>
            </div>
          ))}
        </div>
      );
    }
    if (field.fieldType === 'file') {
      return (
        <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-500">
          <Upload className="h-3.5 w-3.5" />
          <span>Choose PDF or image file...</span>
        </div>
      );
    }
    return (
      <input
        type={field.fieldType === 'date' ? 'date' : 'text'}
        readOnly
        placeholder={field.placeholder || `Enter ${field.label.toLowerCase()}`}
        className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-600 focus:outline-none"
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white px-4 py-3.5 sm:px-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div>
          <h2 className="font-display text-base font-bold text-[#0B1528]">
            Registration Form Builder
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Collect the right information from your attendees.
          </p>
        </div>

        <div className="flex w-full sm:w-auto flex-wrap items-center justify-end gap-2.5">
          {notice && <span className="text-xs font-semibold text-emerald-700">{notice}</span>}
          {error && <span className="text-xs font-semibold text-red-600">{error}</span>}
          <button
            type="button"
            onClick={() => setPreviewMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              previewMode
                ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
                : 'border-slate-300 bg-white text-[#0B1528] hover:bg-slate-50'
            }`}
          >
            {previewMode ? <PencilLine className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            {previewMode ? 'Back to Editor' : 'Preview Form'}
          </button>
          <button
            type="button"
            onClick={saveFields}
            disabled={saving}
            className="rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Form'}
          </button>
        </div>
      </div>

      {previewMode ? (
        <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="text-center border-b border-slate-100 pb-5">
            <h3 className="font-display text-xl font-bold text-[#0B1528]">Register for {eventName}</h3>
            <p className="mt-1 text-xs text-slate-500">
              Preview of how attendees experience your registration fields.
            </p>
          </div>
          <div className="mt-6 space-y-4">
            {fields.map((field) => (
              <div key={field.id}>
                <label className="block text-xs font-semibold text-[#0B1528]">
                  {field.label} {field.required && <span className="text-red-600">*</span>}
                </label>
                {renderPreviewControl(field)}
              </div>
            ))}
            <button
              type="button"
              disabled
              className="mt-4 w-full rounded-xl bg-[#1D4ED8] py-2.5 text-xs font-semibold text-white opacity-90"
            >
              Register Now (Preview)
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Mobile/Tablet Pane Switcher */}
          <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200/80 bg-white p-1 shadow-2xs xl:hidden">
            {(
              [
                {id: 'fields', label: 'Add Fields'},
                {id: 'canvas', label: 'Form Canvas'},
                {id: 'settings', label: 'Settings'},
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

          {/* Three-Column Form Builder Studio */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12 items-start">
            {/* LEFT PANEL: Available Field Types & Quick Presets */}
            <aside
              className={`${
                mobilePane === 'fields' ? 'block' : 'hidden xl:block'
              } rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] space-y-5 xl:col-span-3`}
            >
            <div>
              <h3 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500">
                Form Fields
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-400">Click any type to append to form</p>

              <div className="mt-3 space-y-1.5">
                {FIELD_TYPES.map((ft) => {
                  const Icon = ft.icon;
                  return (
                    <button
                      key={ft.value}
                      type="button"
                      onClick={() => addFieldByType(ft.value)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-[#0B1528] hover:border-[#1D4ED8] hover:bg-blue-50/40 hover:text-[#1D4ED8] transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon className="h-3.5 w-3.5 text-slate-400" />
                        {ft.label}
                      </span>
                      <Plus className="h-3.5 w-3.5 opacity-60" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h4 className="font-display text-xs font-bold uppercase tracking-wider text-slate-500">
                Quick Presets
              </h4>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {QUICK_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => addFieldByType(preset.type, preset)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#1D4ED8] hover:bg-blue-50 hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          {/* CENTER PANEL: Interactive Live Form Preview */}
          <div
            className={`${
              mobilePane === 'canvas' ? 'block' : 'hidden xl:block'
            } rounded-2xl border border-slate-200/80 bg-[#F8FAFC] bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:18px_18px] p-3 sm:p-6 shadow-inner xl:col-span-5`}
          >
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-7 shadow-sm">
              <div className="text-center border-b border-slate-100 pb-5">
                <h3 className="font-display text-lg font-bold text-[#0B1528]">
                  Register for {eventName}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Click any field below to edit its label, options, or validation rules.
                </p>
              </div>

              {fields.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-500">
                  Add fields from the left panel to start building your registration form.
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {fields.map((field, idx) => {
                    const isSelected = selectedField?.id === field.id;
                    return (
                      <div
                        key={field.id}
                        onClick={() => setSelectedFieldId(field.id)}
                        className={`group rounded-xl border p-3.5 transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#2563EB] bg-blue-50/20 ring-2 ring-[#2563EB]/15'
                            : 'border-slate-200/90 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-semibold text-[#0B1528] cursor-pointer">
                            {field.label || 'Untitled Field'}{' '}
                            {field.required && <span className="text-red-600">*</span>}
                          </label>

                          <div
                            className="flex items-center gap-0.5 opacity-90 group-hover:opacity-100"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedFieldId(field.id);
                                setMobilePane('settings');
                              }}
                              className="xl:hidden rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-[#2563EB] mr-1 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => moveField(idx, -1)}
                              disabled={idx === 0}
                              title="Move up"
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => moveField(idx, 1)}
                              disabled={idx === fields.length - 1}
                              title="Move down"
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeField(field.id)}
                              disabled={fields.length <= 1}
                              title="Remove field"
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {renderPreviewControl(field)}
                      </div>
                    );
                  })}

                  <div className="pt-3">
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-xl bg-[#2563EB] py-2.5 text-xs font-semibold text-white shadow-xs opacity-95"
                    >
                      Register Now
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANEL: Selected Field Inspector */}
          <aside
            className={`${
              mobilePane === 'settings' ? 'block' : 'hidden xl:block'
            } rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] xl:col-span-4`}
          >
            <div className="border-b border-slate-100 pb-3">
              <h3 className="font-display text-sm font-bold text-[#0B1528]">Field Settings</h3>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Configure properties for the active field
              </p>
            </div>

            {!selectedField ? (
              <p className="py-10 text-center text-xs text-slate-500">
                Select a field in the center panel to configure its settings.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Field Label *</label>
                  <input
                    type="text"
                    value={selectedField.label}
                    onChange={(e) => updateField(selectedField.id, {label: e.target.value})}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-medium text-[#0B1528] focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>

                {/* Required Toggle */}
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                  <div>
                    <p className="text-xs font-semibold text-[#0B1528]">Required</p>
                    <p className="text-[11px] text-slate-500">Participant must fill this field</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={selectedField.required}
                    onClick={() => updateField(selectedField.id, {required: !selectedField.required})}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      selectedField.required ? 'bg-[#1D4ED8]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        selectedField.required ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Placeholder</label>
                  <input
                    type="text"
                    value={selectedField.placeholder}
                    onChange={(e) => updateField(selectedField.id, {placeholder: e.target.value})}
                    placeholder="Optional hint text"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-[#1D4ED8] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Field Type</label>
                  <select
                    value={selectedField.fieldType}
                    onChange={(e) => {
                      const nextType = e.target.value as FormFieldType;
                      updateField(selectedField.id, {
                        fieldType: nextType,
                        options:
                          ['dropdown', 'radio', 'checkbox'].includes(nextType) &&
                          selectedField.options.length === 0
                            ? ['Option 1', 'Option 2']
                            : selectedField.options,
                      });
                    }}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-[#0B1528] focus:border-[#1D4ED8] focus:outline-none"
                  >
                    {FIELD_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Custom Options Editor for Dropdown / Radio / Checkbox */}
                {['dropdown', 'radio', 'checkbox'].includes(selectedField.fieldType) && (
                  <div className="border-t border-slate-100 pt-3 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-slate-700">Custom Options</label>
                      <button
                        type="button"
                        onClick={() =>
                          updateField(selectedField.id, {
                            options: [...selectedField.options, `Option ${selectedField.options.length + 1}`],
                          })
                        }
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                      >
                        <Plus className="h-3 w-3" /> Add Option
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {selectedField.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) =>
                              updateField(selectedField.id, {
                                options: selectedField.options.map((o, i) =>
                                  i === optIdx ? e.target.value : o
                                ),
                              })
                            }
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                          />
                          <button
                            type="button"
                            disabled={selectedField.options.length <= 1}
                            onClick={() =>
                              updateField(selectedField.id, {
                                options: selectedField.options.filter((_, i) => i !== optIdx),
                              })
                            }
                            className="p-1 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Text Length or Numeric Validation */}
                {(['short_text', 'long_text'].includes(selectedField.fieldType) ||
                  selectedField.fieldType === 'number') && (
                  <div className="border-t border-slate-100 pt-3 grid grid-cols-2 gap-3">
                    {['short_text', 'long_text'].includes(selectedField.fieldType) ? (
                      <>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500">Min Length</label>
                          <input
                            type="number"
                            min={0}
                            value={selectedField.validation.minLength ?? ''}
                            onChange={(e) =>
                              updateField(selectedField.id, {
                                validation: {
                                  ...selectedField.validation,
                                  minLength: e.target.value ? Number(e.target.value) : undefined,
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500">Max Length</label>
                          <input
                            type="number"
                            min={1}
                            value={selectedField.validation.maxLength ?? ''}
                            onChange={(e) =>
                              updateField(selectedField.id, {
                                validation: {
                                  ...selectedField.validation,
                                  maxLength: e.target.value ? Number(e.target.value) : undefined,
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500">Min Value</label>
                          <input
                            type="number"
                            value={selectedField.validation.min ?? ''}
                            onChange={(e) =>
                              updateField(selectedField.id, {
                                validation: {
                                  ...selectedField.validation,
                                  min: e.target.value !== '' ? Number(e.target.value) : undefined,
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500">Max Value</label>
                          <input
                            type="number"
                            value={selectedField.validation.max ?? ''}
                            onChange={(e) =>
                              updateField(selectedField.id, {
                                validation: {
                                  ...selectedField.validation,
                                  max: e.target.value !== '' ? Number(e.target.value) : undefined,
                                },
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs"
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}

                <div className="border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    disabled={fields.length <= 1}
                    onClick={() => removeField(selectedField.id)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-40 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove Field
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
        </div>
      )}
    </div>
  );
}
