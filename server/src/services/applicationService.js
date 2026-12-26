import Application, { APPLICATION_STATUSES } from '../models/Application.js';
import { httpError } from '../middleware/errors.js';

export const FINAL_STATUSES = ['Offer', 'Rejected'];
const ALLOWED_UPDATE_FIELDS = ['company', 'role', 'status', 'appliedDate', 'jobUrl', 'notes'];

// Validate create (partial = false) and update (partial = true) payloads safely against null, non-object, and non-string inputs.
export function validateApplicationFields(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return ['Request body must be a JSON object.'];
  }
  const errors = [];

  for (const [key, label] of [['company', 'Company'], ['role', 'Role']]) {
    if ((!partial || body[key] !== undefined) && (typeof body[key] !== 'string' || !body[key].trim())) {
      errors.push(`${label} is required.`);
    }
  }
  if (body.status !== undefined && !APPLICATION_STATUSES.includes(body.status)) errors.push('Choose a valid status.');
  if (body.jobUrl !== undefined && body.jobUrl !== '' && (typeof body.jobUrl !== 'string' || !/^https?:\/\//i.test(body.jobUrl.trim()))) {
    errors.push('Job URL must start with http:// or https://.');
  }
  if (body.notes !== undefined && typeof body.notes !== 'string') errors.push('Notes must be text.');
  if (body.appliedDate !== undefined && body.appliedDate !== '' && (typeof body.appliedDate !== 'string' || Number.isNaN(Date.parse(body.appliedDate)))) {
    errors.push('Enter a valid application date.');
  }

  return errors;
}

// Build a user-scoped Mongo query with optional status filter and regex-safe company/role search.
export function buildApplicationQuery(userId, { status, search } = {}) {
  const query = { user: userId };

  if (typeof status === 'string' && status && status !== 'All') {
    if (!APPLICATION_STATUSES.includes(status)) throw httpError(400, 'Invalid status filter.');
    query.status = status;
  }
  if (typeof search === 'string' && search.trim()) {
    const safe = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [{ company: { $regex: safe, $options: 'i' } }, { role: { $regex: safe, $options: 'i' } }];
  }

  return query;
}

export async function listApplications(userId, filters) {
  return Application.find(buildApplicationQuery(userId, filters)).sort({ createdAt: -1 });
}

export async function createApplication(userId, body) {
  const errors = validateApplicationFields(body);
  if (errors.length) throw httpError(400, errors.join(' '));

  return Application.create({
    user: userId,
    company: body.company.trim(),
    role: body.role.trim(),
    status: body.status || 'Applied',
    appliedDate: body.appliedDate || Date.now(),
    jobUrl: body.jobUrl?.trim() || '',
    notes: body.notes?.trim() || ''
  });
}

export async function getApplicationById(userId, id) {
  const application = await Application.findOne({ _id: id, user: userId });
  if (!application) throw httpError(404, 'Application not found.');
  return application;
}

export async function updateApplication(userId, id, body) {
  const errors = validateApplicationFields(body, true);
  if (errors.length) throw httpError(400, errors.join(' '));

  const application = await getApplicationById(userId, id);
  // Enforce terminal-status rule on the server, not only in the UI.
  if (FINAL_STATUSES.includes(application.status) && body.status && body.status !== application.status) {
    throw httpError(400, `${application.status} is a final status and cannot be changed.`);
  }

  for (const key of ALLOWED_UPDATE_FIELDS) {
    if (body[key] === undefined || (key === 'appliedDate' && body[key] === '')) continue;
    application[key] = typeof body[key] === 'string' ? body[key].trim() : body[key];
  }

  await application.save();
  return application;
}

export async function deleteApplication(userId, id) {
  const application = await Application.findOneAndDelete({ _id: id, user: userId });
  if (!application) throw httpError(404, 'Application not found.');
}
