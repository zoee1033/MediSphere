const Appointment = require('../models/Appointment.model');
const { ACTIVE_BOOKING_STATUSES } = require('../models/Appointment.model');
const Doctor = require('../models/Doctor.model');
const Patient = require('../models/Patient.model');
const User = require('../models/User.model');
const env = require('../config/env');
const SystemSettings = require('../models/SystemSettings.model');
const { APPOINTMENT_STATUSES, ROLES } = require('../config/roles');
const ApiError = require('../utils/ApiError');
const {
  combineDateAndTime,
  generateDaySlots,
  toLocalDateString,
} = require('../utils/timeSlots');
const { ensureDoctorSchedule } = require('./doctors.service');
const { recordAuditLog } = require('./audit.service');
const { createNotification } = require('./notifications.service');
const { NOTIFICATION_TYPES } = require('../models/Notification.model');
const { getIO } = require('../socket');
const {
  generateQrCheckInToken,
  computeQrExpiry,
} = require('../utils/qrToken');

function emitAppointmentEvent(eventName, payload) {
  try {
    const io = getIO();
    io.emit(eventName, payload);
  } catch {
    // Socket.IO may not be initialized in standalone test contexts
  }
}

function populateAppointmentQuery(query) {
  return query
    .populate({
      path: 'patient',
      select: 'mrn gender bloodGroup user',
      populate: { path: 'user', select: 'fullName email phone' },
    })
    .populate({
      path: 'doctor',
      select: 'employeeId specialization roomNumber consultationFee department user',
      populate: [
        { path: 'user', select: 'fullName email phone' },
        { path: 'department', select: 'name code floor' },
      ],
    })
    .populate('department', 'name code floor');
}

async function validateRequestedSlot(doctorId, scheduledDate, startTime) {
  const doctor = await Doctor.findById(doctorId).populate(
    'user',
    'fullName isActive'
  );
  if (!doctor || !doctor.user || !doctor.user.isActive) {
    throw new ApiError(404, 'Doctor not found or inactive');
  }
  if (!doctor.isAvailableForBooking) {
    throw new ApiError(
      400,
      'This doctor is currently not accepting new bookings'
    );
  }
  if (!doctor.department) {
    throw new ApiError(
      400,
      'Doctor must be assigned to a department before booking'
    );
  }

  const schedule = await ensureDoctorSchedule(doctor._id);
  const daySlots = generateDaySlots(
    schedule,
    scheduledDate,
    doctor.consultationDurationMinutes || env.defaultConsultationDurationMin
  );

  const matchedSlot = daySlots.find((s) => s.startTime === startTime);
  if (!matchedSlot) {
    throw new ApiError(
      400,
      `Time slot ${startTime} on ${scheduledDate} is outside the doctor's available schedule`
    );
  }

  const scheduledStartAt = combineDateAndTime(scheduledDate, startTime);
  if (scheduledStartAt <= new Date()) {
    throw new ApiError(400, 'Cannot book or move an appointment into the past');
  }

  return {
    doctor,
    endTime: matchedSlot.endTime,
    scheduledStartAt,
  };
}

function handleDuplicateSlotError(err) {
  if (err && err.code === 11000) {
    const pattern = err.keyPattern || {};
    if (pattern.patient) {
      throw new ApiError(
        409,
        'Patient already has another active appointment at this date and time'
      );
    }
    throw new ApiError(
      409,
      'This appointment slot has just been booked. Please choose another time.'
    );
  }
  throw err;
}

async function resolvePatientForBooking(user, patientId) {
  if (user.role === ROLES.PATIENT) {
    const patient = await Patient.findOne({ user: user._id });
    if (!patient) {
      throw new ApiError(404, 'Patient profile not found for current user');
    }
    return patient;
  }

  if (!patientId) {
    throw new ApiError(
      400,
      'patientId is required when booking on behalf of a patient'
    );
  }

  const patient = await Patient.findById(patientId);
  if (!patient) {
    throw new ApiError(404, 'Selected patient profile not found');
  }
  return patient;
}

