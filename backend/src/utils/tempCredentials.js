const crypto = require('crypto');
const mongoose = require('mongoose');

const UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWER = 'abcdefghijkmnpqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '@#%!*';
const ALL_CHARS = UPPER + LOWER + DIGITS + SYMBOLS;

/**
 * Generates a cryptographically random temporary password containing at least
 * one uppercase letter, lowercase letter, digit, and symbol.
 */
function generateTemporaryPassword(length = 12) {
  const targetLen = Math.max(10, length);
  const chars = [
    UPPER[crypto.randomInt(UPPER.length)],
    LOWER[crypto.randomInt(LOWER.length)],
    DIGITS[crypto.randomInt(DIGITS.length)],
    SYMBOLS[crypto.randomInt(SYMBOLS.length)],
  ];

  while (chars.length < targetLen) {
    chars.push(ALL_CHARS[crypto.randomInt(ALL_CHARS.length)]);
  }

  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return `MS@${chars.join('')}`;
}

function getTempCredentialExpiry(hours = 72) {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

/**
 * Computes the next sequential Employee ID (e.g. MS-DOC-001, MS-NUR-001)
 * from existing records matching `<prefix>-<digits>`.
 */
async function generateSequentialEmployeeId(Model, prefix, session = null) {
  const regex = new RegExp(`^${prefix}-(\\d+)$`);
  const query = Model.find({ employeeId: regex }).select('employeeId');
  if (session) query.session(session);
  const existing = await query.lean();

  let maxNum = 0;
  for (const row of existing) {
    const match = String(row.employeeId || '').match(regex);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }

  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

/**
 * Runs work inside a MongoDB ACID transaction when supported (Atlas / replica set),
 * or falls back cleanly to compensation rollback on standalone MongoDB instances.
 */
async function runWithTransactionOrRollback(workFn, rollbackFn) {
  let session = null;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || '');
    const isUnsupportedTx =
      err?.code === 20 ||
      err?.codeName === 'IllegalOperation' ||
      msg.includes('Transaction numbers are only allowed on a replica set') ||
      msg.includes('transactions are not supported');

    if (!isUnsupportedTx) {
      throw err;
    }

    // Standalone MongoDB fallback with explicit compensation rollback
    try {
      return await workFn(null);
    } catch (innerErr) {
      if (typeof rollbackFn === 'function') {
        await rollbackFn().catch(() => {});
      }
      throw innerErr;
    }
  } finally {
    if (session) {
      await session.endSession().catch(() => {});
    }
  }
}

module.exports = {
  generateTemporaryPassword,
  getTempCredentialExpiry,
  generateSequentialEmployeeId,
  runWithTransactionOrRollback,
};
