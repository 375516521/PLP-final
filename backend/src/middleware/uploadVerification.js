const multer = require("multer");
const path = require("path");

// Memory storage for Cloudinary streaming
const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

  if (!allowed.includes(file.mimetype)) {
    return cb(new Error("Invalid file type"), false);
  }
  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

module.exports = upload.fields([
  { name: "idDocument", maxCount: 1 },
  { name: "photo", maxCount: 1 },
  { name: "licenseDocument", maxCount: 1 },
  { name: "certificates", maxCount: 10 },
]);
