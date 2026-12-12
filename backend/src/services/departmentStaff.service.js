const User = require('../models/User.model');
const Doctor = require('../models/Doctor.model');
const DoctorSchedule = require('../models/DoctorSchedule.model');
const Staff = require('../models/Staff.model');
const Shift = require('../models/Shift.model');
const Department = require('../models/Department.model');
const { NOTIFICATION_TYPES } = require('../models/Notification.model');
const { ROLES } = require('../config/roles');
const ApiError = require('../utils/ApiError');
const { toLocalDateString } = require('../utils/timeSlots');
const {
  generateTemporaryPassword,
  getTempCredentialExpiry,
  generateSequentialEmployeeId,
  runWithTransactionOrRollback,
} = require('../utils/tempCredentials');
const { recordAuditLog } = require('./audit.service');
const { createNotification } = require('./notifications.service');

const SHIFT_TIMES = {
  MORNING: { startTime: '07:00', endTime: '15:00' },
  EVENING: { startTime: '15:00', endTime: '23:00' },
  NIGHT: { startTime: '23:00', endTime: '07:00' },
  ROTATIONAL: { startTime: '09:00', endTime: '17:00' },
};

async function findAssignedDepartmentForHod(userId) {
  const staff = await Staff.findOne({ user: userId })
    .populate('department', 'name code floor description headOfDepartment isActive')
    .lean();

  if (staff?.department) {
    return staff.department;
  }

  return Department.findOne({ headOfDepartment: userId })
    .select('name code floor description headOfDepartment isActive')
    .lean();
}

async function resolveTargetDepartment(reqUser, requestedDepartmentId = null, { requireOnCreate = false } = {}) {
  if (reqUser.role === ROLES.DEPARTMENT_HEAD) {
    const hodDept = await findAssignedDepartmentForHod(reqUser._id);
    if (!hodDept) {
      throw new ApiError(
        403,
        'Your Department Head account is not assigned to a department. Contact a Hospital Administrator.'
      );
    }

    if (
      requestedDepartmentId &&
      String(requestedDepartmentId) !== String(hodDept._id)
    ) {
      throw new ApiError(
        403,
        'Access denied: Department Heads can only manage doctors and nurses within their assigned department.'
      );
    }
    return hodDept;
  }

  if (reqUser.role === ROLES.ADMINISTRATOR) {
    if (requestedDepartmentId) {
      const dept = await Department.findById(requestedDepartmentId).lean();
      if (!dept) throw new ApiError(404, 'Department not found');
      return dept;
    }
    if (requireOnCreate) {
      throw new ApiError(400, 'departmentId is required');
    }
    return null;
  }

  throw new ApiError(403, 'Insufficient permissions for department staff management');
}

function buildWeeklySlots({ workingDays, startTime, endTime, slotDurationMinutes }) {
  const activeSet = new Set(workingDays && workingDays.length ? workingDays : [1, 2, 3, 4, 5, 6]);
  return [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    isWorking: activeSet.has(dayOfWeek),
    startTime: startTime || '09:00',
    endTime: endTime || '17:00',
    breakStart: '13:00',
    breakEnd: '14:00',
    slotDurationMinutes: slotDurationMinutes || 15,
  }));
}

function sanitizeCredentialUser(userObj) {
  if (!userObj) return null;
  const { passwordHash, __v, ...rest } = userObj;
  void passwordHash;
  void __v;
  return {
    ...rest,
    mustChangePassword: Boolean(rest.mustChangePassword),
    onboardingStatus: rest.onboardingStatus || 'COMPLETED',
    isCredentialExpired: Boolean(
      rest.mustChangePassword &&
        rest.tempCredentialExpiresAt &&
        new Date() > new Date(rest.tempCredentialExpiresAt)
    ),
  };
}

