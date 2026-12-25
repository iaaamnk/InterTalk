import { Router } from 'express';
import mongoose from 'mongoose';
import Application, { APPLICATION_STATUSES } from '../models/Application.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

function validateFields(body, partial = false) {
  const errors = [];
  if (!partial || body.company !== undefined) if (!body.company?.trim()) errors.push('Company is required.');
  if (!partial || body.role !== undefined) if (!body.role?.trim()) errors.push('Role is required.');
  if (body.status !== undefined && !APPLICATION_STATUSES.includes(body.status)) errors.push('Choose a valid status.');
  if (body.jobUrl && !/^https?:\/\//i.test(body.jobUrl)) errors.push('Job URL must start with http:// or https://.');
  if (body.appliedDate && Number.isNaN(Date.parse(body.appliedDate))) errors.push('Enter a valid application date.');
  return errors;
}

const isValidId = id => mongoose.isValidObjectId(id);
const findOwned = (req, id) => Application.findOne({ _id: id, user: req.user._id });

router.get('/', async (req, res, next) => {
  try {
    const { status, search } = req.query;
    const query = { user: req.user._id };
    if (status && status !== 'All') {
      if (!APPLICATION_STATUSES.includes(status)) return res.status(400).json({ message: 'Invalid status filter.' });
      query.status = status;
    }
    if (search?.trim()) {
      const safe = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.$or = [{ company: { $regex: safe, $options: 'i' } }, { role: { $regex: safe, $options: 'i' } }];
    }
    const applications = await Application.find(query).sort({ createdAt: -1 });
    res.json({ applications });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const errors = validateFields(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join(' ') });
    const application = await Application.create({
      user: req.user._id,
      company: req.body.company.trim(), role: req.body.role.trim(),
      status: req.body.status || 'Applied', appliedDate: req.body.appliedDate || Date.now(),
      jobUrl: req.body.jobUrl?.trim() || '', notes: req.body.notes?.trim() || ''
    });
    res.status(201).json({ application });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid record ID.' });
    const application = await findOwned(req, req.params.id);
    if (!application) return res.status(404).json({ message: 'Application not found.' });
    res.json({ application });
  } catch (error) { next(error); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid record ID.' });
    const errors = validateFields(req.body, true);
    if (errors.length) return res.status(400).json({ message: errors.join(' ') });
    const application = await findOwned(req, req.params.id);
    if (!application) return res.status(404).json({ message: 'Application not found.' });
    if (['Offer', 'Rejected'].includes(application.status) && req.body.status && req.body.status !== application.status) {
      return res.status(400).json({ message: `${application.status} is a final status and cannot be changed.` });
    }
    const allowed = ['company', 'role', 'status', 'appliedDate', 'jobUrl', 'notes'];
    for (const key of allowed) if (req.body[key] !== undefined) application[key] = typeof req.body[key] === 'string' ? req.body[key].trim() : req.body[key];
    await application.save();
    res.json({ application });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!isValidId(req.params.id)) return res.status(400).json({ message: 'Invalid record ID.' });
    const application = await Application.findOneAndDelete({ _id: req.params.id, user: req.user._id });
    if (!application) return res.status(404).json({ message: 'Application not found.' });
    res.json({ message: 'Application deleted successfully.' });
  } catch (error) { next(error); }
});

export default router;
