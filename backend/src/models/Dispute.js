/**
 * Dispute model
 * Path: backend/src/models/Dispute.js
 *
 * Mongoose schema for dispute records between customers and technicians.
 * Includes evidence array, status, admin resolution, timestamps.
 *
 * Replace references to Booking and User models with your actual model paths if different.
 */

const mongoose = require('mongoose');
const { Schema } = mongoose;

const EvidenceSchema = new Schema({
  filename: { type: String },
  url: { type: String },
  mimeType: { type: String },
  size: { type: Number },
  uploadedAt: { type: Date, default: Date.now }
}, { _id: false });

const ResolutionSchema = new Schema({
  outcome: { type: String, enum: ['NO_ACTION', 'PARTIAL_REFUND', 'FULL_REFUND', 'CREDIT', 'OTHER'], default: 'NO_ACTION' },
  amount: { type: Number, default: 0 },
  currency: { type: String, default: 'KES' },
  processedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  processedAt: { type: Date },
  notes: { type: String }
}, { _id: false });

const DisputeSchema = new Schema({
  booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
  customer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  technician: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },

  // High-level reason - short string for listing
  reason: { type: String, required: true, trim: true },

  // Detailed description of the customer's complaint
  description: { type: String, trim: true, default: '' },

  // Evidence attachments (images, video, receipts)
  evidence: { type: [EvidenceSchema], default: [] },

  // Thread-like adminNotes - stores short free text entries (who wrote what)
  adminNotes: { type: String, default: '' },

  // Current state of the dispute lifecycle
  status: {
    type: String,
    enum: ['OPEN', 'RESPONDED', 'UNDER_REVIEW', 'ESCALATED', 'RESOLVED', 'REJECTED', 'REFUNDED'],
    default: 'OPEN',
    index: true
  },

  // Result/resolution details
  resolution: { type: ResolutionSchema, default: null },

  // Soft-delete / housekeeping
  isDeleted: { type: Boolean, default: false, select: false },

  createdAt: { type: Date, default: Date.now, index: true },
  updatedAt: { type: Date, default: Date.now }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Update updatedAt before save
DisputeSchema.pre('save', function (next) {
  this.updatedAt = Date.now();
  next();
});

/**
 * Helper instance methods
 */
DisputeSchema.methods.addAdminNote = function (note) {
  const prefix = `[${new Date().toISOString()}] `;
  this.adminNotes = (this.adminNotes ? this.adminNotes + '\n' : '') + prefix + note;
};

/**
 * Indexes for quicker searches
 */
DisputeSchema.index({ booking: 1, customer: 1, technician: 1, status: 1, createdAt: -1 });

const Dispute = mongoose.model('Dispute', DisputeSchema);

module.exports = Dispute;