async function listDepartmentStaff(query = {}, reqUser) {
  const dept = await resolveTargetDepartment(reqUser, query.departmentId, {
    requireOnCreate: false,
  });

  const deptFilter = dept ? { department: dept._id } : {};
  const todayStr = toLocalDateString(new Date());

  const [doctors, staffMembers, todayShifts] = await Promise.all([
    Doctor.find(deptFilter)
      .populate('user', '-passwordHash')
      .populate('department', 'name code floor')
      .sort({ createdAt: -1 })
      .lean(),
    Staff.find(deptFilter)
      .populate('user', '-passwordHash')
      .populate('department', 'name code floor')
      .sort({ createdAt: -1 })
      .lean(),
    Shift.find({
      ...(dept ? { department: dept._id } : {}),
      shiftDate: todayStr,
      status: { $in: ['SCHEDULED', 'ACTIVE'] },
    })
      .select('staffUser shiftType status assignedWard startTime endTime')
      .lean(),
  ]);

  const shiftByUserId = new Map(
    todayShifts.map((s) => [String(s.staffUser), s])
  );

  const doctorScheduleIds = doctors.map((d) => d._id);
  const schedules = doctorScheduleIds.length
    ? await DoctorSchedule.find({ doctor: { $in: doctorScheduleIds } })
        .select('doctor weeklySlots')
        .lean()
    : [];
  const scheduleByDocId = new Map(
    schedules.map((sc) => [String(sc.doctor), sc])
  );

  const doctorRows = doctors
    .filter((d) => d.user && d.user.role === ROLES.DOCTOR)
    .map((d) => {
      const u = sanitizeCredentialUser(d.user);
      const sc = scheduleByDocId.get(String(d._id));
      const workingDaysCount = (sc?.weeklySlots || []).filter((w) => w.isWorking).length;
      return {
        _id: u._id,
        userId: u._id,
        profileId: d._id,
        role: ROLES.DOCTOR,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        mustChangePassword: u.mustChangePassword,
        onboardingStatus: u.onboardingStatus,
        tempCredentialIssuedAt: u.tempCredentialIssuedAt,
        tempCredentialExpiresAt: u.tempCredentialExpiresAt,
        tempCredentialUsedAt: u.tempCredentialUsedAt,
        credentialResetCount: u.credentialResetCount || 0,
        isCredentialExpired: u.isCredentialExpired,
        department: d.department || dept || null,
        employeeId: d.employeeId,
        registrationNumber: d.licenseNumber || '',
        specialization: d.specialization,
        qualifications: d.qualifications || [],
        yearsOfExperience: d.yearsOfExperience || 0,
        consultationFee: d.consultationFee || 0,
        consultationDurationMinutes: d.consultationDurationMinutes || 15,
        roomNumber: d.roomNumber || '',
        isAvailableForBooking: Boolean(d.isAvailableForBooking),
        workingDaysCount,
        activeShift: shiftByUserId.get(String(u._id)) || null,
      };
    });

  const nurseRows = staffMembers
    .filter((s) => s.user && s.user.role === ROLES.NURSE)
    .map((s) => {
      const u = sanitizeCredentialUser(s.user);
      return {
        _id: u._id,
        userId: u._id,
        profileId: s._id,
        role: ROLES.NURSE,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
        createdAt: u.createdAt,
        mustChangePassword: u.mustChangePassword,
        onboardingStatus: u.onboardingStatus,
        tempCredentialIssuedAt: u.tempCredentialIssuedAt,
        tempCredentialExpiresAt: u.tempCredentialExpiresAt,
        tempCredentialUsedAt: u.tempCredentialUsedAt,
        credentialResetCount: u.credentialResetCount || 0,
        isCredentialExpired: u.isCredentialExpired,
        department: s.department || dept || null,
        employeeId: s.employeeId,
        registrationNumber: s.registrationNumber || '',
        designation: s.designation || 'Registered Nurse',
        qualifications: s.qualifications || [],
        yearsOfExperience: s.yearsOfExperience || 0,
        assignedWard: s.assignedWard || '',
        shiftPreference: s.shiftPreference || 'ROTATIONAL',
        employmentStatus: s.employmentStatus || 'ACTIVE',
        activeShift: shiftByUserId.get(String(u._id)) || null,
      };
    });

  const allCombined = [...doctorRows, ...nurseRows].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  const stats = {
    totalDoctors: doctorRows.length,
    totalNurses: nurseRows.length,
    totalStaff: allCombined.length,
    activeStaff: allCombined.filter((r) => r.isActive).length,
    inactiveStaff: allCombined.filter((r) => !r.isActive).length,
    pendingOnboarding: allCombined.filter((r) => r.onboardingStatus === 'PENDING').length,
    completedOnboarding: allCombined.filter((r) => r.onboardingStatus === 'COMPLETED').length,
    availableDoctors: doctorRows.filter((r) => r.isActive && r.isAvailableForBooking).length,
    nursesOnRoster: nurseRows.filter((r) => r.isActive && Boolean(r.activeShift)).length,
  };

  let filtered = allCombined;
  if (query.role) {
    filtered = filtered.filter((r) => r.role === query.role);
  }
  if (typeof query.isActive === 'boolean') {
    filtered = filtered.filter((r) => r.isActive === query.isActive);
  }
  if (query.onboardingStatus) {
    filtered = filtered.filter((r) => r.onboardingStatus === query.onboardingStatus);
  }
  if (query.search) {
    const q = query.search.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        (r.employeeId || '').toLowerCase().includes(q) ||
        (r.registrationNumber || '').toLowerCase().includes(q) ||
        (r.specialization || '').toLowerCase().includes(q) ||
        (r.assignedWard || '').toLowerCase().includes(q)
    );
  }

  const [nextDoctorEmployeeId, nextNurseEmployeeId] = await Promise.all([
    generateSequentialEmployeeId(Doctor, 'MS-DOC'),
    generateSequentialEmployeeId(Staff, 'MS-NUR'),
  ]);

  return {
    department: dept,
    stats,
    nextEmployeeIds: {
      doctor: nextDoctorEmployeeId,
      nurse: nextNurseEmployeeId,
    },
    items: filtered,
  };
}

