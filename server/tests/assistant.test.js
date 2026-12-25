import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSISTANT_TASKS,
  ASSISTANT_TONES,
  buildAssistantPrompt,
  validateAssistantInput
} from '../src/services/assistantService.js';

test('assistant validates task, tone, applicationId, and context length', () => {
  const valid = validateAssistantInput({
    applicationId: '507f1f77bcf86cd799439011',
    task: 'follow-up-email',
    tone: 'Warm',
    extraContext: 'Met the recruiter at a campus fair.'
  });
  assert.deepEqual(valid.errors, []);
  assert.equal(valid.task, 'follow-up-email');
  assert.equal(valid.tone, 'Warm');

  const invalid = validateAssistantInput({
    task: 'invalid-task',
    tone: 'Sarcastic',
    extraContext: 'x'.repeat(501)
  });
  assert.equal(invalid.errors.length, 4);
});

test('assistant exposes documented tasks and tones', () => {
  assert.deepEqual(ASSISTANT_TASKS, ['follow-up-email', 'thank-you-email', 'interview-prep', 'next-steps']);
  assert.deepEqual(ASSISTANT_TONES, ['Professional', 'Warm', 'Concise']);
});

test('buildAssistantPrompt grounds output in application fields', () => {
  const prompt = buildAssistantPrompt({
    userName: 'Ava Patel',
    application: {
      company: 'Northstar Labs',
      role: 'Backend Intern',
      status: 'Interview',
      appliedDate: '2026-12-10T00:00:00.000Z',
      notes: 'Technical screen scheduled'
    },
    task: 'thank-you-email',
    tone: 'Concise',
    extraContext: 'Discussed Node.js APIs'
  });

  assert.match(prompt, /Ava Patel/);
  assert.match(prompt, /Northstar Labs/);
  assert.match(prompt, /Backend Intern/);
  assert.match(prompt, /Interview/);
  assert.match(prompt, /2026-12-10/);
  assert.match(prompt, /Technical screen scheduled/);
  assert.match(prompt, /Discussed Node\.js APIs/);
  assert.match(prompt, /concise tone/i);
});
