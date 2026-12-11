const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

function normalizeOrigin(origin) {
  return String(origin || '').trim().replace(/\/+$/, '');
}

function buildCorsOrigins(rawOrigins, rawClientUrl) {
  const list = (rawOrigins || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  const normalizedClientUrl = normalizeOrigin(rawClientUrl);
  if (normalizedClientUrl && !list.includes(normalizedClientUrl)) {
    list.push(normalizedClientUrl);
  }

  if (list.length === 0 && !isProduction) {
    return ['http://localhost:5173'];
  }

  return Array.from(new Set(list));
}

const rawMongoUri = (process.env.MONGODB_URI || process.env.MONGO_URI || '').trim();
if (isProduction && !rawMongoUri) {
  throw new Error(
    '[MediSphere] Missing required environment variable MONGODB_URI (or MONGO_URI) in production.'
  );
}

const rawJwtSecret = (process.env.JWT_SECRET || '').trim();
if (
  isProduction &&
  (!rawJwtSecret ||
    rawJwtSecret.length < 16 ||
    rawJwtSecret.startsWith('replace_with'))
) {
  throw new Error(
    '[MediSphere] Missing or weak required environment variable JWT_SECRET in production.'
  );
}

const clientUrl = normalizeOrigin(
  process.env.CLIENT_URL || (isProduction ? '' : 'http://localhost:5173')
);

const documentsStorageDir = process.env.DOCUMENTS_STORAGE_DIR
  ? path.resolve(process.env.DOCUMENTS_STORAGE_DIR)
  : path.resolve(__dirname, '../../storage/patient-documents');

const env = Object.freeze({
  nodeEnv,
  isProduction,
  port: Number(process.env.PORT) || 5000,
  mongodbUri: rawMongoUri || 'mongodb://127.0.0.1:27017/medisphere',
  jwtSecret: rawJwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  jwtRefreshSecret: (process.env.JWT_REFRESH_SECRET || '').trim(),
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  clientUrl,
  corsOrigins: buildCorsOrigins(process.env.CORS_ORIGINS, process.env.CLIENT_URL),
  documentsStorageDir,
  appointmentCancelWindowHours:
    Number(process.env.APPOINTMENT_CANCEL_WINDOW_HOURS) || 2,
  appointmentRescheduleWindowHours:
    Number(process.env.APPOINTMENT_RESCHEDULE_WINDOW_HOURS) || 2,
  defaultConsultationDurationMin:
    Number(process.env.DEFAULT_CONSULTATION_DURATION_MIN) || 15,
  authRateLimitWindowMs:
    Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  authRateLimitIpMax: Number(process.env.AUTH_RATE_LIMIT_IP_MAX) || 100,
  loginFailedMax: Number(process.env.LOGIN_FAILED_MAX) || 5,
});

module.exports = env;