async function onboardDoctor(payload, req) {
  const dept = await resolveTargetDepartment(req.user, payload.departmentId, {
    requireOnCreate: true,
  });

  const duplicateChecks = [
    User.findOne({ email: payload.email }).select('_id').lean(),
    Doctor.findOne({ licenseNumber: payload.licenseNumber }).select('_id').lean(),
  ];
  if (payload.employeeId) {
    duplicateChecks.push(
      Doctor.findOne({ employeeId: payload.employeeId }).select('_id').lean()
    );
  }

  const [dupEmail, dupLicense, dupEmpId] = await Promise.all(duplicateChecks);

  if (dupEmail) {
    throw new ApiError(409, `An account with email "${payload.email}" already exists`);
  }
  if (dupEmpId) {
    throw new ApiError(409, `Employee ID "${payload.employeeId}" is already assigned`);
  }
  if (dupLicense) {
    throw new ApiError(
      409,
      `Medical registration number "${payload.licenseNumber}" is already registered`
    );
  }

  const temporaryPassword = generateTemporaryPassword(12);
  const passwordHash = await User.hashPassword(temporaryPassword);
  const now = new Date();
  const expiresAt = getTempCredentialExpiry(72);

  let created;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    let createdUserId = null;
    let createdDoctorId = null;
    try {
      created = await runWithTransactionOrRollback(
        async (session) => {
          const opts = session ? { session } : {};
          const resolvedEmployeeId =
            payload.employeeId ||
            (await generateSequentialEmployeeId(Doctor, 'MS-DOC', session));

          const [userDoc] = await User.create(
            [
              {
                fullName: payload.fullName,
                email: payload.email,
                passwordHash,
                phone: payload.phone,
                role: ROLES.DOCTOR,
                isActive: true,
                mustChangePassword: true,
                onboardingStatus: 'PENDING',
                tempCredentialIssuedAt: now,
                tempCredentialExpiresAt: expiresAt,
                credentialResetCount: 0,
                createdBy: req.user._id,
              },
            ],
            opts
          );
          createdUserId = userDoc._id;

          const [doctorDoc] = await Doctor.create(
            [
              {
                user: userDoc._id,
                employeeId: resolvedEmployeeId,
                department: dept._id,
                specialization: payload.specialization,
                qualifications: payload.qualifications,
                licenseNumber: payload.licenseNumber,
                yearsOfExperience: payload.yearsOfExperience,
                consultationFee: payload.consultationFee,
                consultationDurationMinutes: payload.slotDurationMinutes,
                roomNumber: payload.roomNumber || '',
                bio: payload.bio || '',
                isAvailableForBooking: payload.isAvailableForBooking,
              },
            ],
            opts
          );
          createdDoctorId = doctorDoc._id;

          await DoctorSchedule.create(
            [
              {
                doctor: doctorDoc._id,
                weeklySlots: buildWeeklySlots(payload),
              },
            ],
            opts
          );

          return { user: userDoc.toJSON(), doctor: doctorDoc.toJSON() };
        },
        async () => {
          if (createdDoctorId) {
            await DoctorSchedule.deleteOne({ doctor: createdDoctorId }).catch(() => {});
            await Doctor.deleteOne({ _id: createdDoctorId }).catch(() => {});
          }
          if (createdUserId) {
            await User.deleteOne({ _id: createdUserId }).catch(() => {});
          }
        }
      );
      break;
    } catch (err) {
      if (
        !payload.employeeId &&
        err?.code === 11000 &&
        err?.keyPattern?.employeeId &&
        attempt < 4
      ) {
        continue;
      }
      throw err;
    }
  }

  await recordAuditLog({
    req,
    action: 'DOCTOR_ONBOARDED_BY_HOD',
    resourceType: 'Doctor',
    resourceId: created.doctor._id,
    status: 'SUCCESS',
    metadata: {
      departmentId: String(dept._id),
      departmentCode: dept.code,
      employeeId: created.doctor.employeeId,
      targetUserId: String(created.user._id),
    },
  });

  await createNotification({
    recipientUserId: created.user._id,
    type: NOTIFICATION_TYPES.SYSTEM_ALERT,
    title: `Onboarded to ${dept.name}`,
    message: `Welcome ${created.user.fullName}. Please update your temporary password on first sign-in to complete onboarding.`,
    relatedResourceType: 'Doctor',
    relatedResourceId: created.doctor._id,
  });

  return {
    user: created.user,
    profile: { ...created.doctor, department: dept },
    department: dept,
    initialCredentials: {
      fullName: created.user.fullName,
      role: ROLES.DOCTOR,
      email: created.user.email,
      employeeId: created.doctor.employeeId,
      departmentName: dept.name,
      temporaryPassword,
      expiresAt,
      mustChangePassword: true,
    },
  };
}

