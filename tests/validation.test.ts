import test from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeCsvCell,
  isSafeUrl,
  isValidEmail,
  isValidPhone,
  sanitizeFieldKey,
  slugify,
  validateDynamicSubmission,
} from '../server/validation.ts';
import type {FormField} from '../src/types.ts';

test('slugify and sanitizeFieldKey produce URL/DB-safe identifiers', () => {
  assert.equal(slugify('  TechFest 2027 — Global Summit! '), 'techfest-2027-global-summit');
  assert.equal(sanitizeFieldKey('College / University', 1), 'college_university');
  assert.equal(sanitizeFieldKey('***', 4), 'field_4');
});

test('isValidEmail, isValidPhone, and isSafeUrl reject unsafe or malformed inputs', () => {
  assert.equal(isValidEmail('alice@example.com'), true);
  assert.equal(isValidEmail('not-an-email'), false);

  assert.equal(isValidPhone('+91 98765 43210'), true);
  assert.equal(isValidPhone('123'), false);

  assert.equal(isSafeUrl('https://eventstage.app/banner.png'), true);
  assert.equal(isSafeUrl('/uploads/abc.png'), true);
  assert.equal(isSafeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeUrl('/uploads/../etc/passwd'), false);
});

test('escapeCsvCell neutralizes spreadsheet formula injection', () => {
  assert.equal(escapeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(escapeCsvCell('+SUM(A1:A2)'), `"'${'+SUM(A1:A2)'}"`);
  assert.equal(escapeCsvCell(['VIP', 'Speaker']), '"VIP; Speaker"');
});

test('validateDynamicSubmission enforces required, type, option, and range/length rules', () => {
  const fields: FormField[] = [
    {
      id: '1',
      eventId: 'evt_1',
      label: 'Full Name',
      fieldKey: 'full_name',
      fieldType: 'short_text',
      placeholder: '',
      required: true,
      options: [],
      validation: {minLength: 3, maxLength: 50},
      sortOrder: 0,
    },
    {
      id: '2',
      eventId: 'evt_1',
      label: 'Email',
      fieldKey: 'email',
      fieldType: 'email',
      placeholder: '',
      required: true,
      options: [],
      validation: {},
      sortOrder: 1,
    },
    {
      id: '3',
      eventId: 'evt_1',
      label: 'Age',
      fieldKey: 'age',
      fieldType: 'number',
      placeholder: '',
      required: false,
      options: [],
      validation: {min: 16, max: 99},
      sortOrder: 2,
    },
    {
      id: '4',
      eventId: 'evt_1',
      label: 'Tracks',
      fieldKey: 'tracks',
      fieldType: 'checkbox',
      placeholder: '',
      required: true,
      options: ['AI', 'Cloud'],
      validation: {},
      sortOrder: 3,
    },
  ];

  const badResult = validateDynamicSubmission(fields, {
    full_name: 'Al',
    email: 'bad-email',
    age: '12',
    tracks: ['InvalidTrack'],
  });
  assert.equal(badResult.valid, false);
  assert.ok(badResult.errors.full_name);
  assert.ok(badResult.errors.email);
  assert.ok(badResult.errors.age);
  assert.ok(badResult.errors.tracks);

  const okResult = validateDynamicSubmission(fields, {
    full_name: 'Ananya Sharma',
    email: 'ananya@example.com',
    age: '21',
    tracks: ['AI'],
  });
  assert.equal(okResult.valid, true);
  assert.deepEqual(okResult.cleaned, {
    full_name: 'Ananya Sharma',
    email: 'ananya@example.com',
    age: '21',
    tracks: ['AI'],
  });
});
