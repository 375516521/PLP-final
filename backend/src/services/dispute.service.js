/**
 * Dispute service
 * Path: backend/src/services/dispute.service.js
 *
 * Encapsulates business logic for dispute creation, updates, listing, escalation,
 * resolution and refund orchestration. Keep heavy logic here so controllers remain thin.
 *
 * Requires: Dispute model, Booking model, User model, and an external transaction/refund service.
 * Replace paths to Booking/User/transaction services with appropriate project imports.
 */

const path = require('path');
const fs = require('fs');
const Dispute = require('../models/Dispute');
const mongoose = require('mongoose');

// Example placeholders — change paths to match your project.
const Booking = require('../models/Booking') || null;
const User = require('../models/User') || null;

// import or require your real transaction/mpesa service here
// const mpesaService = require('../services/mpesa.service');
// const transactionService = require('../services/transaction.service');

const DEFAULT_LIMIT = 25;

const disputeService = {

  /**
   * createDispute
   * - Validates booking ownership
   * - Stores evidence metadata (files already uploaded by middleware)
   * - Returns saved dispute
   */
  async createDispute({ bookingId, customerId, reason, description = '', evidenceFiles = [] }) {
    if (!mongoose.Types.ObjectId.isValid(bookingId)) throw new Error('Invalid bookingId');
    if (!mongoose.Types.ObjectId.isValid(customerId)) throw new Error('Invalid customerId');
    if (!reason) throw new Error('Reason is required');

    // Try to validate booking existence and involved parties
    let booking = null;
    try {
      booking = Booking ? await Booking.findById(bookingId).lean().exec() : null;
    } catch (err) {
      // If Booking model doesn't exist in this repo, we'll allow creation but WARN in logs
      console.warn('Booking lookup failed (Booking model missing or DB error):', err.message);
    }

    // If booking exists, validate ownership
    if (booking && booking.customer && String(booking.customer) !== String(customerId)) {
      throw new Error('Booking does not belong to the requesting customer');
    }

    // Determine technician: prefer booking.technician if present, otherwise require customer to pass technicianId
    const technicianId = (booking && booking.technician) ? booking.technician : null;
    if (!technicianId) {
      // If no technician found, we require caller to include technicianId in description or metadata (not ideal)
      throw new Error('Cannot determine technician for this booking. Ensure booking has technician assigned.');
    }

    // Build evidence meta array
    const evidence = (evidenceFiles || []).map(f => ({
      filename: f.filename,
      url: f.path ? f.path : (f.url || `/uploads_disputes/${f.filename}`),
      mimeType: f.mimetype,
      size: f.size,
      uploadedAt: new Date()
    }));

    const disputeDoc = new Dispute({
      booking: bookingId,
      customer: customerId,
      technician: technicianId,
      reason,
      description,
      evidence,
      status: 'OPEN'
    });

    await disputeDoc.save();

    // Optionally: integrate with notification system to notify technician and admins
    // notificationService.notifyUser(technicianId, 'A dispute was filed against you', {...});

    return disputeDoc;
  },

  /**
   * getById
   */
  async getById(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) throw new Error('Invalid dispute id');
    return Dispute.findById(id)
      .populate({ path: 'customer', select: 'name email phone role' })
      .populate({ path: 'technician', select: 'name email phone role' })
      .populate({ path: 'booking' })
      .exec();
  },

  /**
   * list
   */
  async list({ page = 1, limit = DEFAULT_LIMIT, status = null, search = null, sort = { createdAt: -1 } }) {
    const skip = Math.max(0, (Number(page) - 1) * Number(limit));
    const filter = { isDeleted: { $ne: true } };
    if (status) filter.status = status;
    if (search) {
      // Perform a lightweight text search across reason and description
      filter.$or = [
        { reason: new RegExp(search, 'i') },
        { description: new RegExp(search, 'i') }
      ];
    }

    const items = await Dispute.find(filter)
      .populate('customer technician booking')
      .sort(sort)
      .skip(skip)
      .limit(Number(limit))
      .lean()
      .exec();

    const total = await Dispute.countDocuments(filter);
    return { items, total, page: Number(page), limit: Number(limit) };
  },

  /**
   * attachEvidence
   */
  async attachEvidence({ disputeId, files = [] }) {
    if (!mongoose.Types.ObjectId.isValid(disputeId)) throw new Error('Invalid disputeId');
    const dispute = await Dispute.findById(disputeId);
    if (!dispute) throw new Error('Dispute not found');

    const attachments = (files || []).map(f => ({
      filename: f.filename,
      url: f.path ? f.path : (f.url || `/uploads_disputes/${f.filename}`),
      mimeType: f.mimetype,
      size: f.size,
      uploadedAt: new Date()
    }));

    dispute.evidence = dispute.evidence.concat(attachments);
    dispute.addAdminNote(`Evidence attached by user: ${attachments.map(a => a.filename).join(', ')}`);
    if (dispute.status === 'OPEN') dispute.status = 'RESPONDED';
    await dispute.save();
    return dispute;
  },

  /**
   * addResponse - used by technician to respond
   */
  async addResponse({ disputeId, responderId, message }) {
    if (!mongoose.Types.ObjectId.isValid(disputeId)) throw new Error('Invalid disputeId');
    const dispute = await Dispute.findById(disputeId);
    if (!dispute) throw new Error('Dispute not found');

    dispute.addAdminNote(`Response by ${String(responderId)}: ${message}`);
    if (dispute.status === 'OPEN') dispute.status = 'RESPONDED';
    await dispute.save();
    return dispute;
  },

  /**
   * escalateToAdmin
   */
  async escalateToAdmin({ disputeId, adminId, note }) {
    if (!mongoose.Types.ObjectId.isValid(disputeId)) throw new Error('Invalid disputeId');
    const dispute = await Dispute.findById(disputeId);
    if (!dispute) throw new Error('Dispute not found');

    dispute.status = 'UNDER_REVIEW';
    dispute.addAdminNote(`Escalated by ${String(adminId)}: ${note}`);
    await dispute.save();
    return dispute;
  },

  /**
   * resolveDispute
   * outcome: ONE OF ['NO_ACTION', 'PARTIAL_REFUND', 'FULL_REFUND', 'CREDIT', 'OTHER']
   * amount: numeric (for refunds or credits)
   */
  async resolveDispute({ disputeId, adminId, outcome, amount = 0, notes = '' }) {
    if (!mongoose.Types.ObjectId.isValid(disputeId)) throw new Error('Invalid disputeId');
    const dispute = await Dispute.findById(disputeId).populate('booking customer technician');
    if (!dispute) throw new Error('Dispute not found');

    dispute.resolution = {
      outcome,
      amount,
      processedBy: adminId,
      processedAt: new Date(),
      notes
    };

    if (outcome === 'NO_ACTION') {
      dispute.status = 'REJECTED';
      dispute.addAdminNote(`Resolved NO_ACTION by admin ${String(adminId)}. Notes: ${notes}`);
    } else if (outcome === 'PARTIAL_REFUND' || outcome === 'FULL_REFUND') {
      // Attempt refund via external transaction service (mpesa/transaction)
      // The repository likely has mpesa.controller / transaction service — call it here.
      // This code uses a placeholder function refundViaMpesa to illustrate.
      try {
        const refundResult = await this._refundViaMpesa({
          dispute,
          amount,
          reason: notes || `Refund for dispute ${dispute._id}`
        });

        dispute.status = 'REFUNDED';
        dispute.addAdminNote(`Refund processed by admin ${String(adminId)}. RefundResult: ${JSON.stringify(refundResult)}`);
      } catch (err) {
        // If refund fails, keep status as UNDER_REVIEW and log error
        dispute.status = 'UNDER_REVIEW';
        dispute.addAdminNote(`Refund failed: ${err.message}`);
        await dispute.save();
        throw new Error('Refund failed: ' + err.message);
      }
    } else {
      dispute.status = 'RESOLVED';
      dispute.addAdminNote(`Resolved by admin ${String(adminId)}. Notes: ${notes}`);
    }

    await dispute.save();
    // Optionally: emit events, notifications, webhooks
    return dispute;
  },

  /**
   * Internal: refundViaMpesa (placeholder)
   * Replace with real integration that uses repo's mpesa/transaction services.
   */
  async _refundViaMpesa({ dispute, amount, reason }) {
    // Example: call existing transaction service like:
    // return transactionService.createRefund({ bookingId: dispute.booking, to: dispute.customer, amount, currency: 'KES', source: 'PLATFORM' });
    // For now simulate asynchronous success:
    await new Promise(r => setTimeout(r, 450));
    return { success: true, refundId: `r_${Date.now()}`, amount, currency: 'KES', timestamp: new Date().toISOString() };
  },

  /**
   * adminAction: soft-delete / restore
   */
  async softDelete({ disputeId, adminId }) {
    if (!mongoose.Types.ObjectId.isValid(disputeId)) throw new Error('Invalid disputeId');
    const dispute = await Dispute.findById(disputeId);
    if (!dispute) throw new Error('Dispute not found');
    dispute.isDeleted = true;
    dispute.addAdminNote(`Soft-deleted by ${String(adminId)}`);
    await dispute.save();
    return dispute;
  },

  async restore({ disputeId, adminId }) {
    if (!mongoose.Types.ObjectId.isValid(disputeId)) throw new Error('Invalid disputeId');
    const dispute = await Dispute.findById(disputeId);
    if (!dispute) throw new Error('Dispute not found');
    dispute.isDeleted = false;
    dispute.addAdminNote(`Restored by ${String(adminId)}`);
    await dispute.save();
    return dispute;
  }
};

module.exports = disputeService;
