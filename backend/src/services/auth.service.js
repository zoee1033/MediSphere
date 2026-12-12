const User = require('../models/User.model');
const Patient = require('../models/Patient.model');
const Doctor = require('../models/Doctor.model');
const Staff = require('../models/Staff.model');
const Department = require('../models/Department.model');
const { ROLES } = require('../config/roles');
const ApiError = require('../utils/ApiError');
const { signAccessToken } = require('../utils/jwt');
const { generateSequentialEmployeeId } = require('../utils/tempCredentials');
const { recordAuditLog } = require('./audit.service');

const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.PATIENT]: [
    'appointments:create_own',
    'appointments:read_own',
    'records:read_own',
    'prescriptions:read_own',
    'labs:read_own',
    'billing:read_own',
    'queue:read_own',
  ],
  [ROLES.DOCTOR]: [
    'schedule:manage_own',
    'appointments:read_assigned',
    'appointments:complete',
    'consultations:create',
    'prescriptions:create',
    'labs:review',
    'patients:read_authorized',
  ],
  [ROLES.NURSE]: [
    'wards:read_assigned',
    'beds:update_status',
    'admissions:transfer',
    'nursing_tasks:manage',
  ],
  [ROLES.RECEPTIONIST]: [
    'patients:register_walkin',
    'appointments:book_for_patient',
    'appointments:checkin',
    'queue:generate_token',
  ],
  [ROLES.DEPARTMENT_HEAD]: [
    'department:read_analytics',
    'staff:review_schedules',
    'department:monitor_workload',
    'users:read_department',
    'department:onboard_staff',
    'department:manage_credentials',
  ],
  [ROLES.ADMINISTRATOR]: [
    'command_center:read',
    'users:manage',
    'departments:manage',
    'beds:manage',
    'workforce:manage',
    'theatres:manage',
    'audit_logs:read',
    'simulations:run',
  ],
});

async function loadRoleProfile(user) {
  if (!user) return null;

  if (user.role === ROLES.PATIENT) {
    return Patient.findOne({ user: user._id }).lean();
  }
  if (user.role === ROLES.DOCTOR) {
    return Doctor.findOne({ user: user._id })
      .populate('department', 'name code floor')
      .lean();
  }
  return Staff.findOne({ user: user._id })
    .populate('department', 'name code floor')
    .lean();
}

async function createRoleProfileForUser(user, payload = {}) {
  if (user.role === ROLES.PATIENT) {
    return Patient.create({
      user: user._id,
      dateOfBirth: payload.dateOfBirth ? new Date(payload.dateOfBirth) : null,
      gender: payload.gender || 'prefer_not_to_say',
      bloodGroup: payload.bloodGroup || 'UNKNOWN',
      address: payload.address || '',
    });
  }

  let departmentId = payload.departmentId || null;
  if (departmentId) {
    const deptExists = await Department.exists({ _id: departmentId });
    if (!deptExists) {
      throw new ApiError(400, 'Specified department does not exist');
    }
  }

  if (user.role === ROLES.DOCTOR) {
    const employeeId =
      payload.employeeId || (await generateSequentialEmployeeId(Doctor, 'MS-DOC'));
    return Doctor.create({
      user: user._id,
      employeeId,
      department: departmentId,
      specialization: payload.specialization || 'General Medicine',
      licenseNumber: payload.licenseNumber || undefined,
      yearsOfExperience: payload.yearsOfExperience || 0,
      consultationFee: payload.consultationFee || 0,
      roomNumber: payload.roomNumber || '',
    });
  }

  const defaultDesignations = {
    [ROLES.NURSE]: 'Registered Nurse',
    [ROLES.RECEPTIONIST]: 'Front Desk Coordinator',
    [ROLES.DEPARTMENT_HEAD]: 'Head of Department',
    [ROLES.ADMINISTRATOR]: 'Hospital Administrator',
  };

  const staffPrefix = user.role === ROLES.NURSE ? 'MS-NUR' : 'MS-STF';
  const staffEmpId =
    payload.employeeId || (await generateSequentialEmployeeId(Staff, staffPrefix));

  return Staff.create({
    user: user._id,
    employeeId: staffEmpId,
    department: departmentId,
    designation: payload.designation || defaultDesignations[user.role] || 'Staff',
    assignedWard: payload.assignedWard || '',
    shiftPreference: payload.shiftPreference || 'ROTATIONAL',
  });
}

