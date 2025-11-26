// backend/middleware/upload.js
const multer = require('multer');
const path = require('path'); // ← ADDED THIS LINE (was missing!)
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('cloudinary').v2;

// ── CONFIGURE CLOUDINARY FROM .env ─────────────────────
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// ── CLOUDINARY STORAGE ─────────────────────────────────
const storage = new CloudinaryStorage({
  cloudinary,
  params: {
    folder: 'ehimalayan-products',
    allowed_formats: ['jpg', 'jpeg', 'png', 'png', 'webp', 'gif'],
    public_id: (req, file) => {
      const timestamp = Date.now();
      const random = Math.round(Math.random() * 1E9);
      return `product-${timestamp}-${random}`;
    },
    transformation: [
      { width: 1200, height: 1200, crop: 'limit' },
      { quality: 'auto', fetch_format: 'auto' }
    ]
  }
});

// ── MULTER CONFIG ───────────────────────────────────────
const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max per image
    files: 10                   // Max 10 images
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|webp|gif/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Only image files are allowed (jpg, png, webp, gif)'));
  }
});

module.exports = upload;