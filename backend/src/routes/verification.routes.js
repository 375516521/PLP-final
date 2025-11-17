const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth");
const uploadVerification = require("../middleware/uploadVerification");
const {
  submitVerification,
  myStatus,
  getAllSubmissions,
  approveSubmission,
  rejectSubmission,
} = require("../controllers/verification.controller");

// Technician submits
router.post(
  "/submit",
  auth,
  uploadVerification,
  submitVerification
);

// Technician views status
router.get("/my-status", auth, myStatus);

// Admin
router.get("/admin/all", auth, getAllSubmissions);
router.patch("/admin/:id/approve", auth, approveSubmission);
router.patch("/admin/:id/reject", auth, rejectSubmission);

module.exports = router;