async function createAppointment(payload, req) {
  const patient = await resolvePatientForBooking(req.user, payload.patientId);
  const { doctor, endTime, scheduledStartAt } = await validateRequestedSlot(
    payload.doctorId,
    payload.scheduledDate,
    payload.startTime
  );

  const bookingType =
    req.user.role === ROLES.PATIENT
      ? 'ONLINE'
      : payload.bookingType || 'RECEPTION';

  const { rawToken, tokenHash } = generateQrCheckInToken();
  const qrGeneratedAt = new Date();
  const qrExpiresAt = computeQrExpiry(payload.scheduledDate);

  let created;
  try {
    created = await Appointment.create({
      patient: patient._id,
      doctor: doctor._id,
      department: doctor.department,
      bookedBy: req.user._id,
      scheduledDate: payload.scheduledDate,
      startTime: payload.startTime,
      endTime,
      scheduledStartAt,
      status: APPOINTMENT_STATUSES.CONFIRMED,
      bookingType,
      reasonForVisit: payload.reasonForVisit || '',
      qrTokenHash: tokenHash,
      qrGeneratedAt,
      qrExpiresAt,
    });
  } catch (err) {
    handleDuplicateSlotError(err);
  }

  const populated = await populateAppointmentQuery(
    Appointment.findById(created._id)
  ).lean();

  await recordAuditLog({
    req,
    action: 'APPOINTMENT_BOOKED',
    resourceType: 'Appointment',
    resourceId: created._id,
    status: 'SUCCESS',
    metadata: {
      appointmentNumber: created.appointmentNumber,
      doctorId: String(doctor._id),
      patientId: String(patient._id),
      scheduledDate: created.scheduledDate,
      startTime: created.startTime,
    },
  });

  emitAppointmentEvent('appointment:created', {
    appointmentId: String(created._id),
    doctorId: String(doctor._id),
    scheduledDate: created.scheduledDate,
    startTime: created.startTime,
  });

  if (populated?.patient?.user?._id) {
    await createNotification({
      recipientUserId: populated.patient.user._id,
      type: NOTIFICATION_TYPES.APPOINTMENT_CONFIRMED,
      title: `Appointment Confirmed (${created.appointmentNumber})`,
      message: `Booked with ${populated.doctor?.user?.fullName || 'Doctor'} on ${created.scheduledDate} at ${created.startTime}.`,
      relatedResourceType: 'Appointment',
      relatedResourceId: created._id,
    });
  }

  return {
    ...populated,
    qrCheckInToken: rawToken,
  };
}

