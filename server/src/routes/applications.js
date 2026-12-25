import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/errors.js';
import {
  createApplication,
  deleteApplication,
  getApplicationById,
  listApplications,
  updateApplication
} from '../services/applicationService.js';

const router = Router();
// Every application endpoint requires a valid JWT session.
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => {
  res.json({ applications: await listApplications(req.user._id, req.query) });
}));

router.post('/', asyncHandler(async (req, res) => {
  res.status(201).json({ application: await createApplication(req.user._id, req.body) });
}));

// Malformed URL IDs raise Mongoose CastError and return 400 "Invalid record ID." via errorHandler.
router.get('/:id', asyncHandler(async (req, res) => {
  res.json({ application: await getApplicationById(req.user._id, req.params.id) });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  res.json({ application: await updateApplication(req.user._id, req.params.id, req.body) });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  await deleteApplication(req.user._id, req.params.id);
  res.json({ message: 'Application deleted successfully.' });
}));

export default router;
