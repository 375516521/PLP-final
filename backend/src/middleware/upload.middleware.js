/**
 * Upload middleware
 * Path: backend/src/middleware/upload.middleware.js
 *
 * Uses multer to store files locally under ./uploads_disputes by default.
 * Replace with Cloudinary/S3 integration if your repo uses cloud storage.
 *
 * Limits:
 *  - max 6 files per request
 *  - max 10MB per file (configurable)
 */

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads_disputes');

// ensure upload dir exists
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Basic disk storage - filename includes timestamp + random hex
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext).replace(/\s+/g, '_').toLowerCase();
    const rand = crypto.randomBytes(6).toString('hex');
    const filename = `${Date.now()}_${rand}_${name}${ext}`;
    cb(null, filename);
  }
});

function fileFilter(req, file, cb) {
  // allow images and video and pdfs / docs as evidence
  const allowed = /jpeg|jpg|png|gif|mp4|mov|pdf|heic/;
  const mimetype = file.mimetype.toLowerCase();
  if (allowed.test(mimetype) || allowed.test(path.extname(file.originalname).toLowerCase())) {
    cb(null, true);
  } else {
    cb(new Error('Unsupported file type'), false);
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 6
  }
});

module.exports = upload;
