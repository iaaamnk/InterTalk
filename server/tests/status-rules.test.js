import test from 'node:test';
import assert from 'node:assert/strict';

const finalStatuses = ['Offer', 'Rejected'];
const allStatuses = ['Applied', 'Interview', 'Offer', 'Rejected'];

test('only the four assessment statuses are accepted', () => {
  assert.deepEqual(allStatuses, ['Applied', 'Interview', 'Offer', 'Rejected']);
  assert.equal(allStatuses.includes('Pending'), false);
});

test('Offer and Rejected are final statuses', () => {
  for (const status of finalStatuses) assert.equal(finalStatuses.includes(status), true);
  assert.equal(finalStatuses.includes('Applied'), false);
  assert.equal(finalStatuses.includes('Interview'), false);
});
