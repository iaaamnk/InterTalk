import test from 'node:test';
import assert from 'node:assert/strict';
import { APPLICATION_STATUSES } from '../src/models/Application.js';
import { FINAL_STATUSES, validateApplicationFields } from '../src/services/applicationService.js';

test('only the four assessment statuses are accepted', () => {
  assert.deepEqual(APPLICATION_STATUSES, ['Applied', 'Interview', 'Offer', 'Rejected']);
  assert.equal(APPLICATION_STATUSES.includes('Pending'), false);
});

test('Offer and Rejected are final statuses', () => {
  assert.deepEqual(FINAL_STATUSES, ['Offer', 'Rejected']);
  assert.equal(FINAL_STATUSES.includes('Applied'), false);
  assert.equal(FINAL_STATUSES.includes('Interview'), false);
});

test('validateApplicationFields rejects missing, non-string, and malformed inputs', () => {
  assert.deepEqual(
    validateApplicationFields({ company: 'Northstar Labs', role: 'SWE Intern', status: 'Applied' }),
    []
  );
  const errors = validateApplicationFields({
    company: 123,
    role: '   ',
    status: 'Pending',
    jobUrl: 'ftp://example.com',
    notes: { bad: true },
    appliedDate: 'not-a-date'
  });
  assert.equal(errors.length, 6);
  // Partial update omits unchanged required fields.
  assert.deepEqual(validateApplicationFields({ notes: 'Followed up' }, true), []);
  // Null, arrays, and primitives must fail cleanly instead of throwing.
  for (const badBody of [null, undefined, [], 'text', 123]) {
    assert.deepEqual(validateApplicationFields(badBody), ['Request body must be a JSON object.']);
    assert.deepEqual(validateApplicationFields(badBody, true), ['Request body must be a JSON object.']);
  }
});
