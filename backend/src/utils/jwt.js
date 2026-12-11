const jwt = require('jsonwebtoken');
const env = require('../config/env');
const ApiError = require('./ApiError');

function ensureJwtSecret() {
  if (!env.jwtSecret) {
    throw new ApiError(500, 'JWT_SECRET is not configured on the server');
  }
}

function signAccessToken(user) {
  ensureJwtSecret();
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function verifyAccessToken(token) {
  ensureJwtSecret();
  return jwt.verify(token, env.jwtSecret);
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
};
