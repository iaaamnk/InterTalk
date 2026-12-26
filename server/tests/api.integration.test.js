import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB } from '../src/config/db.js';
import User from '../src/models/User.js';
import Application from '../src/models/Application.js';
import { createApplication, updateApplication } from '../src/services/applicationService.js';

const TEST_URI = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/frigga_cloud_tracker_test';
const originalEnv = {
  NODE_ENV: process.env.NODE_ENV,
  JWT_SECRET: process.env.JWT_SECRET,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  GEMINI_MODEL: process.env.GEMINI_MODEL
};

let nextFetch = async () => new Response('{}', { status: 200 });
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'integration-test-secret-that-is-at-least-32-chars';
const app = createApp({ fetchImpl: (...args) => nextFetch(...args) });

const as = (method, path, token) => request(app)[method](path).set('Authorization', `Bearer ${token}`);

async function registerUser(email, name = 'Test User', password = 'password123') {
  const res = await request(app).post('/api/auth/register').send({ name, email, password });
  assert.equal(res.status, 201);
  return { token: res.body.token, user: res.body.user };
}

async function createRecord(token, body) {
  const res = await as('post', '/api/applications', token).send(body);
  assert.equal(res.status, 201);
  return res.body.application;
}

before(async () => {
  await connectDB(TEST_URI);
  await Promise.all([User.init(), Application.init()]);
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Application.deleteMany({})]);
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_MODEL;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('health endpoint responds ok and unknown routes return 404', async () => {
  const health = await request(app).get('/api/health');
  assert.equal(health.status, 200);
  assert.deepEqual(health.body, { status: 'ok', service: 'frigga-cloud-api' });
  assert.equal((await request(app).get('/api/does-not-exist')).status, 404);
});

test('auth registers, validates, rejects duplicates, logs in, and checks /me', async () => {
  const bad = await request(app).post('/api/auth/register').send({ name: 123, email: 'bad', password: 'short' });
  assert.equal(bad.status, 400);

  const created = await request(app).post('/api/auth/register').send({ name: 'Ava Patel', email: 'AVA@Example.com', password: 'password123' });
  assert.equal(created.status, 201);
  assert.equal(created.body.user.email, 'ava@example.com');
  assert.equal('password' in created.body.user, false);
  assert.ok(created.body.token);

  const dup = await request(app).post('/api/auth/register').send({ name: 'Ava Duplicate', email: 'ava@example.com', password: 'password123' });
  assert.equal(dup.status, 409);
  assert.equal(dup.body.message, 'An account with this email already exists.');

  assert.equal((await request(app).post('/api/auth/login').send({ email: 'ava@example.com', password: 'wrongpassword' })).status, 401);
  const login = await request(app).post('/api/auth/login').send({ email: 'ava@example.com', password: 'password123' });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);

  assert.equal((await request(app).get('/api/auth/me')).status, 401);
  assert.equal((await as('get', '/api/auth/me', 'not-a-jwt')).status, 401);
  const me = await as('get', '/api/auth/me', login.body.token);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'ava@example.com');
});

test('applications CRUD, validation, filtering, search, malformed IDs, and status rule', async () => {
  assert.equal((await request(app).get('/api/applications')).status, 401);
  const { token, user } = await registerUser('owner@example.com');
  const other = await registerUser('other@example.com');

  const invalid = await as('post', '/api/applications', token).send({ company: '', role: 'SWE Intern', jobUrl: 'ftp://bad.test', status: 'Pending' });
  assert.equal(invalid.status, 400);

  // Reject null/non-object payloads cleanly with 400 on both create and update operations.
  for (const badBody of [null, []]) {
    await assert.rejects(() => createApplication(user.id, badBody), { status: 400, message: 'Request body must be a JSON object.' });
  }
  assert.equal((await as('post', '/api/applications', token).send([])).status, 400);
  assert.equal((await as('post', '/api/applications', token).set('Content-Type', 'application/json').send('null')).status, 400);

  // Attempt to spoof ownership via req.body.user; server must ignore it.
  const first = await createRecord(token, { user: other.user.id, company: 'Northstar C++ Labs', role: 'Backend Intern', status: 'Applied', notes: 'Applied online' });
  assert.equal(first.user, user.id);
  const second = await createRecord(token, { company: 'Cloud Nine', role: 'Platform Intern', status: 'Offer', appliedDate: '2026-12-01' });

  // Search escapes regex metacharacters and safely ignores array query params.
  const regexSearch = await as('get', '/api/applications?search=C%2B%2B', token);
  assert.equal(regexSearch.status, 200);
  assert.equal(regexSearch.body.applications.length, 1);
  assert.equal(regexSearch.body.applications[0].company, 'Northstar C++ Labs');
  assert.equal((await as('get', '/api/applications?search[]=a&search[]=b', token)).status, 200);

  const statusFilter = await as('get', '/api/applications?status=Offer', token);
  assert.equal(statusFilter.status, 200);
  assert.equal(statusFilter.body.applications[0].company, 'Cloud Nine');
  assert.equal((await as('get', '/api/applications?status=Pending', token)).status, 400);

  // Change #3: malformed URL ID returns 400 "Invalid record ID." via CastError handler.
  for (const method of ['get', 'patch', 'delete']) {
    const res = await as(method, '/api/applications/abc', token);
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Invalid record ID.');
  }

  // Final status rule: Offer cannot change status, but other fields stay editable.
  const blocked = await as('patch', `/api/applications/${second._id}`, token).send({ status: 'Interview' });
  assert.equal(blocked.status, 400);
  assert.equal(blocked.body.message, 'Offer is a final status and cannot be changed.');

  const editOffer = await as('patch', `/api/applications/${second._id}`, token).send({ notes: 'Signed offer letter', user: other.user.id });
  assert.equal(editOffer.status, 200);
  assert.equal(editOffer.body.application.notes, 'Signed offer letter');
  assert.equal(editOffer.body.application.user, user.id);

  for (const badBody of [null, []]) {
    await assert.rejects(() => updateApplication(user.id, second._id, badBody), { status: 400, message: 'Request body must be a JSON object.' });
  }
  assert.equal((await as('patch', `/api/applications/${second._id}`, token).send([])).status, 400);
  assert.equal((await as('patch', `/api/applications/${second._id}`, token).set('Content-Type', 'application/json').send('null')).status, 400);

  assert.equal((await as('delete', `/api/applications/${first._id}`, token)).status, 200);
  assert.equal((await as('get', `/api/applications/${first._id}`, token)).status, 404);
});

