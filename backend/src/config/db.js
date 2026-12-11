const mongoose = require('mongoose');
const env = require('./env');

const READY_STATE_LABELS = Object.freeze({
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
});

let lastConnectionError = null;

/**
 * Establish connection to MongoDB using Mongoose.
 * Throws if initial connection fails when strict=true; otherwise logs and records error
 * so the server can still report real degraded status on /api/v1/health.
 */
async function connectDatabase({ strict = false } = {}) {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('connected', () => {
    lastConnectionError = null;
    console.log(
      `[MongoDB] Connected to ${mongoose.connection.host}/${mongoose.connection.name}`
    );
  });

  mongoose.connection.on('error', (err) => {
    lastConnectionError = err.message;
    console.error(`[MongoDB] Connection error: ${err.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB] Disconnected');
  });

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 10000,
    });
    return true;
  } catch (err) {
    lastConnectionError = err.message;
    console.error(`[MongoDB] Initial connection failed: ${err.message}`);
    if (strict) {
      throw err;
    }
    return false;
  }
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

function getDatabaseStatus() {
  const readyState = mongoose.connection.readyState;
  return {
    state: READY_STATE_LABELS[readyState] || 'unknown',
    readyState,
    host: mongoose.connection.host || null,
    name: mongoose.connection.name || null,
    error: readyState === 1 ? null : lastConnectionError,
  };
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  getDatabaseStatus,
};