async function listAppointments(queryParams, user) {
  const {
    page = 1,
    limit = 20,
    status,
    doctorId,
    departmentId,
    date,
    timeframe = 'all',
    search = '',
    sortOrder = 'asc',
  } = queryParams;

  const filter = {};

  if (user.role === ROLES.PATIENT) {
    const patient = await Patient.findOne({ user: user._id }).select('_id').lean();
    if (!patient) return { items: [], meta: { page: 1, limit, total: 0, totalPages: 1 } };
    filter.patient = patient._id;
  } else if (user.role === ROLES.DOCTOR) {
    const doctor = await Doctor.findOne({ user: user._id }).select('_id').lean();
    if (!doctor) return { items: [], meta: { page: 1, limit, total: 0, totalPages: 1 } };
    filter.doctor = doctor._id;
  } else if (doctorId) {
    filter.doctor = doctorId;
  }

  if (status) filter.status = status;
  if (departmentId) filter.department = departmentId;
  if (date) filter.scheduledDate = date;

  const todayStr = toLocalDateString(new Date());
  if (timeframe === 'upcoming') {
    filter.scheduledDate = { $gte: todayStr };
    filter.status = status || { $in: ACTIVE_BOOKING_STATUSES };
  } else if (timeframe === 'past') {
    filter.$or = [
      { scheduledDate: { $lt: todayStr } },
      {
        status: {
          $in: [
            APPOINTMENT_STATUSES.COMPLETED,
            APPOINTMENT_STATUSES.CANCELLED,
            APPOINTMENT_STATUSES.NO_SHOW,
          ],
        },
      },
    ];
  }

  if (search) {
    filter.appointmentNumber = { $regex: search, $options: 'i' };
  }

  const skip = (page - 1) * limit;
  const sortDirection =
    timeframe === 'past' ? -1 : sortOrder === 'desc' ? -1 : 1;

  const [items, total] = await Promise.all([
    populateAppointmentQuery(
      Appointment.find(filter)
        .sort({ scheduledStartAt: sortDirection })
        .skip(skip)
        .limit(limit)
    ).lean(),
    Appointment.countDocuments(filter),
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

async function verifyAppointmentOwnershipOrStaff(appointment, user, allowedStaffRoles) {
  if (allowedStaffRoles.includes(user.role)) {
    return true;
  }
  if (user.role === ROLES.PATIENT) {
    const patient = await Patient.findOne({ user: user._id }).select('_id').lean();
    return Boolean(patient && String(patient._id) === String(appointment.patient));
  }
  if (user.role === ROLES.DOCTOR) {
    const doctor = await Doctor.findOne({ user: user._id }).select('_id').lean();
    return Boolean(doctor && String(doctor._id) === String(appointment.doctor));
  }
  return false;
}

async function rescheduleAppointment(appointmentId, payload, req) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }

  const authorized = await verifyAppointmentOwnershipOrStaff(
    appointment,
    req.user,
    [ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR]
  );
  if (!authorized) {
    throw new ApiError(403, 'Not authorized to reschedule this appointment');
  }

  if (
    ![APPOINTMENT_STATUSES.PENDING, APPOINTMENT_STATUSES.CONFIRMED].includes(
      appointment.status
    )
  ) {
    throw new ApiError(
      400,
      `Appointments in status "${appointment.status}" cannot be rescheduled`
    );
  }

  // Configurable patient reschedule window check
  if (req.user.role === ROLES.PATIENT) {
    const settings = await SystemSettings.findOne({
      singletonKey: 'HOSPITAL_NEXUS_DEFAULT',
    }).lean();
    const rescheduleHours =
      settings?.appointmentRescheduleWindowHours ??
      env.appointmentRescheduleWindowHours;
    const windowMs = rescheduleHours * 60 * 60 * 1000;
    if (appointment.scheduledStartAt.getTime() - Date.now() < windowMs) {
      throw new ApiError(
        400,
        `Rescheduling must be done at least ${rescheduleHours} hours before the appointment`
      );
    }
  }

  const { endTime, scheduledStartAt } = await validateRequestedSlot(
    appointment.doctor,
    payload.scheduledDate,
    payload.startTime
  );

  const { rawToken, tokenHash } = generateQrCheckInToken();
  const qrGeneratedAt = new Date();
  const qrExpiresAt = computeQrExpiry(payload.scheduledDate);

  let updated;
  try {
    updated = await Appointment.findOneAndUpdate(
      {
        _id: appointment._id,
        status: {
          $in: [APPOINTMENT_STATUSES.PENDING, APPOINTMENT_STATUSES.CONFIRMED],
        },
      },
      {
        $set: {
          rescheduledFrom: {
            date: appointment.scheduledDate,
            startTime: appointment.startTime,
            rescheduledAt: new Date(),
          },
          scheduledDate: payload.scheduledDate,
          startTime: payload.startTime,
          endTime,
          scheduledStartAt,
          qrTokenHash: tokenHash,
          qrGeneratedAt,
          qrExpiresAt,
          qrVerifiedAt: null,
          qrVerifiedBy: null,
          qrUsedAt: null,
          notes: payload.reason
            ? `${appointment.notes ? appointment.notes + ' | ' : ''}Rescheduled: ${payload.reason}`
            : appointment.notes,
        },
      },
      { new: true, runValidators: true }
    );
  } catch (err) {
    handleDuplicateSlotError(err);
  }

  if (!updated) {
    throw new ApiError(409, 'Appointment state changed concurrently; please refresh');
  }

  const populated = await populateAppointmentQuery(
    Appointment.findById(updated._id)
  ).lean();

  await recordAuditLog({
    req,
    action: 'APPOINTMENT_RESCHEDULED',
    resourceType: 'Appointment',
    resourceId: updated._id,
    status: 'SUCCESS',
    metadata: {
      from: `${appointment.scheduledDate} ${appointment.startTime}`,
      to: `${payload.scheduledDate} ${payload.startTime}`,
    },
  });

  emitAppointmentEvent('appointment:updated', {
    appointmentId: String(updated._id),
    status: updated.status,
  });

  if (populated?.patient?.user?._id) {
    await createNotification({
      recipientUserId: populated.patient.user._id,
      type: NOTIFICATION_TYPES.APPOINTMENT_RESCHEDULED,
      title: `Appointment Rescheduled (${updated.appointmentNumber})`,
      message: `Moved to ${updated.scheduledDate} at ${updated.startTime}.`,
      relatedResourceType: 'Appointment',
      relatedResourceId: updated._id,
    });
  }

  return {
    ...populated,
    qrCheckInToken: rawToken,
  };
}

async function issueAppointmentQrPass(appointmentId, req) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }

  const authorized = await verifyAppointmentOwnershipOrStaff(
    appointment,
    req.user,
    [ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR]
  );
  if (!authorized) {
    throw new ApiError(403, 'Not authorized to access QR pass for this appointment');
  }

  if (
    ![APPOINTMENT_STATUSES.PENDING, APPOINTMENT_STATUSES.CONFIRMED].includes(
      appointment.status
    ) ||
    appointment.qrUsedAt
  ) {
    throw new ApiError(
      400,
      `QR check-in pass is not active for appointment in status "${appointment.status}"`
    );
  }

  const todayStr = toLocalDateString(new Date());
  if (appointment.scheduledDate < todayStr) {
    throw new ApiError(400, 'Cannot generate QR pass for a past appointment');
  }

  const { rawToken, tokenHash } = generateQrCheckInToken();
  appointment.qrTokenHash = tokenHash;
  if (!appointment.qrGeneratedAt) {
    appointment.qrGeneratedAt = new Date();
  }
  appointment.qrExpiresAt = computeQrExpiry(appointment.scheduledDate);
  await appointment.save();

  const populated = await populateAppointmentQuery(
    Appointment.findById(appointment._id)
  ).lean();

  await recordAuditLog({
    req,
    action: 'APPOINTMENT_QR_ISSUED',
    resourceType: 'Appointment',
    resourceId: appointment._id,
    status: 'SUCCESS',
    metadata: { appointmentNumber: appointment.appointmentNumber },
  });

  return {
    appointmentId: populated._id,
    appointmentNumber: populated.appointmentNumber,
    scheduledDate: populated.scheduledDate,
    startTime: populated.startTime,
    endTime: populated.endTime,
    status: populated.status,
    doctor: populated.doctor,
    department: populated.department,
    qrGeneratedAt: populated.qrGeneratedAt,
    qrExpiresAt: populated.qrExpiresAt,
    qrCheckInToken: rawToken,
  };
}

