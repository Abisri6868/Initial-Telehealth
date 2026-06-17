// middleware/upload.js — Multer file-upload configuration
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const UPLOAD_DIR = path.join(__dirname, "..", process.env.UPLOAD_DIR || "uploads");

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Sub-directories per file type
const subDirs = ["reports", "prescriptions", "avatars"];
subDirs.forEach((dir) => {
  const p = path.join(UPLOAD_DIR, dir);
  if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true });
});

// ── Storage engine ─────────────────────────────────────────
const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const type = req.uploadType || "reports";
    cb(null, path.join(UPLOAD_DIR, type));
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const name = `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    cb(null, name);
  },
});

// ── File filter ────────────────────────────────────────────
const fileFilter = (_req, file, cb) => {
  const ALLOWED_TYPES = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
    "text/plain",
  ];

  if (ALLOWED_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(
      new multer.MulterError(
        "LIMIT_UNEXPECTED_FILE",
        `File type not allowed: ${file.mimetype}`
      )
    );
  }
};

const MAX_SIZE_MB = Number(process.env.MAX_FILE_SIZE_MB) || 10;

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: MAX_SIZE_MB * 1024 * 1024 },
});

/**
 * Middleware factory: sets req.uploadType so files go to the right sub-dir.
 */
const uploadTo = (type) => (req, _res, next) => {
  req.uploadType = type;
  next();
};

module.exports = { upload, uploadTo, UPLOAD_DIR };
