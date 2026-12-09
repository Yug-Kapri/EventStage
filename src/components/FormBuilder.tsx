import {useState} from 'react';
import {ArrowDown, ArrowUp, Plus, Trash2} from 'lucide-react';
import {apiFetch} from '../lib/api';
import type {FormField, FormFieldType} from '../types';

interface FormBuilderProps {
  eventId: string;
  initialFields: FormField[];
  onSaved: (fields: FormField[]) => void;
}

const FIELD_TYPES: {value: FormFieldType; label: string}[] = [
  {value: 'short_text', label: 'Short Text'},
  {value: 'long_text', label: 'Long Text'},
  {value: 'email', label: 'Email'},
  {value: 'phone', label: 'Phone'},
  {value: 'number', label: 'Number'},
  {value: 'dropdown', label: 'Dropdown'},
  {value: 'radio', label: 'Radio Choice'},
  {value: 'checkbox', label: 'Checkboxes'},
  {value: 'date', label: 'Date'},
  {value: 'file', label: 'File Upload (Bonus)'},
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
  {label: 'Resume / ID Upload', type: 'file'},
];

export function FormBuilder({eventId, initialFields, onSaved}: FormBuilderProps) {
  const [fields, setFields] = useState<FormField[]>(initialFields);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  function addField(preset?: (typeof QUICK_PRESETS)[number]) {
    const label = preset?.label || 'Custom Field';
    const key = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
    const newField: FormField = {
      id: `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      eventId,
      label,
      fieldKey: `${key}_${fields.length + 1}`,
      fieldType: preset?.type || 'short_text',
      placeholder: preset?.placeholder || '',
      required: Boolean(preset?.required),
      options: preset?.options || (preset?.type === 'dropdown' ? ['Option 1', 'Option 2'] : []),
      validation: {},
      sortOrder: fields.length,
    };
    setFields((prev) => [...prev, newField]);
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
      onSaved(res.formFields);
      setNotice('Registration form saved and synced with public page.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save form fields.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-4 py-4 sm:px-5">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900">
            Dynamic Registration Form Builder
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Configure participant fields, types, options, and validation rules. Changes automatically appear on the public event page.
          </p>
        </div>

        <div className="flex w-full sm:w-auto flex-col sm:flex-row sm:items-center gap-3">
          {notice && <span className="text-xs font-medium text-emerald-700">{notice}</span>}
          {error && <span className="text-xs font-medium text-red-600">{error}</span>}
          <button
            type="button"
            onClick={saveFields}
            disabled={saving}
            className="w-full sm:w-auto rounded-md bg-[#1E40AF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E3A8A] disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Form Fields'}
          </button>
        </div>
      </div>

      {/* Quick Add Presets */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs font-semibold text-slate-700">Quick-Add Standard Participant Fields</p>
          <button
            type="button"
            onClick={() => addField()}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> Add Blank Custom Field
          </button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => addField(preset)}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#1E40AF] hover:text-[#1E40AF] transition-colors cursor-pointer"
            >
              + {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Fields Editor List */}
      <div className="space-y-3">
        {fields.map((field, idx) => {
          const hasOptions = ['dropdown', 'radio', 'checkbox'].includes(field.fieldType);
          const isNumeric = field.fieldType === 'number';
          const isText = ['short_text', 'long_text'].includes(field.fieldType);

          return (
            <div key={field.id} className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
                <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-4">
                    <label className="block text-[11px] font-medium text-slate-500">Field Label *</label>
                    <input
                      type="text"
                      value={field.label}
                      onChange={(e) => updateField(field.id, {label: e.target.value})}
                      className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm font-medium"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-500">Field Type</label>
                    <select
                      value={field.fieldType}
                      onChange={(e) => {
                        const nextType = e.target.value as FormFieldType;
                        updateField(field.id, {
                          fieldType: nextType,
                          options:
                            ['dropdown', 'radio', 'checkbox'].includes(nextType) && field.options.length === 0
                              ? ['Option 1', 'Option 2']
                              : field.options,
                        });
                      }}
                      className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    >
                      {FIELD_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-medium text-slate-500">Placeholder</label>
                    <input
                      type="text"
                      value={field.placeholder}
                      onChange={(e) => updateField(field.id, {placeholder: e.target.value})}
                      placeholder="Optional hint text"
                      className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>

                  <div className="flex items-end pb-1.5 sm:col-span-2">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(e) => updateField(field.id, {required: e.target.checked})}
                      />
                      Mandatory
                    </label>
                  </div>
                </div>

                <div className="flex w-full sm:w-auto items-center justify-end gap-1 pt-1 sm:pt-5">
                  <button
                    type="button"
                    onClick={() => moveField(idx, -1)}
                    disabled={idx === 0}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveField(idx, 1)}
                    disabled={idx === fields.length - 1}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setFields((prev) => prev.filter((f) => f.id !== field.id))}
                    disabled={fields.length <= 1}
                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                    title="Remove field"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {hasOptions && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <label className="block text-[11px] font-medium text-slate-500">
                    Options (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={field.options.join(', ')}
                    onChange={(e) =>
                      updateField(field.id, {
                        options: e.target.value.split(',').map((s) => s.trim()),
                      })
                    }
                    placeholder="Option A, Option B, Option C"
                    className="mt-1 w-full rounded border border-slate-300 px-3 py-1.5 text-xs"
                  />
                </div>
              )}

              {(isText || isNumeric) && (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:gap-4 border-t border-slate-100 pt-3">
                  {isText && (
                    <>
                      <div>
                        <label className="block text-[11px] text-slate-500">Min Length (Bonus)</label>
                        <input
                          type="number"
                          min={0}
                          value={field.validation.minLength ?? ''}
                          onChange={(e) =>
                            updateField(field.id, {
                              validation: {
                                ...field.validation,
                                minLength: e.target.value ? Number(e.target.value) : undefined,
                              },
                            })
                          }
                          className="mt-1 w-full sm:w-28 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500">Max Length (Bonus)</label>
                        <input
                          type="number"
                          min={1}
                          value={field.validation.maxLength ?? ''}
                          onChange={(e) =>
                            updateField(field.id, {
                              validation: {
                                ...field.validation,
                                maxLength: e.target.value ? Number(e.target.value) : undefined,
                              },
                            })
                          }
                          className="mt-1 w-full sm:w-28 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                        />
                      </div>
                    </>
                  )}
                  {isNumeric && (
                    <>
                      <div>
                        <label className="block text-[11px] text-slate-500">Min Value (Bonus)</label>
                        <input
                          type="number"
                          value={field.validation.min ?? ''}
                          onChange={(e) =>
                            updateField(field.id, {
                              validation: {
                                ...field.validation,
                                min: e.target.value !== '' ? Number(e.target.value) : undefined,
                              },
                            })
                          }
                          className="mt-1 w-full sm:w-28 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500">Max Value (Bonus)</label>
                        <input
                          type="number"
                          value={field.validation.max ?? ''}
                          onChange={(e) =>
                            updateField(field.id, {
                              validation: {
                                ...field.validation,
                                max: e.target.value !== '' ? Number(e.target.value) : undefined,
                              },
                            })
                          }
                          className="mt-1 w-full sm:w-28 rounded border border-slate-300 px-2 py-1 font-mono text-xs"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
