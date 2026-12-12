const User = require('../models/User.model');
const Doctor = require('../models/Doctor.model');
const Staff = require('../models/Staff.model');
const Department = require('../models/Department.model');
const { ROLES } = require('../config/roles');
const ApiError = require('../utils/ApiError');
const { runWithTransactionOrRollback } = require('../utils/tempCredentials');
const {
  createRoleProfileForUser,
  loadRoleProfile,
} = require('./auth.service');
const { recordAuditLog } = require('./audit.service');

async function resolveDepartmentHeadDeptId(userId) {
  const staff = await Staff.findOne({ user: userId }).select('department').lean();
  if (staff?.department) return staff.department;
  const dept = await Department.findOne({ headOfDepartment: userId })
    .select('_id')
    .lean();
  return dept?._id || null;
}

async function attachProfilesSummaryToUsers(users) {
  if (!users.length) return [];
  const userIds = users.map((u) => u._id);

  const [doctors, staffList] = await Promise.all([
    Doctor.find({ user: { $in: userIds } })
      .select('user employeeId specialization department licenseNumber')
      .populate('department', 'name code floor')
      .lean(),
    Staff.find({ user: { $in: userIds } })
      .select('user employeeId designation department assignedWard registrationNumber')
      .populate('department', 'name code floor')
      .lean(),
  ]);

  const doctorMap = new Map(doctors.map((d) => [String(d.user), d]));
  const staffMap = new Map(staffList.map((s) => [String(s.user), s]));

  return users.map((u) => {
    const doc = doctorMap.get(String(u._id));
    const stf = staffMap.get(String(u._id));
    return {
      ...u,
      department: doc?.department || stf?.department || null,
      employeeId: doc?.employeeId || stf?.employeeId || null,
      specialization: doc?.specialization || null,
      designation: stf?.designation || null,
    };
  });
}

