const Bed = require('../models/Bed.model');
const { BED_STATUSES } = require('../models/Bed.model');
const Admission = require('../models/Admission.model');
const Shift = require('../models/Shift.model');
const OperationTheatre = require('../models/OperationTheatre.model');
const Appointment = require('../models/Appointment.model');
const QueueToken = require('../models/QueueToken.model');
const Department = require('../models/Department.model');
const Patient = require('../models/Patient.model');
const Doctor = require('../models/Doctor.model');
const Staff = require('../models/Staff.model');
const User = require('../models/User.model');
const { ROLES } = require('../config/roles');
const ApiError = require('../utils/ApiError');
const { toLocalDateString } = require('../utils/timeSlots');
const { DEMO_INR_TARIFFS, computeInvoiceBreakdown } = require('../utils/currency');
const { recordAuditLog } = require('./audit.service');
const { safeBroadcast } = require('../socket');

function emitOperationsUpdate(topic, payload = {}) {
  safeBroadcast('operations:updated', { topic, ...payload });
}

// ==========================================
// BEDS & WARDS
// ==========================================

async function listBeds(query = {}) {
  const filter = {};
  if (query.departmentId) filter.department = query.departmentId;
  if (query.wardName) {
    filter.wardName = { $regex: query.wardName, $options: 'i' };
  }
  if (query.status) filter.status = query.status;
  if (query.bedType) filter.bedType = query.bedType;

  return Bed.find(filter)
    .populate('department', 'name code floor')
    .populate({
      path: 'currentAdmission',
      select: 'admissionNumber patient admittingDoctor admittedAt reasonForAdmission',
      populate: [
        {
          path: 'patient',
          select: 'mrn walkInName gender bloodGroup user',
          populate: { path: 'user', select: 'fullName phone' },
        },
        {
          path: 'admittingDoctor',
          select: 'specialization user',
          populate: { path: 'user', select: 'fullName' },
        },
      ],
    })
    .sort({ wardName: 1, bedNumber: 1 })
    .lean();
}

async function createBed(payload, req) {
  const dept = await Department.findById(payload.departmentId);
  if (!dept) throw new ApiError(404, 'Department not found');

  const bed = await Bed.create({
    bedNumber: payload.bedNumber.toUpperCase(),
    wardName: payload.wardName,
    department: dept._id,
    bedType: payload.bedType,
    floor: payload.floor || dept.floor || '',
    notes: payload.notes || '',
  });

  await recordAuditLog({
    req,
    action: 'BED_CREATED',
    resourceType: 'Bed',
    resourceId: bed._id,
    status: 'SUCCESS',
    metadata: { bedNumber: bed.bedNumber, wardName: bed.wardName },
  });

  emitOperationsUpdate('beds');
  return bed.toJSON();
}

async function updateBedStatus(bedId, payload, req) {
  const bed = await Bed.findById(bedId);
  if (!bed) throw new ApiError(404, 'Bed not found');

  if (bed.status === BED_STATUSES.OCCUPIED || bed.currentAdmission) {
    throw new ApiError(
      409,
      'Cannot manually change status of an occupied bed. Transfer or discharge the admitted patient first.'
    );
  }

  bed.status = payload.status;
  if (payload.notes !== undefined) bed.notes = payload.notes;
  await bed.save();

  await recordAuditLog({
    req,
    action: 'BED_STATUS_UPDATED',
    resourceType: 'Bed',
    resourceId: bed._id,
    status: 'SUCCESS',
    metadata: { bedNumber: bed.bedNumber, status: bed.status },
  });

  emitOperationsUpdate('beds');
  return Bed.findById(bed._id).populate('department', 'name code floor').lean();
}

// ==========================================
// INPATIENT ADMISSIONS, TRANSFERS & TASKS
// ==========================================

