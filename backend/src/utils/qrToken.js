const crypto = require('crypto');

const QR_PREFIX = 'MSQR1:';

/**
 * Generates an opaque, cryptographically random check-in token and its SHA-256 hash.
 * Contains zero patient or clinical PII.
 */
function generateQrCheckInToken() {
  const randomPart = crypto.randomBytes(24).toString('base64url');
  const rawToken = `${QR_PREFIX}${randomPart}`;
  return {
    rawToken,
    tokenHash: hashQrToken(rawToken),
  };
}

/**
 * Computes deterministic SHA-256 hex digest for a raw check-in token.
 */
function hashQrToken(rawToken) {
  return crypto
    .createHash('sha256')
    .update(String(rawToken || '').trim())
    .digest('hex');
}

/**
 * Computes expiration timestamp at the end of the scheduled appointment calendar day.
 */
function computeQrExpiry(scheduledDate) {
  const [year, month, day] = String(scheduledDate).split('-').map(Number);
  return new Date(year, month - 1, day, 23, 59, 59, 999);
}

module.exports = {
  QR_PREFIX,
  generateQrCheckInToken,
  hashQrToken,
  computeQrExpiry,
};
