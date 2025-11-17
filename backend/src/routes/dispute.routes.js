/**
 * Dispute routes
 * Path: backend/src/routes/dispute.routes.js
 *
 * Mount these routes in your main server file:
 * const disputeRoutes = require('./routes/dispute.routes');
 * app.use('/api', disputeRoutes);
 *
 * The file relies on an `upload` middleware (multer) for handling file uploads.
 */

const express = require('express');
const router = express.Router();
const disputeController = require('../controllers/dispute.controller');
const upload = require('../middleware/upload.middleware');

// Example auth middlewares - adapt to your project's auth
function ensureAuthenticated(req, res, next) {
  if (req.user) return next();
  return res.status(401).json({ ok: false, error: 'Unauthorized' });
}
function ensureAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') return next();
  return res.status(403).json({ ok: false, error: 'Admin only' });
}

// Create dispute (customer)
router.post('/disputes', ensureAuthenticated, upload.array('evidence', 6), disputeController.create);

// List disputes (admin sees all; others see their own)
router.get('/disputes', ensureAuthenticated, disputeController.list);

// Get dispute by id
router.get('/disputes/:id', ensureAuthenticated, disputeController.getById);

// Respond to dispute (customer or technician or admin)
router.post('/disputes/:id/respond', ensureAuthenticated, express.json(), disputeController.respond);

// Attach more evidence
router.post('/disputes/:id/attach', ensureAuthenticated, upload.array('evidence', 6), disputeController.attach);

// Escalate to admin
router.post('/disputes/:id/escalate', ensureAuthenticated, ensureAdmin, express.json(), disputeController.escalate);

// Resolve dispute (admin)
router.post('/disputes/:id/resolve', ensureAuthenticated, ensureAdmin, express.json(), disputeController.resolve);

// Soft delete
router.delete('/disputes/:id', ensureAuthenticated, ensureAdmin, disputeController.softDelete);

module.exports = router;