function populateAdmissionQuery(query) {
  return query
    .populate({
      path: 'patient',
      select: 'mrn walkInName walkInPhone gender bloodGroup user',
      populate: { path: 'user', select: 'fullName email phone' },
    })
    .populate({
      path: 'admittingDoctor',
      select: 'specialization employeeId user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate('department', 'name code floor')
    .populate('bed', 'bedNumber wardName bedType floor status');
}

async function listAdmissions(query = {}) {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.departmentId) filter.department = query.departmentId;
  if (query.wardName) {
    filter.wardName = { $regex: query.wardName, $options: 'i' };
  }

  return populateAdmissionQuery(
    Admission.find(filter).sort({ admittedAt: -1 })
  ).lean();
}

async function admitPatient(payload, req) {
  const [patient, doctor] = await Promise.all([
    Patient.findById(payload.patientId),
    Doctor.findById(payload.doctorId),
  ]);
  if (!patient) throw new ApiError(404, 'Patient not found');
  if (!doctor) throw new ApiError(404, 'Admitting doctor not found');

  const claimedBed = await Bed.findOneAndUpdate(
    {
      _id: payload.bedId,
      status: { $in: [BED_STATUSES.AVAILABLE, BED_STATUSES.RESERVED] },
      currentAdmission: null,
    },
    { $set: { status: BED_STATUSES.OCCUPIED } },
    { new: true }
  );

  if (!claimedBed) {
    throw new ApiError(
      409,
      'Selected bed is not available for admission'
    );
  }

  const dailyRate =
    DEMO_INR_TARIFFS.wardsPerDay[claimedBed.bedType] ||
    DEMO_INR_TARIFFS.wardsPerDay.GENERAL;
  const admBreakdown = computeInvoiceBreakdown({
    lineItems: [
      {
        description: `${claimedBed.wardName} (${claimedBed.bedType}) — Daily Ward Tariff`,
        category: 'WARD',
        quantity: 1,
        unitPrice: dailyRate,
      },
    ],
  });

  let admission;
  try {
    admission = await Admission.create({
      patient: patient._id,
      admittingDoctor: doctor._id,
      department: claimedBed.department,
      bed: claimedBed._id,
      wardName: claimedBed.wardName,
      admissionType: payload.admissionType,
      reasonForAdmission: payload.reasonForAdmission,
      status: 'ADMITTED',
      admittedAt: new Date(),
      billing: {
        currency: 'INR',
        dailyWardRate: dailyRate,
        daysBilled: 1,
        subtotal: admBreakdown.subtotal,
        discountAmount: 0,
        taxPercent: 0,
        taxAmount: 0,
        totalAmount: admBreakdown.totalAmount,
        paidAmount: 0,
        paymentStatus: 'PENDING',
        lineItems: admBreakdown.lineItems,
      },
    });
  } catch (err) {
    await Bed.updateOne(
      { _id: claimedBed._id },
      { $set: { status: BED_STATUSES.AVAILABLE, currentAdmission: null } }
    );
    if (err && err.code === 11000) {
      throw new ApiError(
        409,
        'This patient already has an active inpatient admission'
      );
    }
    throw err;
  }

  claimedBed.currentAdmission = admission._id;
  await claimedBed.save();

  await recordAuditLog({
    req,
    action: 'PATIENT_ADMITTED',
    resourceType: 'Admission',
    resourceId: admission._id,
    status: 'SUCCESS',
    metadata: {
      admissionNumber: admission.admissionNumber,
      bedNumber: claimedBed.bedNumber,
    },
  });

  emitOperationsUpdate('admissions');
  return populateAdmissionQuery(Admission.findById(admission._id)).lean();
}

async function transferAdmission(admissionId, payload, req) {
  const admission = await Admission.findById(admissionId);
  if (!admission || admission.status !== 'ADMITTED') {
    throw new ApiError(404, 'Active admission not found');
  }

  if (String(admission.bed) === String(payload.targetBedId)) {
    throw new ApiError(400, 'Target bed must be different from current bed');
  }

  const targetBed = await Bed.findOneAndUpdate(
    {
      _id: payload.targetBedId,
      status: BED_STATUSES.AVAILABLE,
      currentAdmission: null,
    },
    {
      $set: {
        status: BED_STATUSES.OCCUPIED,
        currentAdmission: admission._id,
      },
    },
    { new: true }
  );

  if (!targetBed) {
    throw new ApiError(409, 'Target bed is not available for transfer');
  }

  const oldBed = await Bed.findByIdAndUpdate(
    admission.bed,
    { $set: { status: BED_STATUSES.CLEANING, currentAdmission: null } },
    { new: false }
  );

  admission.transferHistory.push({
    fromBedNumber: oldBed?.bedNumber || 'UNKNOWN',
    toBedNumber: targetBed.bedNumber,
    fromWard: admission.wardName,
    toWard: targetBed.wardName,
    transferredBy: req.user._id,
    transferredAt: new Date(),
    reason: payload.reason || 'Clinical transfer',
  });

  admission.bed = targetBed._id;
  admission.department = targetBed.department;
  admission.wardName = targetBed.wardName;
  await admission.save();

  await recordAuditLog({
    req,
    action: 'PATIENT_TRANSFERRED',
    resourceType: 'Admission',
    resourceId: admission._id,
    status: 'SUCCESS',
    metadata: {
      fromBed: oldBed?.bedNumber,
      toBed: targetBed.bedNumber,
    },
  });

  emitOperationsUpdate('admissions');
  return populateAdmissionQuery(Admission.findById(admission._id)).lean();
}

async function dischargeAdmission(admissionId, payload, req) {
  const admission = await Admission.findById(admissionId);
  if (!admission || admission.status !== 'ADMITTED') {
    throw new ApiError(404, 'Active admission not found');
  }

  admission.status = 'DISCHARGED';
  admission.dischargedAt = new Date();
  admission.dischargeNotes = payload.dischargeNotes || '';

  const stayDays = Math.max(
    1,
    Math.ceil(
      (admission.dischargedAt.getTime() - new Date(admission.admittedAt).getTime()) /
        (24 * 60 * 60 * 1000)
    )
  );
  const dailyRate =
    admission.billing?.dailyWardRate || DEMO_INR_TARIFFS.wardsPerDay.GENERAL;
  const dischargeBreakdown = computeInvoiceBreakdown({
    lineItems: [
      {
        description: `${admission.wardName || 'Ward'} Inpatient Stay (${stayDays} day${stayDays === 1 ? '' : 's'})`,
        category: 'WARD',
        quantity: stayDays,
        unitPrice: dailyRate,
      },
    ],
    discountAmount: admission.billing?.discountAmount || 0,
    taxPercent: admission.billing?.taxPercent || 0,
    paidAmount: admission.billing?.paidAmount || 0,
    paymentStatus: admission.billing?.paymentStatus || 'PENDING',
  });
  admission.billing.currency = 'INR';
  admission.billing.daysBilled = stayDays;
  admission.billing.lineItems = dischargeBreakdown.lineItems;
  admission.billing.subtotal = dischargeBreakdown.subtotal;
  admission.billing.taxAmount = dischargeBreakdown.taxAmount;
  admission.billing.totalAmount = dischargeBreakdown.totalAmount;
  admission.billing.paidAmount = dischargeBreakdown.paidAmount;
  admission.billing.paymentStatus = dischargeBreakdown.paymentStatus;

  await admission.save();

  await Bed.updateOne(
    { _id: admission.bed },
    { $set: { status: BED_STATUSES.CLEANING, currentAdmission: null } }
  );

  await recordAuditLog({
    req,
    action: 'PATIENT_DISCHARGED',
    resourceType: 'Admission',
    resourceId: admission._id,
    status: 'SUCCESS',
    metadata: { admissionNumber: admission.admissionNumber },
  });

  emitOperationsUpdate('admissions');
  return populateAdmissionQuery(Admission.findById(admission._id)).lean();
}

async function addNursingTask(admissionId, payload, req) {
  const admission = await Admission.findById(admissionId);
  if (!admission || admission.status !== 'ADMITTED') {
    throw new ApiError(404, 'Active admission not found');
  }

  admission.nursingTasks.push({
    title: payload.title,
    priority: payload.priority,
    dueTime: payload.dueTime || '',
    status: 'PENDING',
    createdBy: req.user._id,
  });
  await admission.save();

  emitOperationsUpdate('tasks');
  return populateAdmissionQuery(Admission.findById(admission._id)).lean();
}

async function updateNursingTask(admissionId, taskId, payload, req) {
  const admission = await Admission.findById(admissionId);
  if (!admission) {
    throw new ApiError(404, 'Admission not found');
  }

  const task = admission.nursingTasks.id(taskId);
  if (!task) {
    throw new ApiError(404, 'Nursing task not found');
  }

  task.status = payload.status;
  if (payload.status === 'DONE') {
    task.completedBy = req.user._id;
    task.completedAt = new Date();
  } else {
    task.completedBy = null;
    task.completedAt = null;
  }

  await admission.save();
  emitOperationsUpdate('tasks');
  return populateAdmissionQuery(Admission.findById(admission._id)).lean();
}

// ==========================================
// WORKFORCE & SHIFTS
// ==========================================

const SHIFT_DEFAULT_HOURS = {
  MORNING: { startTime: '07:00', endTime: '15:00' },
  EVENING: { startTime: '15:00', endTime: '23:00' },
  NIGHT: { startTime: '23:00', endTime: '07:00' },
};

async function listShifts(query = {}, user) {
  const filter = {};
  if (query.date) filter.shiftDate = query.date;
  if (query.departmentId) filter.department = query.departmentId;
  if (query.status) filter.status = query.status;

  if (
    query.mine === 'true' ||
    [ROLES.NURSE, ROLES.DOCTOR].includes(user.role)
  ) {
    filter.staffUser = user._id;
  }

  return Shift.find(filter)
    .populate('staffUser', 'fullName email role')
    .populate('department', 'name code')
    .sort({ shiftDate: -1, startTime: 1 })
    .lean();
}

async function createShift(payload, req) {
  const [staffUser, dept] = await Promise.all([
    User.findById(payload.staffUserId),
    Department.findById(payload.departmentId),
  ]);
  if (!staffUser || !staffUser.isActive) {
    throw new ApiError(404, 'Staff user not found or inactive');
  }
  if (!dept) throw new ApiError(404, 'Department not found');

  const defaults = SHIFT_DEFAULT_HOURS[payload.shiftType];
  let shift;
  try {
    shift = await Shift.create({
      staffUser: staffUser._id,
      department: dept._id,
      shiftDate: payload.shiftDate,
      shiftType: payload.shiftType,
      startTime: payload.startTime || defaults.startTime,
      endTime: payload.endTime || defaults.endTime,
      assignedWard: payload.assignedWard || '',
      notes: payload.notes || '',
    });
  } catch (err) {
    if (err && err.code === 11000) {
      throw new ApiError(
        409,
        'Staff member already has this shift assigned on the selected date'
      );
    }
    throw err;
  }

  await recordAuditLog({
    req,
    action: 'SHIFT_ASSIGNED',
    resourceType: 'Shift',
    resourceId: shift._id,
    status: 'SUCCESS',
    metadata: {
      staffEmail: staffUser.email,
      shiftDate: shift.shiftDate,
      shiftType: shift.shiftType,
    },
  });

  emitOperationsUpdate('shifts');
  return Shift.findById(shift._id)
    .populate('staffUser', 'fullName email role')
    .populate('department', 'name code')
    .lean();
}

async function updateShiftStatus(shiftId, payload, req) {
  const shift = await Shift.findByIdAndUpdate(
    shiftId,
    { $set: { status: payload.status } },
    { new: true }
  )
    .populate('staffUser', 'fullName email role')
    .populate('department', 'name code')
    .lean();

  if (!shift) throw new ApiError(404, 'Shift not found');

  await recordAuditLog({
    req,
    action: 'SHIFT_STATUS_UPDATED',
    resourceType: 'Shift',
    resourceId: shift._id,
    status: 'SUCCESS',
    metadata: { status: payload.status },
  });

  emitOperationsUpdate('shifts');
  return shift;
}

// ==========================================
// OPERATION THEATRES
// ==========================================

async function listOperationTheatres() {
  return OperationTheatre.find()
    .populate('department', 'name code floor')
    .populate({
      path: 'scheduledSurgeries.surgeon',
      select: 'specialization user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate({
      path: 'scheduledSurgeries.patient',
      select: 'mrn walkInName user',
      populate: { path: 'user', select: 'fullName' },
    })
    .sort({ theatreCode: 1 })
    .lean();
}

async function createOperationTheatre(payload, req) {
  const ot = await OperationTheatre.create({
    theatreCode: payload.theatreCode.toUpperCase(),
    name: payload.name,
    department: payload.departmentId || null,
    floor: payload.floor || '',
  });

  await recordAuditLog({
    req,
    action: 'OT_CREATED',
    resourceType: 'OperationTheatre',
    resourceId: ot._id,
    status: 'SUCCESS',
    metadata: { theatreCode: ot.theatreCode },
  });

  emitOperationsUpdate('theatres');
  return ot.toJSON();
}

async function updateOperationTheatreStatus(otId, payload, req) {
  const ot = await OperationTheatre.findById(otId);
  if (!ot) throw new ApiError(404, 'Operation theatre not found');

  ot.status = payload.status;
  ot.activeProcedureName =
    payload.status === 'IN_SURGERY' ? payload.activeProcedureName || '' : '';
  await ot.save();

  await recordAuditLog({
    req,
    action: 'OT_STATUS_UPDATED',
    resourceType: 'OperationTheatre',
    resourceId: ot._id,
    status: 'SUCCESS',
    metadata: { theatreCode: ot.theatreCode, status: ot.status },
  });

  emitOperationsUpdate('theatres');
  return listOperationTheatres().then((list) =>
    list.find((item) => String(item._id) === String(ot._id))
  );
}

async function scheduleSurgery(otId, payload, req) {
  const [ot, surgeon, patient] = await Promise.all([
    OperationTheatre.findById(otId),
    Doctor.findById(payload.surgeonId),
    Patient.findById(payload.patientId),
  ]);
  if (!ot) throw new ApiError(404, 'Operation theatre not found');
  if (!surgeon) throw new ApiError(404, 'Surgeon not found');
  if (!patient) throw new ApiError(404, 'Patient not found');

  ot.scheduledSurgeries.push({
    procedureName: payload.procedureName,
    surgeon: surgeon._id,
    patient: patient._id,
    scheduledDate: payload.scheduledDate,
    startTime: payload.startTime,
    endTime: payload.endTime,
    status: 'SCHEDULED',
  });
  await ot.save();

  await recordAuditLog({
    req,
    action: 'SURGERY_SCHEDULED',
    resourceType: 'OperationTheatre',
    resourceId: ot._id,
    status: 'SUCCESS',
    metadata: {
      theatreCode: ot.theatreCode,
      procedureName: payload.procedureName,
    },
  });

  emitOperationsUpdate('theatres');
  return listOperationTheatres().then((list) =>
    list.find((item) => String(item._id) === String(ot._id))
  );
}

// ==========================================
// ADMINISTRATOR & DEPARTMENT HEAD COMMAND CENTER
// ==========================================

async function getCommandCenterData(user) {
  const todayStr = toLocalDateString(new Date());

  const [
    departments,
    beds,
    todaysAppointments,
    todaysQueueTokens,
    todaysShifts,
    activeStaffProfiles,
    activeDoctors,
    theatres,
    admittedCount,
  ] = await Promise.all([
    Department.find({ isActive: true }).sort({ name: 1 }).lean(),
    Bed.find().populate('department', 'name code').lean(),
    Appointment.find({ scheduledDate: todayStr }).lean(),
    QueueToken.find({ queueDate: todayStr }).lean(),
    Shift.find({ shiftDate: todayStr }).populate('staffUser', 'fullName role').lean(),
    Staff.find({ employmentStatus: 'ACTIVE' }).populate('user', 'role isActive').lean(),
    Doctor.find().populate('user', 'isActive').lean(),
    OperationTheatre.find().populate('department', 'name code').lean(),
    Admission.countDocuments({ status: 'ADMITTED' }),
  ]);

  const totalBeds = beds.length;
  const occupiedBeds = beds.filter((b) => b.status === 'OCCUPIED').length;
  const availableBeds = beds.filter((b) => b.status === 'AVAILABLE').length;
  const cleaningBeds = beds.filter((b) => b.status === 'CLEANING').length;
  const maintenanceBeds = beds.filter((b) => b.status === 'MAINTENANCE').length;
  const occupancyRatePercent = totalBeds
    ? Math.round((occupiedBeds / totalBeds) * 100)
    : 0;

  const waitingTokens = todaysQueueTokens.filter((t) =>
    ['WAITING', 'CALLED'].includes(t.status)
  );
  const averageWaitingTimeMinutes = waitingTokens.length
    ? Math.round(
        waitingTokens.reduce(
          (sum, t) => sum + (t.estimatedWaitMinutes || 0),
          0
        ) / waitingTokens.length
      )
    : 0;

  const activeDoctorsCount = activeDoctors.filter((d) => d.user?.isActive).length;
  const activeStaffCount = activeStaffProfiles.filter(
    (s) => s.user?.isActive
  ).length;
  const onShiftTodayCount = todaysShifts.filter((s) =>
    ['SCHEDULED', 'ACTIVE'].includes(s.status)
  ).length;

  // Bed occupancy by department & type
  const bedByDeptMap = new Map();
  const bedByTypeMap = new Map();

  for (const dept of departments) {
    bedByDeptMap.set(String(dept._id), {
      departmentId: String(dept._id),
      department: dept.name,
      code: dept.code,
      totalBeds: 0,
      occupiedBeds: 0,
      availableBeds: 0,
      appointmentsToday: 0,
      waitingQueue: 0,
      waitMinutesSum: 0,
      waitTokensCount: 0,
      avgWaitMinutes: 0,
      doctorsCount: 0,
      nursesCount: 0,
    });
  }

  for (const bed of beds) {
    const dKey = String(bed.department?._id || bed.department);
    const entry = bedByDeptMap.get(dKey);
    if (entry) {
      entry.totalBeds += 1;
      if (bed.status === 'OCCUPIED') entry.occupiedBeds += 1;
      if (bed.status === 'AVAILABLE') entry.availableBeds += 1;
    }

    const tEntry = bedByTypeMap.get(bed.bedType) || {
      bedType: bed.bedType,
      total: 0,
      occupied: 0,
      available: 0,
    };
    tEntry.total += 1;
    if (bed.status === 'OCCUPIED') tEntry.occupied += 1;
    if (bed.status === 'AVAILABLE') tEntry.available += 1;
    bedByTypeMap.set(bed.bedType, tEntry);
  }

  for (const apt of todaysAppointments) {
    const entry = bedByDeptMap.get(String(apt.department));
    if (entry && apt.status !== 'CANCELLED') {
      entry.appointmentsToday += 1;
    }
  }

  for (const tok of waitingTokens) {
    const entry = bedByDeptMap.get(String(tok.department));
    if (entry) {
      entry.waitingQueue += 1;
      entry.waitMinutesSum += Number(tok.estimatedWaitMinutes || 0);
      entry.waitTokensCount += 1;
    }
  }

  for (const doc of activeDoctors) {
    if (!doc.user?.isActive || !doc.department) continue;
    const entry = bedByDeptMap.get(String(doc.department));
    if (entry) entry.doctorsCount += 1;
  }

  for (const staff of activeStaffProfiles) {
    if (!staff.user?.isActive || !staff.department) continue;
    if (staff.user.role === ROLES.NURSE) {
      const entry = bedByDeptMap.get(String(staff.department));
      if (entry) entry.nursesCount += 1;
    }
  }

  const departmentWorkload = Array.from(bedByDeptMap.values()).map((row) => ({
    departmentId: row.departmentId,
    department: row.department,
    code: row.code,
    totalBeds: row.totalBeds,
    occupiedBeds: row.occupiedBeds,
    availableBeds: row.availableBeds,
    appointmentsToday: row.appointmentsToday,
    waitingQueue: row.waitingQueue,
    avgWaitMinutes: row.waitTokensCount
      ? Math.round(row.waitMinutesSum / row.waitTokensCount)
      : 0,
    doctorsCount: row.doctorsCount,
    nursesCount: row.nursesCount,
  }));

  // Compute real operational alerts from live DB state
  const criticalAlerts = [];
  if (occupancyRatePercent >= 85 && totalBeds > 0) {
    criticalAlerts.push({
      severity: 'HIGH',
      title: 'High Hospital Bed Occupancy',
      detail: `${occupiedBeds} of ${totalBeds} beds occupied (${occupancyRatePercent}%).`,
    });
  }
  for (const deptRow of departmentWorkload) {
    if (
      deptRow.totalBeds > 0 &&
      deptRow.occupiedBeds / deptRow.totalBeds >= 0.85
    ) {
      criticalAlerts.push({
        severity: 'MEDIUM',
        title: `${deptRow.department} Ward Near Capacity`,
        detail: `${deptRow.occupiedBeds}/${deptRow.totalBeds} beds occupied.`,
      });
    }
  }
  const urgentWaiting = waitingTokens.filter((t) => t.priority === 'URGENT');
  if (urgentWaiting.length > 0) {
    criticalAlerts.push({
      severity: 'HIGH',
      title: 'Urgent Outpatient Queue Tokens',
      detail: `${urgentWaiting.length} urgent patient(s) currently awaiting consultation.`,
    });
  }
  if (maintenanceBeds > 0) {
    criticalAlerts.push({
      severity: 'LOW',
      title: 'Beds in Maintenance',
      detail: `${maintenanceBeds} bed(s) currently offline for maintenance.`,
    });
  }

  const otSummary = {
    total: theatres.length,
    available: theatres.filter((t) => t.status === 'AVAILABLE').length,
    inSurgery: theatres.filter((t) => t.status === 'IN_SURGERY').length,
    cleaning: theatres.filter((t) => t.status === 'CLEANING').length,
    maintenance: theatres.filter((t) => t.status === 'MAINTENANCE').length,
    theatres,
  };

  return {
    generatedAt: new Date().toISOString(),
    date: todayStr,
    requestedByRole: user.role,
    kpis: {
      todaysAppointments: todaysAppointments.filter(
        (a) => a.status !== 'CANCELLED'
      ).length,
      completedAppointmentsToday: todaysAppointments.filter(
        (a) => a.status === 'COMPLETED'
      ).length,
      totalBeds,
      occupiedBeds,
      availableBeds,
      cleaningBeds,
      maintenanceBeds,
      occupancyRatePercent,
      activeAdmissions: admittedCount,
      activeStaff: activeDoctorsCount + activeStaffCount,
      activeDoctors: activeDoctorsCount,
      onShiftToday: onShiftTodayCount,
      averageWaitingTimeMinutes,
    },
    criticalAlerts,
    departmentWorkload,
    bedOccupancyByType: Array.from(bedByTypeMap.values()),
    patientFlowToday: {
      waiting: waitingTokens.length,
      inConsultation: todaysQueueTokens.filter(
        (t) => t.status === 'IN_CONSULTATION'
      ).length,
      completed: todaysQueueTokens.filter((t) => t.status === 'COMPLETED')
        .length,
    },
    workforceOverview: {
      doctors: activeDoctorsCount,
      clinicalAndOpsStaff: activeStaffCount,
      shiftsScheduledToday: todaysShifts.length,
      shiftsActiveToday: todaysShifts.filter((s) => s.status === 'ACTIVE')
        .length,
    },
    operationTheatres: otSummary,
  };
}

module.exports = {
  listBeds,
  createBed,
  updateBedStatus,
  listAdmissions,
  admitPatient,
  transferAdmission,
  dischargeAdmission,
  addNursingTask,
  updateNursingTask,
  listShifts,
  createShift,
  updateShiftStatus,
  listOperationTheatres,
  createOperationTheatre,
  updateOperationTheatreStatus,
  scheduleSurgery,
  getCommandCenterData,
};
