const env = require('../config/env');
const ApiError = require('../utils/ApiError');

/**
 * Extracts client IP consistently behind reverse proxies or direct connections.
 */
function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

/**
 * Creates a lightweight sliding-window rate limiter store with automatic stale pruning.
 */
function createWindowStore(windowMs, maxEntries = 10000) {
  const buckets = new Map();

  function pruneExpired(now) {
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }

  function getActiveBucket(key, now) {
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      if (buckets.size >= maxEntries) {
        pruneExpired(now);
      }
      const fresh = { count: 0, resetAt: now + windowMs };
      buckets.set(key, fresh);
      return fresh;
    }
    return existing;
  }

  function reset(key) {
    buckets.delete(key);
  }

  return { getActiveBucket, reset };
}

/**
 * Sets standard rate-limit headers on the response.
 */
function setRateLimitHeaders(res, limit, remaining, resetAt) {
  res.setHeader('X-RateLimit-Limit', String(limit));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, remaining)));
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)));
}

/**
 * Per-IP request rate limiter for authentication endpoints (register, login, password change).
 */
function createIpRateLimiter({
  windowMs = env.authRateLimitWindowMs,
  max = env.authRateLimitIpMax,
  message = 'Too many authentication requests from this IP. Please try again later.',
} = {}) {
  const store = createWindowStore(windowMs);

  return (req, res, next) => {
    const now = Date.now();
    const key = `ip:${getClientIp(req)}`;
    const bucket = store.getActiveBucket(key, now);

    if (bucket.count >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      setRateLimitHeaders(res, max, 0, bucket.resetAt);
      res.setHeader('Retry-After', String(retryAfterSec));
      return next(new ApiError(429, message));
    }

    bucket.count += 1;
    setRateLimitHeaders(res, max, max - bucket.count, bucket.resetAt);
    return next();
  };
}

/**
 * Brute-force guard for POST /auth/login: tracks failed login attempts (401/403)
 * per (clientIp, email) within the window and resets on successful login.
 */
function createFailedLoginRateLimiter({
  windowMs = env.authRateLimitWindowMs,
  max = env.loginFailedMax,
  message = 'Too many failed login attempts. Please try again later.',
} = {}) {
  const store = createWindowStore(windowMs);

  return (req, res, next) => {
    const now = Date.now();
    const rawEmail =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const key = `login:${getClientIp(req)}:${rawEmail || 'no-email'}`;
    const bucket = store.getActiveBucket(key, now);

    if (bucket.count >= max) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      setRateLimitHeaders(res, max, 0, bucket.resetAt);
      res.setHeader('Retry-After', String(retryAfterSec));
      return next(new ApiError(429, message));
    }

    res.on('finish', () => {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        store.reset(key);
      } else if (res.statusCode === 401 || res.statusCode === 403) {
        const current = store.getActiveBucket(key, Date.now());
        current.count += 1;
      }
    });

    return next();
  };
}

const authIpRateLimiter = createIpRateLimiter();
const loginFailedRateLimiter = createFailedLoginRateLimiter();

module.exports = {
  createIpRateLimiter,
  createFailedLoginRateLimiter,
  authIpRateLimiter,
  loginFailedRateLimiter,
};
