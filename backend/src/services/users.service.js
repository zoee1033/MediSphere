const User = require('../models/User.model');
const Department = require('../models/Department.model');
const ApiError = require('../utils/ApiError');
const {
  createRoleProfileForUser,
  loadRoleProfile,
} = require('./auth.service');
const { recordAuditLog } = require('./audit.service');

async function listUsers({
  page = 1,
  limit = 20,
  role,
  isActive,
  search = '',
  sortBy = 'createdAt',
  sortOrder = 'desc',
}) {
  const filter = {};
  if (role) filter.role = role;
  if (typeof isActive === 'boolean') filter.isActive = isActive;
  if (search) {
    filter.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
    ];
  }

  const allowedSortFields = new Set([
    'createdAt',
    'fullName',
    'email',
    'role',
    'lastLoginAt',
  ]);
  const resolvedSortBy = allowedSortFields.has(sortBy) ? sortBy : 'createdAt';
  const sortDirection = sortOrder === 'asc' ? 1 : -1;

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter)
      .sort({ [resolvedSortBy]: sortDirection })
      .skip(skip)
      .limit(limit)
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    items: users,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function createUserByAdmin(payload, req) {
  const existing = await User.findOne({ email: payload.email });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const passwordHash = await User.hashPassword(payload.password);
  const user = await User.create({
    fullName: payload.fullName,
    email: payload.email,
    passwordHash,
    phone: payload.phone || '',
    role: payload.role,
  });

  let profile;
  try {
    profile = await createRoleProfileForUser(user, payload);
  } catch (err) {
    await User.deleteOne({ _id: user._id });
    throw err;
  }

  await recordAuditLog({
    req,
    action: 'USER_CREATED_BY_ADMIN',
    resourceType: 'User',
    resourceId: user._id,
    status: 'SUCCESS',
    metadata: { createdRole: user.role, createdEmail: user.email },
  });

  return {
    user: user.toJSON(),
    profile,
  };
}

async function getUserDetailsById(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  const profile = await loadRoleProfile(user);
  return { user: user.toJSON(), profile };
}

async function updateUserStatus(userId, { isActive, reason }, req) {
  if (String(req.user._id) === String(userId) && !isActive) {
    throw new ApiError(400, 'Administrators cannot deactivate their own account');
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  user.isActive = isActive;
  await user.save();

  await recordAuditLog({
    req,
    action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    resourceType: 'User',
    resourceId: user._id,
    status: 'SUCCESS',
    metadata: { targetEmail: user.email, reason },
  });

  return user.toJSON();
}

async function listDepartments() {
  return Department.find({ isActive: true }).sort({ name: 1 }).lean();
}

module.exports = {
  listUsers,
  createUserByAdmin,
  getUserDetailsById,
  updateUserStatus,
  listDepartments,
};
