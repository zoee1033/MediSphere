const { ZodError } = require('zod');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const isDev = env.nodeEnv === 'development';
  let statusCode = err.statusCode || err.status || 500;
  let message = err.message || 'Internal server error';
  let details = err instanceof ApiError ? err.details || null : null;

  if (err instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    details = err.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && statusCode === 400)) {
    statusCode = 400;
    message = 'Invalid JSON request payload';
    details = null;
  } else if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    message = 'Database validation failed';
    details = Object.values(err.errors).map((e) => ({
      path: e.path,
      message: e.message,
    }));
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid resource identifier format';
    details = null;
  } else if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || {});
    message = `Duplicate value for ${fields.join(', ') || 'unique field'}`;
    details = null;
  } else if (err.message && err.message.includes('not allowed by CORS')) {
    statusCode = 403;
    message = 'Origin not allowed by CORS policy';
    details = null;
  } else if (!(err instanceof ApiError) && statusCode >= 500) {
    statusCode = 500;
    message = isDev ? err.message || 'Internal server error' : 'Internal server error';
    details = null;
  }

  if (statusCode >= 500 && !isDev) {
    message = 'Internal server error';
    details = null;
  }

  const payload = {
    success: false,
    message,
    details,
    timestamp: new Date().toISOString(),
  };

  if (isDev && err.stack) {
    payload.stack = err.stack;
  }

  return res.status(statusCode).json(payload);
}

module.exports = errorHandler;