async function onboardNurse(payload, req) {
  const dept = await resolveTargetDepartment(req.user, payload.departmentId, {
    requireOnCreate: true,
  });

  const duplicateChecks = [
    User.findOne({ email: payload.email }).select('_id').lean(),
  ];
  if (payload.employeeId) {
    duplicateChecks.push(
      Staff.findOne({ employeeId: payload.employeeId }).select('_id').lean()
    );
  }
  if (payload.registrationNumber) {
    duplicateChecks.push(
      Staff.findOne({ registrationNumber: payload.registrationNumber })
        .select('_id')
        .lean()
    );
  }

  const resolvedResults = await Promise.all(duplicateChecks);
  const dupEmail = resolvedResults[0];
  const dupEmpId = payload.employeeId ? resolvedResults[1] : null;
  const dupReg = payload.registrationNumber
    ? resolvedResults[payload.employeeId ? 2 : 1]
    : null;

  if (dupEmail) {
    throw new ApiError(409, `An account with email "${payload.email}" already exists`);
  }
  if (dupEmpId) {
    throw new ApiError(409, `Employee ID "${payload.employeeId}" is already assigned`);
  }
  if (dupReg) {
    throw new ApiError(
      409,
      `Nursing registration number "${payload.registrationNumber}" is already registered`
    );
  }

  const temporaryPassword = generateTemporaryPassword(12);
  const passwordHash = await User.hashPassword(temporaryPassword);
  const now = new Date();
  const expiresAt = getTempCredentialExpiry(72);

  let created;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    let createdUserId = null;
    let createdStaffId = null;
    let createdShiftId = null;
    try {
      created = await runWithTransactionOrRollback(
        async (session) => {
          const opts = session ? { session } : {};
          const resolvedEmployeeId =
            payload.employeeId ||
            (await generateSequentialEmployeeId(Staff, 'MS-NUR', session));

          const [userDoc] = await User.create(
            [
              {
                fullName: payload.fullName,
                email: payload.email,
                passwordHash,
                phone: payload.phone,
                role: ROLES.NURSE,
                isActive: true,
                mustChangePassword: true,
                onboardingStatus: 'PENDING',
                tempCredentialIssuedAt: now,
                tempCredentialExpiresAt: expiresAt,
                credentialResetCount: 0,
                createdBy: req.user._id,
              },
            ],
            opts
          );
          createdUserId = userDoc._id;

          const [staffDoc] = await Staff.create(
            [
              {
                user: userDoc._id,
                employeeId: resolvedEmployeeId,
                department: dept._id,
                designation: payload.designation || 'Registered Nurse',
                registrationNumber: payload.registrationNumber || undefined,
                qualifications: payload.qualifications,
                yearsOfExperience: payload.yearsOfExperience,
                assignedWard: payload.assignedWard || '',
                shiftPreference: payload.shiftPreference || 'MORNING',
                employmentStatus: 'ACTIVE',
              },
            ],
            opts
          );
          createdStaffId = staffDoc._id;

          if (payload.createInitialShift) {
            const shiftPref = payload.shiftPreference || 'MORNING';
            const shiftType = shiftPref === 'ROTATIONAL' ? 'MORNING' : shiftPref;
            const times = SHIFT_TIMES[shiftType] || SHIFT_TIMES.MORNING;
            const [shiftDoc] = await Shift.create(
              [
                {
                  staffUser: userDoc._id,
                  department: dept._id,
                  shiftDate: toLocalDateString(now),
                  shiftType,
                  startTime: times.startTime,
                  endTime: times.endTime,
                  assignedWard: payload.assignedWard || '',
                  status: 'SCHEDULED',
                  notes: 'Initial onboarding shift',
                },
              ],
              opts
            );
            createdShiftId = shiftDoc._id;
          }

          return { user: userDoc.toJSON(), staff: staffDoc.toJSON() };
        },
        async () => {
          if (createdShiftId) {
            await Shift.deleteOne({ _id: createdShiftId }).catch(() => {});
          }
          if (createdStaffId) {
            await Staff.deleteOne({ _id: createdStaffId }).catch(() => {});
          }
          if (createdUserId) {
            await User.deleteOne({ _id: createdUserId }).catch(() => {});
          }
        }
      );
      break;
    } catch (err) {
      if (
        !payload.employeeId &&
        err?.code === 11000 &&
        err?.keyPattern?.employeeId &&
        attempt < 4
      ) {
        continue;
      }
      throw err;
    }
  }

  await recordAuditLog({
    req,
    action: 'NURSE_ONBOARDED_BY_HOD',
    resourceType: 'Staff',
    resourceId: created.staff._id,
    status: 'SUCCESS',
    metadata: {
      departmentId: String(dept._id),
      departmentCode: dept.code,
      employeeId: created.staff.employeeId,
      targetUserId: String(created.user._id),
    },
  });

  await createNotification({
    recipientUserId: created.user._id,
    type: NOTIFICATION_TYPES.SYSTEM_ALERT,
    title: `Onboarded to ${dept.name}`,
    message: `Welcome ${created.user.fullName}. Please update your temporary password on first sign-in to complete onboarding.`,
    relatedResourceType: 'Staff',
    relatedResourceId: created.staff._id,
  });

  return {
    user: created.user,
    profile: { ...created.staff, department: dept },
    department: dept,
    initialCredentials: {
      fullName: created.user.fullName,
      role: ROLES.NURSE,
      email: created.user.email,
      employeeId: created.staff.employeeId,
      departmentName: dept.name,
      temporaryPassword,
      expiresAt,
      mustChangePassword: true,
    },
  };
}