async function cancelAppointment(appointmentId, payload, req) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }

  const authorized = await verifyAppointmentOwnershipOrStaff(
    appointment,
    req.user,
    [ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR]
  );
  if (!authorized) {
    throw new ApiError(403, 'Not authorized to cancel this appointment');
  }

  if (
    [
      APPOINTMENT_STATUSES.COMPLETED,
      APPOINTMENT_STATUSES.CANCELLED,
      APPOINTMENT_STATUSES.NO_SHOW,
    ].includes(appointment.status)
  ) {
    throw new ApiError(
      400,
      `Appointment is already "${appointment.status}" and cannot be cancelled`
    );
  }

  if (req.user.role === ROLES.PATIENT) {
    const settings = await SystemSettings.findOne({
      singletonKey: 'HOSPITAL_NEXUS_DEFAULT',
    }).lean();
    const cancelHours =
      settings?.appointmentCancelWindowHours ??
      env.appointmentCancelWindowHours;
    const windowMs = cancelHours * 60 * 60 * 1000;
    if (appointment.scheduledStartAt.getTime() - Date.now() < windowMs) {
      throw new ApiError(
        400,
        `Cancellations must be requested at least ${cancelHours} hours before the appointment`
      );
    }
  }

  appointment.status = APPOINTMENT_STATUSES.CANCELLED;
  appointment.cancellationReason = payload.reason || 'Cancelled by user';
  appointment.cancelledBy = req.user._id;
  appointment.cancelledAt = new Date();
  await appointment.save();

  const populated = await populateAppointmentQuery(
    Appointment.findById(appointment._id)
  ).lean();

  await recordAuditLog({
    req,
    action: 'APPOINTMENT_CANCELLED',
    resourceType: 'Appointment',
    resourceId: appointment._id,
    status: 'SUCCESS',
    metadata: { reason: appointment.cancellationReason },
  });

  emitAppointmentEvent('appointment:updated', {
    appointmentId: String(appointment._id),
    status: appointment.status,
  });

  if (populated?.patient?.user?._id) {
    await createNotification({
      recipientUserId: populated.patient.user._id,
      type: NOTIFICATION_TYPES.APPOINTMENT_CANCELLED,
      title: `Appointment Cancelled (${appointment.appointmentNumber})`,
      message: `Your appointment on ${appointment.scheduledDate} at ${appointment.startTime} was cancelled.`,
      relatedResourceType: 'Appointment',
      relatedResourceId: appointment._id,
    });
  }

  return populated;
}