async function listUsers(
  {
    page = 1,
    limit = 20,
    role,
    isActive,
    search = '',
    sortBy = 'createdAt',
    sortOrder = 'desc',
  },
  reqUser = null
) {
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

  // Strict backend isolation for Department Heads: only doctors & nurses in their department
  if (reqUser?.role === ROLES.DEPARTMENT_HEAD) {
    if (role && ![ROLES.DOCTOR, ROLES.NURSE].includes(role)) {
      throw new ApiError(
        403,
        'Department Heads can only list doctors and nurses in their assigned department'
      );
    }

    const deptId = await resolveDepartmentHeadDeptId(reqUser._id);
    if (!deptId) {
      return {
        items: [],
        meta: { page, limit, total: 0, totalPages: 1 },
      };
    }

    const [deptDoctors, deptStaff] = await Promise.all([
      Doctor.find({ department: deptId }).select('user').lean(),
      Staff.find({ department: deptId }).select('user').lean(),
    ]);
    const allowedIds = [
      ...deptDoctors.map((d) => d.user),
      ...deptStaff.map((s) => s.user),
    ];

    filter._id = { $in: allowedIds };
    if (!role) {
      filter.role = { $in: [ROLES.DOCTOR, ROLES.NURSE] };
    }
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

  const enriched = await attachProfilesSummaryToUsers(users);

  return {
    items: enriched,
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

  if (payload.role === ROLES.DEPARTMENT_HEAD && !payload.departmentId) {
    throw new ApiError(
      400,
      'Assigning a department is required when creating a Department Head'
    );
  }

  if (payload.departmentId) {
    const dept = await Department.findById(payload.departmentId).lean();
    if (!dept) {
      throw new ApiError(400, 'Specified department does not exist');
    }
  }

  const passwordHash = await User.hashPassword(payload.password);
  let createdUserId = null;

  const result = await runWithTransactionOrRollback(
    async () => {
      const user = await User.create({
        fullName: payload.fullName,
        email: payload.email,
        passwordHash,
        phone: payload.phone || '',
        role: payload.role,
        createdBy: req.user._id,
        mustChangePassword: false,
        onboardingStatus: 'COMPLETED',
      });
      createdUserId = user._id;

      const profile = await createRoleProfileForUser(user, payload);

      if (payload.role === ROLES.DEPARTMENT_HEAD && payload.departmentId) {
        await Department.updateOne(
          { _id: payload.departmentId },
          { $set: { headOfDepartment: user._id } }
        );
      }

      const fullProfile = await loadRoleProfile(user);
      return { user: user.toJSON(), profile: fullProfile || profile.toJSON() };
    },
    async () => {
      if (createdUserId) {
        await Doctor.deleteOne({ user: createdUserId }).catch(() => {});
        await Staff.deleteOne({ user: createdUserId }).catch(() => {});
        await User.deleteOne({ _id: createdUserId }).catch(() => {});
      }
    }
  );

  await recordAuditLog({
    req,
    action: 'USER_CREATED_BY_ADMIN',
    resourceType: 'User',
    resourceId: result.user._id,
    status: 'SUCCESS',
    metadata: {
      createdRole: result.user.role,
      createdEmail: result.user.email,
      departmentId: payload.departmentId || null,
    },
  });

  return result;
}

async function getUserDetailsById(userId, reqUser = null) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const profile = await loadRoleProfile(user);

  if (reqUser?.role === ROLES.DEPARTMENT_HEAD) {
    if (![ROLES.DOCTOR, ROLES.NURSE].includes(user.role)) {
      throw new ApiError(
        403,
        'Department Heads can only inspect doctors and nurses in their department'
      );
    }
    const hodDeptId = await resolveDepartmentHeadDeptId(reqUser._id);
    const targetDeptId = profile?.department?._id || profile?.department || null;
    if (!hodDeptId || !targetDeptId || String(hodDeptId) !== String(targetDeptId)) {
      throw new ApiError(
        403,
        'Access denied: user does not belong to your assigned department'
      );
    }
  }

  return { user: user.toJSON(), profile };
}

async function updateUserByAdmin(userId, payload, req) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  if (String(req.user._id) === String(userId) && payload.isActive === false) {
    throw new ApiError(400, 'Administrators cannot deactivate their own account');
  }

  if (payload.departmentId) {
    const deptExists = await Department.exists({ _id: payload.departmentId });
    if (!deptExists) {
      throw new ApiError(400, 'Specified department does not exist');
    }
  }

  if (payload.fullName !== undefined) user.fullName = payload.fullName;
  if (payload.phone !== undefined) user.phone = payload.phone;
  if (payload.isActive !== undefined) user.isActive = payload.isActive;
  await user.save();

  if (user.role === ROLES.DOCTOR) {
    const docPatch = {};
    if (payload.departmentId !== undefined) docPatch.department = payload.departmentId;
    if (payload.isActive !== undefined) docPatch.isAvailableForBooking = payload.isActive;
    if (Object.keys(docPatch).length > 0) {
      await Doctor.findOneAndUpdate({ user: user._id }, docPatch);
    }
  } else if (user.role !== ROLES.PATIENT) {
    const prevStaff = await Staff.findOne({ user: user._id }).lean();
    const staffPatch = {};
    if (payload.departmentId !== undefined) staffPatch.department = payload.departmentId;
    if (payload.designation !== undefined) staffPatch.designation = payload.designation;
    if (payload.assignedWard !== undefined) staffPatch.assignedWard = payload.assignedWard;
    if (payload.isActive !== undefined) {
      staffPatch.employmentStatus = payload.isActive ? 'ACTIVE' : 'INACTIVE';
    }
    if (Object.keys(staffPatch).length > 0) {
      await Staff.findOneAndUpdate({ user: user._id }, staffPatch, { upsert: false });
    }

    if (user.role === ROLES.DEPARTMENT_HEAD && payload.departmentId !== undefined) {
      const oldDeptId = prevStaff?.department ? String(prevStaff.department) : null;
      const newDeptId = payload.departmentId ? String(payload.departmentId) : null;
      if (oldDeptId && oldDeptId !== newDeptId) {
        await Department.updateOne(
          { _id: oldDeptId, headOfDepartment: user._id },
          { $set: { headOfDepartment: null } }
        );
      }
      if (newDeptId) {
        await Department.updateOne(
          { _id: newDeptId },
          { $set: { headOfDepartment: user._id } }
        );
      }
    }
  }

  await recordAuditLog({
    req,
    action: 'USER_UPDATED_BY_ADMIN',
    resourceType: 'User',
    resourceId: user._id,
    status: 'SUCCESS',
    metadata: { updatedFields: Object.keys(payload), role: user.role },
  });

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

  if (user.role === ROLES.DOCTOR) {
    await Doctor.updateOne(
      { user: user._id },
      { $set: { isAvailableForBooking: isActive } }
    );
  } else if (user.role !== ROLES.PATIENT) {
    await Staff.updateOne(
      { user: user._id },
      { $set: { employmentStatus: isActive ? 'ACTIVE' : 'INACTIVE' } }
    );
  }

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
  updateUserByAdmin,
  updateUserStatus,
  listDepartments,
};
