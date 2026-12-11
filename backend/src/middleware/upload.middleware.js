const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const PRIVATE_DOCUMENTS_DIR = env.documentsStorageDir;
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png']);

const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_DOCUMENT_SIZE_BYTES,
    files: 1,
  },
  fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new ApiError(
          400,
          'Only PDF, JPG, and PNG medical documents are permitted'
        )
      );
    }
    return cb(null, true);
  },
});

function detectMagicMimeType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
    return null;
  }
  // PDF: %PDF-
  if (
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    return 'application/pdf';
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  return null;
}

function handleDocumentUploadMiddleware(req, res, next) {
  uploadMemory.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new ApiError(400, 'File exceeds maximum allowed size of 10 MB')
        );
      }
      return next(new ApiError(400, `Upload error: ${err.message}`));
    }
    return next(err);
  });
}

function saveValidatedDocumentFile(file) {
  if (!file || !file.buffer) {
    throw new ApiError(400, 'Medical document file (PDF, JPG, or PNG) is required');
  }

  const detectedMime = detectMagicMimeType(file.buffer);
  if (!detectedMime || !ALLOWED_MIME_TYPES.has(detectedMime)) {
    throw new ApiError(
      400,
      'Invalid or unsupported file contents. Expected valid PDF, JPG, or PNG bytes.'
    );
  }

  const extMap = {
    'application/pdf': '.pdf',
    'image/jpeg': '.jpg',
    'image/png': '.png',
  };

  fs.mkdirSync(PRIVATE_DOCUMENTS_DIR, { recursive: true });
  const storageKey = `${crypto.randomUUID()}${extMap[detectedMime]}`;
  const fullPath = path.join(PRIVATE_DOCUMENTS_DIR, storageKey);

  // Exclusive flag 'wx' guarantees existing files can never be overwritten
  fs.writeFileSync(fullPath, file.buffer, { flag: 'wx', mode: 0o600 });

  const sha256Checksum = crypto
    .createHash('sha256')
    .update(file.buffer)
    .digest('hex');

  return {
    storageKey,
    detectedMime,
    sizeBytes: file.buffer.length,
    sha256Checksum,
  };
}

function resolveDocumentFilePath(storageKey) {
  const safeName = path.basename(String(storageKey || ''));
  if (!safeName || safeName !== storageKey) {
    throw new ApiError(400, 'Invalid document storage reference');
  }
  const fullPath = path.resolve(PRIVATE_DOCUMENTS_DIR, safeName);
  if (!fullPath.startsWith(PRIVATE_DOCUMENTS_DIR)) {
    throw new ApiError(400, 'Invalid document path');
  }
  return fullPath;
}

module.exports = {
  PRIVATE_DOCUMENTS_DIR,
  MAX_DOCUMENT_SIZE_BYTES,
  handleDocumentUploadMiddleware,
  saveValidatedDocumentFile,
  resolveDocumentFilePath,
};
