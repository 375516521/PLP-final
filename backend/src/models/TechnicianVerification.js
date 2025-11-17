const mongoose = require("mongoose");

const TechnicianVerificationSchema = new mongoose.Schema(
  {
    technician: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // ID DOCUMENT
    idDocument: {
      publicId: { type: String },
      url: { type: String },
      fileType: { type: String },
      size: { type: Number },
      required: false,
    },

    // CERTIFICATES (multiple)
    certificates: [
      {
        publicId: String,
        url: String,
        fileType: String,
        size: Number,
      },
    ],

    // LICENSE DOCUMENT (optional)
    licenseDocument: {
      publicId: String,
      url: String,
      fileType: String,
      size: Number,
    },

    // PROFILE PHOTO
    photo: {
      publicId: { type: String },
      url: { type: String },
      fileType: { type: String },
      size: { type: Number },
    },

    // Additional info
    about: {
      type: String,
      maxlength: 800,
      required: true,
    },

    // STATUS
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },

    // ADMIN ACTIONS
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewedAt: {
      type: Date,
    },

    rejectionReason: {
      type: String,
      maxlength: 500,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Ensure only one active verification per technician
TechnicianVerificationSchema.index(
  { technician: 1, status: 1 },
  { unique: true, partialFilterExpression: { status: "pending" } }
);

module.exports = mongoose.model(
  "TechnicianVerification",
  TechnicianVerificationSchema
);