test('cross-account isolation prevents reading, editing, deleting, or assisting another user record', async () => {
  const userA = await registerUser('a@example.com', 'User A');
  const userB = await registerUser('b@example.com', 'User B');
  const { _id: appId } = await createRecord(userA.token, { company: 'Private Corp', role: 'Security Intern', status: 'Interview' });

  const listB = await as('get', '/api/applications', userB.token);
  assert.equal(listB.status, 200);
  assert.equal(listB.body.applications.length, 0);

  for (const method of ['get', 'patch', 'delete']) {
    assert.equal((await as(method, `/api/applications/${appId}`, userB.token).send({ notes: 'Tampered' })).status, 404);
  }

  process.env.GEMINI_API_KEY = 'fake-test-key';
  const assistB = await as('post', '/api/assistant/follow-up', userB.token).send({ applicationId: appId, task: 'follow-up-email', tone: 'Professional' });
  assert.equal(assistB.status, 404);
});

test('assistant status and follow-up handle missing key, bad input, success, and Gemini errors', async () => {
  assert.equal((await request(app).get('/api/assistant/status')).status, 401);
  const { token } = await registerUser('assist@example.com', 'Sam Lee');
  const { _id: appId } = await createRecord(token, { company: 'Northstar Labs', role: 'Cloud Intern', status: 'Interview', notes: 'Panel next week' });

  assert.equal((await as('get', '/api/assistant/status', token)).body.configured, false);
  assert.equal((await as('post', '/api/assistant/follow-up', token).send({ applicationId: appId })).status, 503);

  process.env.GEMINI_API_KEY = 'fake-test-key';
  process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';
  assert.equal((await as('get', '/api/assistant/status', token)).body.configured, true);

  // Change #4: object applicationId in request body must be rejected with 400.
  const objId = await as('post', '/api/assistant/follow-up', token).send({ applicationId: { $ne: null }, task: 'follow-up-email' });
  assert.equal(objId.status, 400);
  assert.equal(objId.body.message, 'Invalid record ID.');

  // Success path: confirm API key header and grounded prompt.
  let seen = {};
  nextFetch = async (url, init) => {
    seen = { url, key: init.headers['x-goog-api-key'], text: JSON.parse(init.body).contents[0].parts[0].text };
    return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Subject: Thank you\n\nThanks for meeting!' }] } }] }), { status: 200 });
  };
  const ok = await as('post', '/api/assistant/follow-up', token).send({ applicationId: appId, task: 'thank-you-email', tone: 'Warm', extraContext: 'Discussed Docker' });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.suggestion, 'Subject: Thank you\n\nThanks for meeting!');
  assert.equal(ok.body.model, 'gemini-3.5-flash-lite');
  assert.match(seen.url, /gemini-3\.5-flash-lite:generateContent$/);
  assert.equal(seen.key, 'fake-test-key');
  assert.match(seen.text, /Northstar Labs/);
  assert.match(seen.text, /Discussed Docker/);

  // Verify upstream error mappings including non-JSON 401 (Change #5).
  const cases = [
    [() => new Response('Unauthorized', { status: 401 }), 502, 'Gemini rejected the request. Check GEMINI_API_KEY and GEMINI_MODEL in server/.env.'],
    [() => new Response('Too Many Requests', { status: 429 }), 429, 'Gemini rate limit reached. Please wait a moment and try again.'],
    [() => new Response(JSON.stringify({ candidates: [] }), { status: 200 }), 502, 'Gemini returned an empty response. Please try again.'],
    [() => Promise.reject(Object.assign(new Error('Timed out'), { name: 'TimeoutError' })), 504, 'Gemini request timed out. Please try again.']
  ];
  for (const [respond, status, message] of cases) {
    nextFetch = async () => respond();
    const res = await as('post', '/api/assistant/follow-up', token).send({ applicationId: appId, task: 'follow-up-email' });
    assert.equal(res.status, status);
    assert.equal(res.body.message, message);
  }
});