const ALLOWED_STATUS_TRANSITIONS = {
  [APPOINTMENT_STATUSES.PENDING]: [
    APPOINTMENT_STATUSES.CONFIRMED,
    APPOINTMENT_STATUSES.CANCELLED,
    APPOINTMENT_STATUSES.NO_SHOW,
  ],
  [APPOINTMENT_STATUSES.CONFIRMED]: [
    APPOINTMENT_STATUSES.CHECKED_IN,
    APPOINTMENT_STATUSES.IN_CONSULTATION,
    APPOINTMENT_STATUSES.COMPLETED,
    APPOINTMENT_STATUSES.NO_SHOW,
    APPOINTMENT_STATUSES.CANCELLED,
  ],
  [APPOINTMENT_STATUSES.CHECKED_IN]: [
    APPOINTMENT_STATUSES.WAITING,
    APPOINTMENT_STATUSES.IN_CONSULTATION,
    APPOINTMENT_STATUSES.COMPLETED,
    APPOINTMENT_STATUSES.NO_SHOW,
  ],
  [APPOINTMENT_STATUSES.WAITING]: [
    APPOINTMENT_STATUSES.IN_CONSULTATION,
    APPOINTMENT_STATUSES.COMPLETED,
    APPOINTMENT_STATUSES.NO_SHOW,
  ],
  [APPOINTMENT_STATUSES.IN_CONSULTATION]: [APPOINTMENT_STATUSES.COMPLETED],
};

const STATUS_NOTIFICATION_MAP = Object.freeze({
  [APPOINTMENT_STATUSES.CONFIRMED]: {
    type: NOTIFICATION_TYPES.APPOINTMENT_CONFIRMED,
    titlePrefix: 'Appointment Confirmed',
    actionPhrase: 'has been confirmed',
  },
  [APPOINTMENT_STATUSES.CHECKED_IN]: {
    type: NOTIFICATION_TYPES.QUEUE_CHECKED_IN,
    titlePrefix: 'Checked In',
    actionPhrase: 'is checked in at reception',
  },
  [APPOINTMENT_STATUSES.WAITING]: {
    type: NOTIFICATION_TYPES.QUEUE_CHECKED_IN,
    titlePrefix: 'In Waiting Queue',
    actionPhrase: 'is now in the waiting queue',
  },
  [APPOINTMENT_STATUSES.IN_CONSULTATION]: {
    type: NOTIFICATION_TYPES.CONSULTATION_STARTED,
    titlePrefix: 'Consultation Started',
    actionPhrase: 'is now in consultation',
  },
  [APPOINTMENT_STATUSES.COMPLETED]: {
    type: NOTIFICATION_TYPES.CONSULTATION_COMPLETED,
    titlePrefix: 'Appointment Completed',
    actionPhrase: 'has been marked completed',
  },
  [APPOINTMENT_STATUSES.CANCELLED]: {
    type: NOTIFICATION_TYPES.APPOINTMENT_CANCELLED,
    titlePrefix: 'Appointment Cancelled',
    actionPhrase: 'was cancelled',
  },
  [APPOINTMENT_STATUSES.NO_SHOW]: {
    type: NOTIFICATION_TYPES.SYSTEM_ALERT,
    titlePrefix: 'Appointment Marked No-Show',
    actionPhrase: 'was marked as no-show',
  },
});

