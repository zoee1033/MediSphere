const AuditLog = require('../models/AuditLog.model');

/**
 * Persists an audit trail entry for authentication, RBAC, and clinical/admin mutations.
 * Never throws so auditing issues do not mask primary domain errors.
 */
async function recordAuditLog({
  req = null,
  actor = null,
  actorRole = null,
  action,
  resourceType,
  resourceId = null,
  status = 'SUCCESS',
  metadata = {},
}) {
  try {
    const resolvedActor = actor || req?.user?._id || null;
    const resolvedRole = actorRole || req?.user?.role || 'anonymous';

    await AuditLog.create({
      actor: resolvedActor,
      actorRole: resolvedRole,
      action,
      resourceType,
      resourceId: resourceId ? String(resourceId) : null,
      status,
      ipAddress: req?.ip || req?.socket?.remoteAddress || '',
      userAgent: req?.get ? req.get('user-agent') || '' : '',
      metadata,
    });
  } catch (err) {
    console.error('[AuditLog] Failed to record audit entry:', err.message);
  }
}

async function listAuditLogs({
  page = 1,
  limit = 20,
  action = '',
  status = '',
  resourceType = '',
}) {
  const filter = {};
  if (action) {
    filter.action = { $regex: action, $options: 'i' };
  }
  if (status) {
    filter.status = status;
  }
  if (resourceType) {
    filter.resourceType = resourceType;
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .populate('actor', 'fullName email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

module.exports = {
  recordAuditLog,
  listAuditLogs,
};
