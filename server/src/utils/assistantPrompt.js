export const ASSISTANT_TASKS = ['follow-up-email', 'thank-you-email', 'interview-prep', 'next-steps'];
export const ASSISTANT_TONES = ['Professional', 'Warm', 'Concise'];

const TASK_INSTRUCTIONS = {
  'follow-up-email':
    'Write a ready-to-send follow-up email checking on the status of the internship application. Include a clear "Subject:" line at the top.',
  'thank-you-email':
    'Write a thoughtful post-interview thank-you email referencing the role and any provided notes/context. Include a clear "Subject:" line at the top.',
  'interview-prep':
    'List 5 likely interview questions for this internship role with brief, practical talking points or answer outlines for each.',
  'next-steps':
    'Provide a practical, prioritized checklist of 4 to 6 next steps the candidate should take given the current application status.'
};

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
  const appliedDate = application.appliedDate
    ? new Date(application.appliedDate).toISOString().slice(0, 10)
    : 'Not specified';

  const lines = [
    'You are Trackly\'s helpful internship follow-up assistant.',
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
