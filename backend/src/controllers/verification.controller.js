const TechnicianVerification = require("../models/TechnicianVerification");
const User = require("../models/User");
const cloudinary = require("../config/cloudinary");
const sendEmail = require("../services/email.service");
const Notification = require("../models/Notification");

const asyncHandler = require("express-async-handler");

// Helper to upload to Cloudinary
const uploadToCloudinary = async (file, folder) => {
  const res = await cloudinary.uploader.upload_stream(
    { folder },
    (error, result) => {
      if (error) throw new Error("Cloudinary upload failed");
      return result;
    }
  );
};

// Technician submits verification
exports.submitVerification = asyncHandler(async (req, res) => {
  const techId = req.user.id;

  const { about } = req.body;

  if (!about) {
    return res.status(400).json({ message: "About section required" });
  }

  // Ensure no active pending submission
  const exists = await TechnicianVerification.findOne({
    technician: techId,
    status: "pending",
  });

  if (exists)
    return res
      .status(400)
      .json({ message: "You already have a pending submission" });

  // Upload files
  const payload = {
    technician: techId,
    about,
  };

  // ID Document
  if (req.files.idDocument) {
    const file = req.files.idDocument[0];
    const result = await cloudinary.uploader.upload(file.buffer, {
      folder: "verification/id",
    });
    payload.idDocument = {
      publicId: result.public_id,
      url: result.secure_url,
      fileType: file.mimetype,
      size: file.size,
    };
  }

  // Profile photo
  if (req.files.photo) {
    const file = req.files.photo[0];
    const result = await cloudinary.uploader.upload(file.buffer, {
      folder: "verification/photos",
    });
    payload.photo = {
      publicId: result.public_id,
      url: result.secure_url,
      fileType: file.mimetype,
      size: file.size,
    };
  }

  // License
  if (req.files.licenseDocument) {
    const file = req.files.licenseDocument[0];
    const result = await cloudinary.uploader.upload(file.buffer, {
      folder: "verification/license",
    });
    payload.licenseDocument = {
      publicId: result.public_id,
      url: result.secure_url,
      fileType: file.mimetype,
      size: file.size,
    };
  }

  // Certificates (multiple)
  if (req.files.certificates) {
    payload.certificates = [];

    for (let file of req.files.certificates) {
      const result = await cloudinary.uploader.upload(file.buffer, {
        folder: "verification/certificates",
      });

      payload.certificates.push({
        publicId: result.public_id,
        url: result.secure_url,
        fileType: file.mimetype,
        size: file.size,
      });
    }
  }

  // Save
  const submission = await TechnicianVerification.create(payload);

  // Notify admin
  await Notification.create({
    user: null,
    title: "New Technician Verification",
    message: "A new technician has submitted verification documents.",
    role: "admin",
  });

  res.status(201).json({
    message: "Verification submitted successfully",
    submission,
  });
});

// Get technician status
exports.myStatus = asyncHandler(async (req, res) => {
  const status = await TechnicianVerification.findOne({
    technician: req.user.id,
  }).sort({ createdAt: -1 });

  res.json({ status });
});

// Admin list all submissions
exports.getAllSubmissions = asyncHandler(async (req, res) => {
  const { status } = req.query;

  const filter = {};
  if (status) filter.status = status;

  const list = await TechnicianVerification.find(filter)
    .populate("technician", "firstName lastName email phoneNumber role")
    .sort({ createdAt: -1 });

  res.json({ count: list.length, submissions: list });
});

// Admin approve
exports.approveSubmission = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const submission = await TechnicianVerification.findById(id);
  if (!submission) return res.status(404).json({ message: "Not found" });

  submission.status = "approved";
  submission.reviewedBy = req.user.id;
  submission.reviewedAt = new Date();
  submission.rejectionReason = null;

  await submission.save();

  // Update technician
  await User.findByIdAndUpdate(submission.technician, {
    isVerifiedTechnician: true,
  });

  // Notify technician
  await Notification.create({
    user: submission.technician,
    title: "Verification Approved",
    message: "Congratulations! Your technician verification has been approved.",
  });

  res.json({ message: "Technician approved" });
});

// Admin reject
exports.rejectSubmission = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  if (!reason)
    return res.status(400).json({ message: "Rejection reason required" });

  const submission = await TechnicianVerification.findById(id);
  if (!submission) return res.status(404).json({ message: "Not found" });

  submission.status = "rejected";
  submission.reviewedBy = req.user.id;
  submission.reviewedAt = new Date();
  submission.rejectionReason = reason;

  await submission.save();

  await Notification.create({
    user: submission.technician,
    title: "Verification Rejected",
    message: `Your submission was rejected. Reason: ${reason}`,
  });

  res.json({ message: "Technician rejected" });
});
