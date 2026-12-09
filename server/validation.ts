import type {FormField} from '../src/types.ts';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d][\d\s\-()]{6,19}$/;

export function isValidEmail(email: string): boolean {
  return typeof email === 'string' && EMAIL_REGEX.test(email.trim());
}

export function isValidPhone(phone: string): boolean {
  return typeof phone === 'string' && PHONE_REGEX.test(phone.trim());
}

export function isSafeUrl(url: string | undefined | null): boolean {
  if (!url || !url.trim()) return true;
  const trimmed = url.trim();
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/assets/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

export function sanitizeFieldKey(label: string, fallbackIndex: number): string {
  const base = label
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  return base || `field_${fallbackIndex}`;
}

export function validateDynamicSubmission(
  fields: FormField[],
  responses: Record<string, unknown>
): {valid: boolean; errors: Record<string, string>; cleaned: Record<string, string | string[]>} {
  const errors: Record<string, string> = {};
  const cleaned: Record<string, string | string[]> = {};

  for (const field of fields) {
    const raw = responses[field.fieldKey];

    if (field.fieldType === 'checkbox') {
      const list = Array.isArray(raw)
        ? raw.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
        : [];
      if (field.required && list.length === 0) {
        errors[field.fieldKey] = `${field.label} requires at least one selection.`;
      } else if (field.options.length > 0) {
        const invalid = list.some((item) => !field.options.includes(item));
        if (invalid) {
          errors[field.fieldKey] = `Invalid option selected for ${field.label}.`;
        }
      }
      cleaned[field.fieldKey] = list;
      continue;
    }

    const strVal = typeof raw === 'string' ? raw.trim() : typeof raw === 'number' ? String(raw) : '';

    if (field.required && !strVal) {
      errors[field.fieldKey] = `${field.label} is required.`;
      continue;
    }

    if (!strVal) {
      cleaned[field.fieldKey] = '';
      continue;
    }

    if (field.fieldType === 'email' && !isValidEmail(strVal)) {
      errors[field.fieldKey] = `Enter a valid email address for ${field.label}.`;
    } else if (field.fieldType === 'phone' && !isValidPhone(strVal)) {
      errors[field.fieldKey] = `Enter a valid phone number for ${field.label}.`;
    } else if (field.fieldType === 'number') {
      const num = Number(strVal);
      if (Number.isNaN(num)) {
        errors[field.fieldKey] = `${field.label} must be a valid number.`;
      } else {
        if (typeof field.validation.min === 'number' && num < field.validation.min) {
          errors[field.fieldKey] = `${field.label} must be at least ${field.validation.min}.`;
        }
        if (typeof field.validation.max === 'number' && num > field.validation.max) {
          errors[field.fieldKey] = `${field.label} must be at most ${field.validation.max}.`;
        }
      }
    } else if ((field.fieldType === 'dropdown' || field.fieldType === 'radio') && field.options.length > 0) {
      if (!field.options.includes(strVal)) {
        errors[field.fieldKey] = `Select a valid option for ${field.label}.`;
      }
    } else if (field.fieldType === 'file') {
      if (!isSafeUrl(strVal) || !strVal.startsWith('/uploads/')) {
        errors[field.fieldKey] = `Upload a valid file for ${field.label}.`;
      }
    } else {
      if (typeof field.validation.minLength === 'number' && strVal.length < field.validation.minLength) {
        errors[field.fieldKey] = `${field.label} must be at least ${field.validation.minLength} characters.`;
      }
      if (typeof field.validation.maxLength === 'number' && strVal.length > field.validation.maxLength) {
        errors[field.fieldKey] = `${field.label} must be at most ${field.validation.maxLength} characters.`;
      }
    }

    cleaned[field.fieldKey] = strVal;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    cleaned,
  };
}

export function escapeCsvCell(value: unknown): string {
  const str = Array.isArray(value) ? value.join('; ') : value == null ? '' : String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}
