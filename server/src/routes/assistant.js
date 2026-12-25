import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';
import { ASSISTANT_TASKS, ASSISTANT_TONES, generateFollowUp, getGeminiConfig } from '../services/assistantService.js';

// Factory lets integration tests inject a mock fetch without changing production routing.
export function createAssistantRouter({ fetchImpl = fetch } = {}) {
  const router = Router();
  router.use(requireAuth);

  // Report whether the assistant is configured without exposing the API key.
  router.get('/status', (req, res) => {
    const { apiKey, model } = getGeminiConfig();
    res.json({ configured: Boolean(apiKey), model, tasks: ASSISTANT_TASKS, tones: ASSISTANT_TONES });
  });

  router.post('/follow-up', asyncHandler(async (req, res) => {
    res.json(await generateFollowUp({ user: req.user, body: req.body, fetchImpl }));
  }));

  return router;
}

export default createAssistantRouter();