async function verifyTargetStaffOwnership(targetUserId, reqUser) {
  const user = await User.findById(targetUserId);
  if (!user) {
    throw new ApiError(404, 'Staff user not found');
  }

  if (![ROLES.DOCTOR, ROLES.NURSE].includes(user.role)) {
    throw new ApiError(
      403,
      'Only Doctor and Nurse accounts can be managed through department onboarding'
    );
  }

  const profile =
    user.role === ROLES.DOCTOR
      ? await Doctor.findOne({ user: user._id }).populate('department', 'name code floor')
      : await Staff.findOne({ user: user._id }).populate('department', 'name code floor');

  if (!profile) {
    throw new ApiError(404, 'Linked doctor or nurse profile not found');
  }

  if (reqUser.role === ROLES.DEPARTMENT_HEAD) {
    const hodDept = await findAssignedDepartmentForHod(reqUser._id);
    if (!hodDept) {
      throw new ApiError(403, 'Your Department Head account has no assigned department');
    }
    const targetDeptId = profile.department?._id || profile.department;
    if (!targetDeptId || String(targetDeptId) !== String(hodDept._id)) {
      throw new ApiError(
        403,
        'Access denied: cannot manage staff belonging to another department'
      );
    }
  } else if (reqUser.role !== ROLES.ADMINISTRATOR) {
    throw new ApiError(403, 'Insufficient permissions');
  }

  return { user, profile };
}