async function registerPatient(payload, req) {
  const existing = await User.findOne({ email: payload.email });
  if (existing) {
    await recordAuditLog({
      req,
      actorRole: ROLES.PATIENT,
      action: 'AUTH_REGISTER_FAILED',
      resourceType: 'User',
      status: 'FAILURE',
      metadata: { email: payload.email, reason: 'Email already registered' },
    });
    throw new ApiError(409, 'An account with this email already exists');
  }

  const passwordHash = await User.hashPassword(payload.password);
  const user = await User.create({
    fullName: payload.fullName,
    email: payload.email,
    passwordHash,
    phone: payload.phone || '',
    role: ROLES.PATIENT,
    lastLoginAt: new Date(),
  });

  let profile;
  try {
    profile = await createRoleProfileForUser(user, payload);
  } catch (err) {
    await User.deleteOne({ _id: user._id });
    throw err;
  }

  const token = signAccessToken(user);

  await recordAuditLog({
    req,
    actor: user._id,
    actorRole: user.role,
    action: 'AUTH_REGISTER',
    resourceType: 'User',
    resourceId: user._id,
    status: 'SUCCESS',
    metadata: { mrn: profile.mrn },
  });

  return {
    token,
    user: user.toJSON(),
    profile: profile.toJSON(),
    permissions: ROLE_PERMISSIONS[user.role] || [],
  };
}

async function loginUser({ email, password, role }, req) {
  const user = await User.findOne({ email }).select('+passwordHash');

  if (!user) {
    await recordAuditLog({
      req,
      actorRole: role || 'anonymous',
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'User',
      status: 'FAILURE',
      metadata: { email, reason: 'Account not found' },
    });
    throw new ApiError(401, 'Invalid email or password');
  }

  const passwordMatches = await user.comparePassword(password);
  if (!passwordMatches) {
    await recordAuditLog({
      req,
      actor: user._id,
      actorRole: user.role,
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'User',
      resourceId: user._id,
      status: 'FAILURE',
      metadata: { reason: 'Incorrect password' },
    });
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!user.isActive) {
    await recordAuditLog({
      req,
      actor: user._id,
      actorRole: user.role,
      action: 'AUTH_LOGIN_BLOCKED',
      resourceType: 'User',
      resourceId: user._id,
      status: 'FAILURE',
      metadata: { reason: 'Account deactivated' },
    });
    throw new ApiError(
      403,
      'This account has been deactivated. Contact a Hospital Administrator.'
    );
  }

  if (role && user.role !== role) {
    await recordAuditLog({
      req,
      actor: user._id,
      actorRole: user.role,
      action: 'AUTH_LOGIN_ROLE_MISMATCH',
      resourceType: 'User',
      resourceId: user._id,
      status: 'FAILURE',
      metadata: { requestedRole: role, actualRole: user.role },
    });
    throw new ApiError(
      403,
      `Your account is registered as "${user.role}", not "${role}". Please switch to the matching portal.`
    );
  }

  if (
    user.mustChangePassword &&
    user.tempCredentialExpiresAt &&
    new Date() > new Date(user.tempCredentialExpiresAt)
  ) {
    await recordAuditLog({
      req,
      actor: user._id,
      actorRole: user.role,
      action: 'AUTH_LOGIN_TEMP_EXPIRED',
      resourceType: 'User',
      resourceId: user._id,
      status: 'FAILURE',
      metadata: { reason: 'Temporary credential expired' },
    });
    throw new ApiError(
      403,
      'Your temporary onboarding password has expired. Please contact your Department Head or Administrator to issue a new credential.'
    );
  }

  user.lastLoginAt = new Date();
  await user.save();

  const profile = await loadRoleProfile(user);
  const token = signAccessToken(user);

  await recordAuditLog({
    req,
    actor: user._id,
    actorRole: user.role,
    action: 'AUTH_LOGIN',
    resourceType: 'User',
    resourceId: user._id,
    status: 'SUCCESS',
  });

  return {
    token,
    user: user.toJSON(),
    profile,
    permissions: ROLE_PERMISSIONS[user.role] || [],
  };
}

