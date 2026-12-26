import mongoose from 'mongoose';
import { httpError } from '../middleware/errors.js';
import { getApplicationById } from './applicationService.js';

export const ASSISTANT_TASKS = ['follow-up-email', 'thank-you-email', 'interview-prep', 'next-steps'];
export const ASSISTANT_TONES = ['Professional', 'Warm', 'Concise'];

const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const TASK_INSTRUCTIONS = {
  'follow-up-email': 'Write a ready-to-send follow-up email checking on the status of the internship application. Include a clear "Subject:" line at the top.',
  'thank-you-email': 'Write a thoughtful post-interview thank-you email referencing the role and any provided notes/context. Include a clear "Subject:" line at the top.',
  'interview-prep': 'List 5 likely interview questions for this internship role with brief, practical talking points or answer outlines for each.',
  'next-steps': 'Provide a practical, prioritized checklist of 4 to 6 next steps the candidate should take given the current application status.'
};

// Read Gemini credentials from the environment and sanitize the model name for the URL path.
export function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const rawModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const model = /^[a-zA-Z0-9._-]+$/.test(rawModel) ? rawModel : DEFAULT_GEMINI_MODEL;
  return { apiKey, model };
}

export function validateAssistantInput(body = {}) {
  const errors = [];
  const task = body.task || 'follow-up-email';
  const tone = body.tone || 'Professional';
  const extraContext = typeof body.extraContext === 'string' ? body.extraContext.trim() : '';

  if (!body.applicationId) errors.push('Application ID is required.');
  if (!ASSISTANT_TASKS.includes(task)) errors.push('Choose a valid assistant task.');
  if (!ASSISTANT_TONES.includes(tone)) errors.push('Choose a valid tone.');
  if (extraContext.length > 500) errors.push('Extra context must be 500 characters or fewer.');

  return { errors, task, tone, extraContext };
}

export function buildAssistantPrompt({ userName, application, task, tone, extraContext }) {
  const appliedDate = application.appliedDate ? new Date(application.appliedDate).toISOString().slice(0, 10) : 'Not specified';
  const lines = [
    "You are Trackly's helpful internship follow-up assistant.",
    TASK_INSTRUCTIONS[task],
    `Use a ${tone.toLowerCase()} tone.`,
    'Do not invent interviewer names, dates, or specific company claims not given below. Use bracketed placeholders like [Recruiter Name] only when needed.',
    'Keep the response practical, clear, and concise (plain text, no markdown code fences).',
    '',
    'Application details:',
    `- Candidate name: ${userName || 'Candidate'}`,
    `- Company: ${application.company}`,
    `- Role: ${application.role}`,
    `- Current status: ${application.status}`,
    `- Date applied: ${appliedDate}`,
    `- Notes: ${application.notes?.trim() || 'None provided'}`
  ];
  if (extraContext) lines.push(`- Additional context: ${extraContext}`);
  return lines.join('\n');
}

// Generate an AI follow-up draft for an owned application; fetchImpl is injectable for tests.
export async function generateFollowUp({ user, body, fetchImpl = fetch }) {
  const { apiKey, model } = getGeminiConfig();
  if (!apiKey) throw httpError(503, 'Gemini API key is not configured. Add GEMINI_API_KEY to server/.env and restart the server.');

  const { errors, task, tone, extraContext } = validateAssistantInput(body);
  if (errors.length) throw httpError(400, errors.join(' '));
  // Request-body IDs can be non-strings (objects/arrays), so explicitly require a valid ObjectId string.
  if (typeof body.applicationId !== 'string' || !mongoose.isValidObjectId(body.applicationId)) {
    throw httpError(400, 'Invalid record ID.');
  }

  const application = await getApplicationById(user._id, body.applicationId);
  const prompt = buildAssistantPrompt({ userName: user.name, application, task, tone, extraContext });
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.6, maxOutputTokens: 700 }
      }),
      signal: AbortSignal.timeout(20000)
    });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      throw httpError(504, 'Gemini request timed out. Please try again.');
    }
    throw error;
  }

  if (!response.ok) {
    if ([400, 401, 403].includes(response.status)) {
      throw httpError(502, 'Gemini rejected the request. Check GEMINI_API_KEY and GEMINI_MODEL in server/.env.');
    }
    if (response.status === 429) {
      throw httpError(429, 'Gemini rate limit reached. Please wait a moment and try again.');
    }
    const errBody = await response.json().catch(() => null);
    if (errBody?.error?.message) console.error('Gemini API error:', errBody.error.message);
    throw httpError(502, 'Gemini could not generate a response right now. Please try again.');
  }

  const data = await response.json();
  const text = (data?.candidates?.[0]?.content?.parts || []).map(part => part.text || '').join('').trim();
  if (!text) throw httpError(502, 'Gemini returned an empty response. Please try again.');

  return { suggestion: text, model, task, tone };
}