async function resetStaffCredentials(targetUserId, req) {
  const { user, profile } = await verifyTargetStaffOwnership(targetUserId, req.user);

  const temporaryPassword = generateTemporaryPassword(12);
  const passwordHash = await User.hashPassword(temporaryPassword);
  const now = new Date();
  const expiresAt = getTempCredentialExpiry(72);

  user.passwordHash = passwordHash;
  user.mustChangePassword = true;
  user.onboardingStatus = 'PENDING';
  user.tempCredentialIssuedAt = now;
  user.tempCredentialExpiresAt = expiresAt;
  user.tempCredentialUsedAt = null;
  user.credentialResetCount = (user.credentialResetCount || 0) + 1;
  await user.save();

  await recordAuditLog({
    req,
    action: 'STAFF_CREDENTIALS_RESET',
    resourceType: 'User',
    resourceId: user._id,
    status: 'SUCCESS',
    metadata: {
      role: user.role,
      departmentId: String(profile.department?._id || profile.department),
      resetCount: user.credentialResetCount,
    },
  });

  await createNotification({
    recipientUserId: user._id,
    type: NOTIFICATION_TYPES.SYSTEM_ALERT,
    title: 'Login Credentials Reset',
    message:
      'Your department lead issued a new temporary password. Change it on next sign-in.',
    relatedResourceType: 'User',
    relatedResourceId: user._id,
  });

  return {
    user: user.toJSON(),
    initialCredentials: {
      fullName: user.fullName,
      role: user.role,
      email: user.email,
      employeeId: profile.employeeId,
      departmentName: profile.department?.name || '',
      temporaryPassword,
      expiresAt,
      mustChangePassword: true,
    },
  };
}

async function updateDepartmentStaffStatus(targetUserId, { isActive, reason }, req) {
  const { user, profile } = await verifyTargetStaffOwnership(targetUserId, req.user);

  user.isActive = isActive;
  await user.save();

  if (user.role === ROLES.DOCTOR) {
    profile.isAvailableForBooking = isActive;
    await profile.save();
  } else {
    profile.employmentStatus = isActive ? 'ACTIVE' : 'INACTIVE';
    await profile.save();
  }

  await recordAuditLog({
    req,
    action: isActive ? 'DEPARTMENT_STAFF_ACTIVATED' : 'DEPARTMENT_STAFF_DEACTIVATED',
    resourceType: 'User',
    resourceId: user._id,
    status: 'SUCCESS',
    metadata: {
      role: user.role,
      departmentId: String(profile.department?._id || profile.department),
      reason,
    },
  });

  return {
    user: user.toJSON(),
    profile: profile.toJSON(),
  };
}

async function updateDepartmentStaffProfile(targetUserId, payload, req) {
  const { user, profile } = await verifyTargetStaffOwnership(targetUserId, req.user);

  if (payload.fullName !== undefined) user.fullName = payload.fullName;
  if (payload.phone !== undefined) user.phone = payload.phone;
  await user.save();

  if (user.role === ROLES.DOCTOR) {
    for (const key of [
      'specialization',
      'qualifications',
      'yearsOfExperience',
      'consultationFee',
      'roomNumber',
      'isAvailableForBooking',
    ]) {
      if (payload[key] !== undefined) profile[key] = payload[key];
    }
  } else {
    if (payload.registrationNumber !== undefined) {
      if (payload.registrationNumber) {
        const dup = await Staff.findOne({
          registrationNumber: payload.registrationNumber,
          _id: { $ne: profile._id },
        })
          .select('_id')
          .lean();
        if (dup) {
          throw new ApiError(
            409,
            `Nursing registration number "${payload.registrationNumber}" is already in use`
          );
        }
        profile.registrationNumber = payload.registrationNumber;
      } else {
        profile.registrationNumber = undefined;
      }
    }
    for (const key of [
      'designation',
      'qualifications',
      'yearsOfExperience',
      'assignedWard',
      'shiftPreference',
    ]) {
      if (payload[key] !== undefined) profile[key] = payload[key];
    }
  }
  await profile.save();

  await recordAuditLog({
    req,
    action: 'DEPARTMENT_STAFF_UPDATED',
    resourceType: 'User',
    resourceId: user._id,
    status: 'SUCCESS',
    metadata: { updatedFields: Object.keys(payload), role: user.role },
  });

  return {
    user: user.toJSON(),
    profile: profile.toJSON(),
  };
}

module.exports = {
  listDepartmentStaff,
  onboardDoctor,
  onboardNurse,
  resetStaffCredentials,
  updateDepartmentStaffStatus,
  updateDepartmentStaffProfile,
};
