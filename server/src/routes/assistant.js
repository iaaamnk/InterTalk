import { Router } from 'express';
import mongoose from 'mongoose';
import Application from '../models/Application.js';
import { requireAuth } from '../middleware/auth.js';
import {
  ASSISTANT_TASKS,
  ASSISTANT_TONES,
  buildAssistantPrompt,
  validateAssistantInput
} from '../utils/assistantPrompt.js';

const router = Router();
router.use(requireAuth);

const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

function getGeminiConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || '';
  const rawModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const model = /^[a-zA-Z0-9._-]+$/.test(rawModel) ? rawModel : DEFAULT_GEMINI_MODEL;
  return { apiKey, model };
}

router.get('/status', (req, res) => {
  const { apiKey, model } = getGeminiConfig();
  res.json({
    configured: Boolean(apiKey),
    model,
    tasks: ASSISTANT_TASKS,
    tones: ASSISTANT_TONES
  });
});

router.post('/follow-up', async (req, res, next) => {
  try {
    const { apiKey, model } = getGeminiConfig();
    if (!apiKey) {
      return res.status(503).json({
        message: 'Gemini API key is not configured. Add GEMINI_API_KEY to server/.env and restart the server.'
      });
    }

    const { errors, task, tone, extraContext } = validateAssistantInput(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join(' ') });
    if (!mongoose.isValidObjectId(req.body.applicationId)) {
      return res.status(400).json({ message: 'Invalid record ID.' });
    }

    const application = await Application.findOne({ _id: req.body.applicationId, user: req.user._id });
    if (!application) return res.status(404).json({ message: 'Application not found.' });

    const prompt = buildAssistantPrompt({
      userName: req.user.name,
      application,
      task,
      tone,
      extraContext
    });

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.6,
          maxOutputTokens: 700
        }
      }),
      signal: AbortSignal.timeout(20000)
    });

    if (!response.ok) {
      const status = response.status === 429 ? 429 : 502;
      let detail = 'Gemini could not generate a response right now. Please try again.';
      try {
        const errBody = await response.json();
        if (response.status === 400 || response.status === 401 || response.status === 403) {
          detail = 'Gemini rejected the request. Check GEMINI_API_KEY and GEMINI_MODEL in server/.env.';
        } else if (response.status === 429) {
          detail = 'Gemini rate limit reached. Please wait a moment and try again.';
        } else if (errBody?.error?.message) {
          console.error('Gemini API error:', errBody.error.message);
        }
      } catch {}
      return res.status(status).json({ message: detail });
    }

    const data = await response.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts.map(part => part.text || '').join('').trim();

    if (!text) {
      return res.status(502).json({ message: 'Gemini returned an empty response. Please try again.' });
    }

    res.json({
      suggestion: text,
      model,
      task,
      tone
    });
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError') {
      return res.status(504).json({ message: 'Gemini request timed out. Please try again.' });
    }
    return next(error);
  }
});

export default router;
