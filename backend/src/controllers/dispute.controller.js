/**
 * Dispute controller
 * Path: backend/src/controllers/dispute.controller.js
 *
 * Thin controllers that call dispute.service methods and return JSON responses.
 * Controllers handle request parsing, permission checks (basic), and error forwarding.
 */

const disputeService = require('../services/dispute.service');
const Dispute = require('../models/Dispute');

const disputeController = {

  /**
   * POST /api/disputes
   * multipart/form-data expected if files attached (upload middleware handles files)
   */
  async create(req, res, next) {
    try {
      const customerId = req.user && req.user._id;
      if (!customerId) return res.status(401).json({ ok: false, error: 'Unauthenticated' });

      const { bookingId, reason, description } = req.body;
      if (!bookingId || !reason) return res.status(400).json({ ok: false, error: 'bookingId and reason required' });

      // files: req.files - already processed by upload middleware (if used)
      const files = req.files || [];
      const dispute = await disputeService.createDispute({
        bookingId,
        customerId,
        reason,
        description,
        evidenceFiles: files
      });

      // Example: notify technician/admin (pseudo)
      // notificationService.sendNotification({ to: dispute.technician, message: 'A dispute has been filed' });

      return res.status(201).json({ ok: true, data: dispute });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/disputes/:id
   */
  async getById(req, res, next) {
    try {
      const { id } = req.params;
      const dispute = await disputeService.getById(id);
      if (!dispute) return res.status(404).json({ ok: false, error: 'Dispute not found' });

      // Authorization: only involved parties or admin can view
      const user = req.user;
      const isAdmin = user && user.role === 'admin';
      const isInvolved = user && (String(user._id) === String(dispute.customer._id) || String(user._id) === String(dispute.technician._id));
      if (!isAdmin && !isInvolved) return res.status(403).json({ ok: false, error: 'Forbidden' });

      return res.json({ ok: true, data: dispute });
    } catch (err) {
      next(err);
    }
  },

  /**
   * GET /api/disputes
   * Query params: page, limit, status, search
   */
  async list(req, res, next) {
    try {
      // Basic RBAC: customers see only their disputes; admins see all; technicians see disputes involving them
      const user = req.user;
      const page = req.query.page || 1;
      const limit = req.query.limit || 25;
      const status = req.query.status || null;
      const search = req.query.search || null;

      const baseFilter = {};
      if (user && user.role === 'customer') baseFilter.customer = user._id;
      if (user && user.role === 'technician') baseFilter.technician = user._id;
      // admin sees everything

      // Merge with requested status
      const result = await disputeService.list({ page, limit, status, search });
      // If baseFilter present, perform manual filtering (service supports search/status but not role-based filter),
      // For efficiency, you might want to pass filter into service. Keeping logic simple here:
      let items = result.items;
      if (baseFilter.customer) items = items.filter(i => String(i.customer._id) === String(baseFilter.customer));
      if (baseFilter.technician) items = items.filter(i => String(i.technician._id) === String(baseFilter.technician));

      return res.json({ ok: true, data: items, total: result.total });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/disputes/:id/respond
   * Body: { message }
   */
  async respond(req, res, next) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ ok: false, error: 'Unauthenticated' });
      const { id } = req.params;
      const { message } = req.body;
      if (!message) return res.status(400).json({ ok: false, error: 'message required' });

      // Authorization: only technician or customer involved can respond (for now)
      const dispute = await disputeService.getById(id);
      if (!dispute) return res.status(404).json({ ok: false, error: 'Dispute not found' });

      const isInvolved = String(user._id) === String(dispute.customer._id) || String(user._id) === String(dispute.technician._id);
      if (!isInvolved && user.role !== 'admin') return res.status(403).json({ ok: false, error: 'Forbidden' });

      const updated = await disputeService.addResponse({ disputeId: id, responderId: user._id, message });

      // Optionally push notification to counterpart
      // const counterpart = (String(user._id) === String(dispute.customer._id)) ? dispute.technician : dispute.customer;
      // notificationService.notifyUser(counterpart._id, 'A new response was added to your dispute');

      return res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/disputes/:id/attach
   * multipart/form-data files: evidence[]
   */
  async attach(req, res, next) {
    try {
      const user = req.user;
      if (!user) return res.status(401).json({ ok: false, error: 'Unauthenticated' });

      const { id } = req.params;
      const files = req.files || [];
      if (!files.length) return res.status(400).json({ ok: false, error: 'No files uploaded' });

      const dispute = await disputeService.getById(id);
      if (!dispute) return res.status(404).json({ ok: false, error: 'Dispute not found' });

      // Only involved parties can attach evidence
      const isInvolved = String(user._id) === String(dispute.customer._id) || String(user._id) === String(dispute.technician._id);
      if (!isInvolved && user.role !== 'admin') return res.status(403).json({ ok: false, error: 'Forbidden' });

      const updated = await disputeService.attachEvidence({ disputeId: id, files });

      return res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/disputes/:id/escalate (admin)
   * Body: { note }
   */
  async escalate(req, res, next) {
    try {
      const user = req.user;
      if (!user || user.role !== 'admin') return res.status(403).json({ ok: false, error: 'Admin only' });

      const { id } = req.params;
      const { note } = req.body;
      if (!note) return res.status(400).json({ ok: false, error: 'note required' });

      const updated = await disputeService.escalateToAdmin({ disputeId: id, adminId: user._id, note });
      return res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  },

  /**
   * POST /api/disputes/:id/resolve (admin)
   * Body: { outcome, amount, notes }
   */
  async resolve(req, res, next) {
    try {
      const user = req.user;
      if (!user || user.role !== 'admin') return res.status(403).json({ ok: false, error: 'Admin only' });

      const { id } = req.params;
      const { outcome, amount = 0, notes = '' } = req.body;
      if (!outcome) return res.status(400).json({ ok: false, error: 'outcome required' });

      const resolved = await disputeService.resolveDispute({ disputeId: id, adminId: user._id, outcome, amount: Number(amount), notes });
      return res.json({ ok: true, data: resolved });
    } catch (err) {
      next(err);
    }
  },

  /**
   * DELETE /api/disputes/:id (admin soft-delete)
   */
  async softDelete(req, res, next) {
    try {
      const user = req.user;
      if (!user || user.role !== 'admin') return res.status(403).json({ ok: false, error: 'Admin only' });
      const { id } = req.params;
      const removed = await disputeService.softDelete({ disputeId: id, adminId: user._id });
      return res.json({ ok: true, data: removed });
    } catch (err) {
      next(err);
    }
  }
};

module.exports = disputeController;