function buildStatusTransitionNotification(appointment) {
  const cfg = STATUS_NOTIFICATION_MAP[appointment.status];
  if (!cfg) return null;
  return {
    type: cfg.type,
    title: `${cfg.titlePrefix} (${appointment.appointmentNumber})`,
    message: `Your appointment on ${appointment.scheduledDate} at ${appointment.startTime} ${cfg.actionPhrase}.`,
  };
}

async function updateAppointmentStatus(appointmentId, payload, req) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }

  const authorized = await verifyAppointmentOwnershipOrStaff(
    appointment,
    req.user,
    [ROLES.RECEPTIONIST, ROLES.ADMINISTRATOR]
  );
  if (!authorized) {
    throw new ApiError(403, 'Not authorized to update this appointment');
  }

  const allowedNext = ALLOWED_STATUS_TRANSITIONS[appointment.status] || [];
  if (!allowedNext.includes(payload.status)) {
    throw new ApiError(
      400,
      `Cannot transition appointment from "${appointment.status}" to "${payload.status}"`
    );
  }

  if (
    req.user.role === ROLES.RECEPTIONIST &&
    [
      APPOINTMENT_STATUSES.IN_CONSULTATION,
      APPOINTMENT_STATUSES.COMPLETED,
    ].includes(payload.status)
  ) {
    throw new ApiError(
      403,
      'Only the assigned doctor can start or complete consultations'
    );
  }

  appointment.status = payload.status;
  if (payload.status === APPOINTMENT_STATUSES.CHECKED_IN && !appointment.checkedInAt) {
    appointment.checkedInAt = new Date();
  } else if (
    payload.status === APPOINTMENT_STATUSES.IN_CONSULTATION &&
    !appointment.consultationStartedAt
  ) {
    appointment.consultationStartedAt = new Date();
  } else if (
    payload.status === APPOINTMENT_STATUSES.COMPLETED &&
    !appointment.completedAt
  ) {
    appointment.completedAt = new Date();
  }
  if (payload.notes !== undefined) {
    appointment.notes = payload.notes;
  }
  await appointment.save();

  const populated = await populateAppointmentQuery(
    Appointment.findById(appointment._id)
  ).lean();

  await recordAuditLog({
    req,
    action: 'APPOINTMENT_STATUS_UPDATED',
    resourceType: 'Appointment',
    resourceId: appointment._id,
    status: 'SUCCESS',
    metadata: { status: appointment.status },
  });

  emitAppointmentEvent('appointment:updated', {
    appointmentId: String(appointment._id),
    status: appointment.status,
  });

  if (populated?.patient?.user?._id) {
    const notificationSpec = buildStatusTransitionNotification(appointment);
    if (notificationSpec) {
      await createNotification({
        recipientUserId: populated.patient.user._id,
        ...notificationSpec,
        relatedResourceType: 'Appointment',
        relatedResourceId: appointment._id,
      });
    }
  }

  return populated;
}

async function searchPatientsForBooking({ search = '', limit = 15 }) {
  const userFilter = { role: ROLES.PATIENT, isActive: true };
  let matchingUserIds = [];

  if (search) {
    const users = await User.find({
      ...userFilter,
      $or: [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ],
    })
      .select('_id')
      .lean();
    matchingUserIds = users.map((u) => u._id);
  }

  const patientFilter = search
    ? {
        $or: [
          { mrn: { $regex: search, $options: 'i' } },
          { user: { $in: matchingUserIds } },
        ],
      }
    : {};

  return Patient.find(patientFilter)
    .populate('user', 'fullName email phone isActive')
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

module.exports = {
  createAppointment,
  listAppointments,
  rescheduleAppointment,
  issueAppointmentQrPass,
  cancelAppointment,
  updateAppointmentStatus,
  searchPatientsForBooking,
};