async function getCurrentSession(user) {
  const profile = await loadRoleProfile(user);
  return {
    user: user.toJSON(),
    profile,
    permissions: ROLE_PERMISSIONS[user.role] || [],
  };
}

async function updateCurrentProfile(user, updates, req) {
  if (updates.fullName !== undefined) user.fullName = updates.fullName;
  if (updates.phone !== undefined) user.phone = updates.phone;
  await user.save();

  if (user.role === ROLES.PATIENT) {
    const patientPatch = {};
    for (const key of [
      'gender',
      'bloodGroup',
      'address',
      'allergies',
      'chronicConditions',
      'emergencyContact',
    ]) {
      if (updates[key] !== undefined) patientPatch[key] = updates[key];
    }
    if (updates.dateOfBirth !== undefined) {
      patientPatch.dateOfBirth = updates.dateOfBirth
        ? new Date(updates.dateOfBirth)
        : null;
    }
    if (Object.keys(patientPatch).length > 0) {
      await Patient.findOneAndUpdate({ user: user._id }, patientPatch, {
        new: true,
        runValidators: true,
      });
    }
  } else if (user.role === ROLES.DOCTOR) {
    const doctorPatch = {};
    for (const key of [
      'specialization',
      'qualifications',
      'bio',
      'roomNumber',
      'isAvailableForBooking',
    ]) {
      if (updates[key] !== undefined) doctorPatch[key] = updates[key];
    }
    if (Object.keys(doctorPatch).length > 0) {
      await Doctor.findOneAndUpdate({ user: user._id }, doctorPatch, {
        new: true,
        runValidators: true,
      });
    }
  } else {
    const staffPatch = {};
    for (const key of ['assignedWard', 'shiftPreference']) {
      if (updates[key] !== undefined) staffPatch[key] = updates[key];
    }
    if (Object.keys(staffPatch).length > 0) {
      await Staff.findOneAndUpdate({ user: user._id }, staffPatch, {
        new: true,
        runValidators: true,
      });
    }
  }

  await recordAuditLog({
    req,
    actor: user._id,
    actorRole: user.role,
    action: 'PROFILE_UPDATED',
    resourceType: 'User',
    resourceId: user._id,
    status: 'SUCCESS',
    metadata: { updatedFields: Object.keys(updates) },
  });

  return getCurrentSession(user);
}

async function changeUserPassword(userId, { currentPassword, newPassword }, req) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const matches = await user.comparePassword(currentPassword);
  if (!matches) {
    await recordAuditLog({
      req,
      actor: user._id,
      actorRole: user.role,
      action: 'AUTH_PASSWORD_CHANGE_FAILED',
      resourceType: 'User',
      resourceId: user._id,
      status: 'FAILURE',
    });
    throw new ApiError(400, 'Current password is incorrect');
  }

  if (user.mustChangePassword && newPassword === currentPassword) {
    throw new ApiError(
      400,
      'New password must be different from your temporary password'
    );
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.mustChangePassword = false;
  user.onboardingStatus = 'COMPLETED';
  user.passwordChangedAt = new Date();
  if (user.tempCredentialIssuedAt && !user.tempCredentialUsedAt) {
    user.tempCredentialUsedAt = new Date();
  }
  user.tempCredentialExpiresAt = null;
  await user.save();

  await recordAuditLog({
    req,
    actor: user._id,
    actorRole: user.role,
    action: 'AUTH_PASSWORD_CHANGED',
    resourceType: 'User',
    resourceId: user._id,
    status: 'SUCCESS',
  });

  return getCurrentSession(user);
}

module.exports = {
  ROLE_PERMISSIONS,
  loadRoleProfile,
  createRoleProfileForUser,
  registerPatient,
  loginUser,
  getCurrentSession,
  updateCurrentProfile,
  changeUserPassword,
};
