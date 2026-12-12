const User = require('../models/User.model');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyAccessToken } = require('../utils/jwt');

/**
 * Verifies Bearer JWT token, loads the live User record from MongoDB,
 * ensures the account is active, and attaches req.user & req.auth.
 */
const protect = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication token required');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication token required');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    throw new ApiError(401, 'Invalid or expired authentication token');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'User account no longer exists');
  }

  if (!user.isActive) {
    throw new ApiError(
      403,
      'This account has been deactivated. Contact a Hospital Administrator.'
    );
  }

  if (user.mustChangePassword) {
    const cleanPath = (req.originalUrl || req.url || '').split('?')[0];
    const allowedOnboardingPaths = new Set([
      '/api/v1/auth/me',
      '/api/v1/auth/change-password',
      '/api/v1/auth/logout',
    ]);
    if (!allowedOnboardingPaths.has(cleanPath)) {
      throw new ApiError(
        403,
        'Temporary password change is required before accessing this resource.',
        { code: 'PASSWORD_CHANGE_REQUIRED' }
      );
    }
  }

  req.user = user;
  req.auth = decoded;
  next();
});

/**
 * Role-based authorization guard. Must be placed after `protect`.
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new ApiError(
          403,
          `Role "${req.user.role}" does not have permission to access this resource`
        )
      );
    }
    return next();
  };
}

module.exports = {
  protect,
  authorize,
};
