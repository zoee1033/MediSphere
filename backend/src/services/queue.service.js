const QueueToken = require('../models/QueueToken.model');
const { QUEUE_TOKEN_STATUSES } = require('../models/QueueToken.model');
const Appointment = require('../models/Appointment.model');
const { ACTIVE_BOOKING_STATUSES } = require('../models/Appointment.model');
const Patient = require('../models/Patient.model');
const Doctor = require('../models/Doctor.model');
const Department = require('../models/Department.model');
const Staff = require('../models/Staff.model');
const EmergencyCase = require('../models/EmergencyCase.model');
const { TRIAGE_LEVELS } = require('../models/EmergencyCase.model');
const { NOTIFICATION_TYPES } = require('../models/Notification.model');
const { APPOINTMENT_STATUSES, ROLES } = require('../config/roles');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const {
  formatMinutesToTime,
  toLocalDateString,
} = require('../utils/timeSlots');
const { hashQrToken } = require('../utils/qrToken');
const { createNotification } = require('./notifications.service');
const { recordAuditLog } = require('./audit.service');
const { safeBroadcast, safeEmitToRoom } = require('../socket');

function populateTokenQuery(query) {
  return query
    .populate({
      path: 'patient',
      select: 'mrn walkInName walkInPhone gender bloodGroup user',
      populate: { path: 'user', select: 'fullName email phone' },
    })
    .populate({
      path: 'doctor',
      select: 'employeeId specialization roomNumber consultationDurationMinutes user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate('department', 'name code floor')
    .populate(
      'appointment',
      'appointmentNumber scheduledDate startTime bookingType status reasonForVisit createdAt qrGeneratedAt qrVerifiedAt qrUsedAt checkedInAt consultationStartedAt completedAt'
    )
    .populate('emergencyCase', 'caseNumber triageLevel status arrivalTime chiefComplaint');
}

function emitQueueEvents(tokenDoc) {
  const payload = {
    tokenId: String(tokenDoc._id),
    tokenNumber: tokenDoc.tokenNumber,
    status: tokenDoc.status,
    doctorId: String(tokenDoc.doctor?._id || tokenDoc.doctor),
    departmentId: String(tokenDoc.department?._id || tokenDoc.department),
    queueDate: tokenDoc.queueDate,
  };
  safeBroadcast('queue:updated', payload);
  safeEmitToRoom(
    `queue:department:${payload.departmentId}`,
    'queue:updated',
    payload
  );
  safeEmitToRoom(`queue:doctor:${payload.doctorId}`, 'queue:updated', payload);
}

async function generateSequentialToken({
  queueDate,
  department,
  appointment = null,
  emergencyCase = null,
  lane = 'REGULAR',
  patient,
  doctor = null,
  priority = 'NORMAL',
  notes = '',
  checkedInBy,
  estimatedWaitMinutes = 0,
  tokenPrefix = null,
}) {
  const deptCode = tokenPrefix || department.code || 'GEN';

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const latest = await QueueToken.findOne({
      queueDate,
      department: department._id,
    })
      .sort({ sequenceNumber: -1 })
      .select('sequenceNumber')
      .lean();

    const nextSeq = (latest?.sequenceNumber || 0) + 1;
    const tokenNumber = `${deptCode}-${String(nextSeq).padStart(3, '0')}`;

    try {
      const token = await QueueToken.create({
        tokenNumber,
        sequenceNumber: nextSeq,
        queueDate,
        appointment: appointment ? appointment._id : null,
        emergencyCase: emergencyCase ? emergencyCase._id : null,
        lane,
        patient: patient._id,
        doctor: doctor ? doctor._id : null,
        department: department._id,
        priority,
        status: QUEUE_TOKEN_STATUSES.WAITING,
        estimatedWaitMinutes,
        checkedInBy,
        checkedInAt: new Date(),
        notes,
      });
      return token;
    } catch (err) {
      if (err && err.code === 11000) {
        if (err.keyPattern?.appointment) {
          throw new ApiError(
            409,
            'A queue token has already been generated for this appointment'
          );
        }
        // Sequence collision with concurrent check-in: retry
        continue;
      }
      throw err;
    }
  }

  throw new ApiError(500, 'Unable to allocate unique queue token; please retry');
}

async function computeDoctorEstimatedWait(doctor, queueDate, priority = 'NORMAL') {
  const duration =
    doctor.consultationDurationMinutes || env.defaultConsultationDurationMin;

  const activeTokens = await QueueToken.find({
    doctor: doctor._id,
    queueDate,
    status: {
      $in: [
        QUEUE_TOKEN_STATUSES.WAITING,
        QUEUE_TOKEN_STATUSES.CALLED,
        QUEUE_TOKEN_STATUSES.IN_CONSULTATION,
      ],
    },
  })
    .select('priority status')
    .lean();

  const aheadCount =
    priority === 'URGENT'
      ? activeTokens.filter(
          (t) =>
            t.priority === 'URGENT' ||
            t.status === QUEUE_TOKEN_STATUSES.IN_CONSULTATION
        ).length
      : activeTokens.length;

  return aheadCount * duration;
}

async function recomputeDoctorWaitingEstimates(doctorId, queueDate) {
  const doctor = await Doctor.findById(doctorId)
    .select('consultationDurationMinutes')
    .lean();
  const duration =
    doctor?.consultationDurationMinutes || env.defaultConsultationDurationMin;

  const waitingTokens = await QueueToken.find({
    doctor: doctorId,
    queueDate,
    status: {
      $in: [QUEUE_TOKEN_STATUSES.WAITING, QUEUE_TOKEN_STATUSES.CALLED],
    },
  }).sort({ priority: -1, sequenceNumber: 1 });

  // Note: string sort 'URGENT' > 'NORMAL' puts URGENT before NORMAL when descending
  waitingTokens.sort((a, b) => {
    if (a.priority !== b.priority) {
      return a.priority === 'URGENT' ? -1 : 1;
    }
    return a.sequenceNumber - b.sequenceNumber;
  });

  const hasActiveConsultation = await QueueToken.exists({
    doctor: doctorId,
    queueDate,
    status: QUEUE_TOKEN_STATUSES.IN_CONSULTATION,
  });

  const offset = hasActiveConsultation ? 1 : 0;

  await Promise.all(
    waitingTokens.map((tok, index) => {
      const est = (index + offset) * duration;
      if (tok.estimatedWaitMinutes !== est) {
        tok.estimatedWaitMinutes = est;
        return tok.save();
      }
      return null;
    })
  );
}

async function checkInAppointment(appointmentId, payload, req) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }

  if (
    ![APPOINTMENT_STATUSES.PENDING, APPOINTMENT_STATUSES.CONFIRMED].includes(
      appointment.status
    )
  ) {
    throw new ApiError(
      400,
      `Appointment in status "${appointment.status}" cannot be checked in`
    );
  }

  const [doctor, patient, department] = await Promise.all([
    Doctor.findById(appointment.doctor).populate('user', 'fullName'),
    Patient.findById(appointment.patient).populate('user', 'fullName'),
    Department.findById(appointment.department),
  ]);

  if (!doctor || !patient || !department) {
    throw new ApiError(400, 'Appointment references incomplete clinical records');
  }

  const queueDate = appointment.scheduledDate;
  const estimatedWaitMinutes = await computeDoctorEstimatedWait(
    doctor,
    queueDate,
    payload.priority
  );

  const token = await generateSequentialToken({
    queueDate,
    department,
    appointment,
    lane: 'REGULAR',
    patient,
    doctor,
    priority: payload.priority,
    notes: payload.notes,
    checkedInBy: req.user._id,
    estimatedWaitMinutes,
  });

  appointment.status = APPOINTMENT_STATUSES.WAITING;
  if (!appointment.checkedInAt) {
    appointment.checkedInAt = new Date();
  }
  await appointment.save();

  await recomputeDoctorWaitingEstimates(doctor._id, queueDate);

  const populated = await populateTokenQuery(
    QueueToken.findById(token._id)
  ).lean();

  const aheadDocs = await QueueToken.find({
    doctor: doctor._id,
    queueDate,
    status: { $in: [QUEUE_TOKEN_STATUSES.WAITING, QUEUE_TOKEN_STATUSES.CALLED] },
  })
    .select('_id priority sequenceNumber lane')
    .lean();
  aheadDocs.sort((a, b) => {
    if (a.lane !== b.lane) return a.lane === 'EMERGENCY' ? -1 : b.lane === 'EMERGENCY' ? 1 : 0;
    if (a.priority !== b.priority) return a.priority === 'URGENT' ? -1 : 1;
    return a.sequenceNumber - b.sequenceNumber;
  });
  const positionAhead = Math.max(
    0,
    aheadDocs.findIndex((item) => String(item._id) === String(token._id))
  );
  populated.positionAhead = positionAhead;

  if (patient.user?._id) {
    await createNotification({
      recipientUserId: patient.user._id,
      type: NOTIFICATION_TYPES.QUEUE_CHECKED_IN,
      title: `Checked In — Token ${token.tokenNumber}`,
      message: `You are checked in for ${doctor.user?.fullName || 'your doctor'} (${department.name}). Position ahead: ${positionAhead}. Estimated wait: ~${populated.estimatedWaitMinutes} min.`,
      relatedResourceType: 'QueueToken',
      relatedResourceId: token._id,
    });
  }

  await recordAuditLog({
    req,
    action: 'PATIENT_CHECKED_IN',
    resourceType: 'QueueToken',
    resourceId: token._id,
    status: 'SUCCESS',
    metadata: {
      tokenNumber: token.tokenNumber,
      appointmentNumber: appointment.appointmentNumber,
    },
  });

  emitQueueEvents(populated);
  safeBroadcast('appointment:updated', {
    appointmentId: String(appointment._id),
    status: appointment.status,
  });
  return populated;
}

async function findFreeWalkInStartTime(doctorId, patientId, queueDate) {
  const now = new Date();
  let cursorMin = now.getHours() * 60 + now.getMinutes();

  for (let offset = 0; offset < 180; offset += 1) {
    const candidateMin = Math.min(23 * 60 + 59, cursorMin + offset);
    const startTime = formatMinutesToTime(candidateMin);

    const conflict = await Appointment.exists({
      scheduledDate: queueDate,
      startTime,
      status: { $in: ACTIVE_BOOKING_STATUSES },
      $or: [{ doctor: doctorId }, { patient: patientId }],
    });

    if (!conflict) {
      const endMin = Math.min(23 * 60 + 59, candidateMin + 15);
      return {
        startTime,
        endTime: formatMinutesToTime(endMin),
        scheduledStartAt: new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          Math.floor(candidateMin / 60),
          candidateMin % 60,
          0,
          0
        ),
      };
    }
  }

  throw new ApiError(409, 'Unable to allocate a free walk-in time slot today');
}

async function registerWalkIn(payload, req) {
  const doctor = await Doctor.findById(payload.doctorId).populate(
    'user',
    'fullName isActive'
  );
  if (!doctor || !doctor.user || !doctor.user.isActive) {
    throw new ApiError(404, 'Doctor not found or inactive');
  }
  if (!doctor.department) {
    throw new ApiError(400, 'Doctor is not assigned to a department');
  }
  const department = await Department.findById(doctor.department);

  let patient;
  if (payload.patientId) {
    patient = await Patient.findById(payload.patientId).populate(
      'user',
      'fullName'
    );
    if (!patient) {
      throw new ApiError(404, 'Selected patient not found');
    }
  } else {
    patient = await Patient.create({
      walkInName: payload.walkInName,
      walkInPhone: payload.walkInPhone || '',
      gender: payload.gender || 'prefer_not_to_say',
      bloodGroup: payload.bloodGroup || 'UNKNOWN',
      isWalkInOnly: true,
    });
  }

  const queueDate = toLocalDateString(new Date());
  const { startTime, endTime, scheduledStartAt } =
    await findFreeWalkInStartTime(doctor._id, patient._id, queueDate);

  const appointment = await Appointment.create({
    patient: patient._id,
    doctor: doctor._id,
    department: department._id,
    bookedBy: req.user._id,
    scheduledDate: queueDate,
    startTime,
    endTime,
    scheduledStartAt,
    checkedInAt: new Date(),
    status: APPOINTMENT_STATUSES.WAITING,
    bookingType: 'WALK_IN',
    reasonForVisit: payload.reasonForVisit || 'Walk-in consultation',
  });

  const estimatedWaitMinutes = await computeDoctorEstimatedWait(
    doctor,
    queueDate,
    payload.priority
  );

  let token;
  try {
    token = await generateSequentialToken({
      queueDate,
      department,
      appointment,
      lane: 'WALK_IN',
      patient,
      doctor,
      priority: payload.priority,
      notes: 'Walk-in intake',
      checkedInBy: req.user._id,
      estimatedWaitMinutes,
    });
  } catch (err) {
    await Appointment.deleteOne({ _id: appointment._id });
    throw err;
  }

  await recomputeDoctorWaitingEstimates(doctor._id, queueDate);

  const populated = await populateTokenQuery(
    QueueToken.findById(token._id)
  ).lean();

  if (patient.user?._id) {
    await createNotification({
      recipientUserId: patient.user._id,
      type: NOTIFICATION_TYPES.QUEUE_CHECKED_IN,
      title: `Walk-In Token ${token.tokenNumber}`,
      message: `Walk-in visit registered with ${doctor.user?.fullName}. Estimated wait: ~${populated.estimatedWaitMinutes} min.`,
      relatedResourceType: 'QueueToken',
      relatedResourceId: token._id,
    });
  }

  await recordAuditLog({
    req,
    action: 'WALK_IN_REGISTERED',
    resourceType: 'QueueToken',
    resourceId: token._id,
    status: 'SUCCESS',
    metadata: {
      tokenNumber: token.tokenNumber,
      appointmentNumber: appointment.appointmentNumber,
      mrn: patient.mrn,
    },
  });

  emitQueueEvents(populated);
  return populated;
}

async function getQueueSnapshot(query, user) {
  const queueDate = query.date || toLocalDateString(new Date());
  const filter = { queueDate };

  if (query.departmentId) filter.department = query.departmentId;
  if (query.doctorId) filter.doctor = query.doctorId;
  if (query.lane) filter.lane = query.lane;
  if (query.status) filter.status = query.status;

  if (user.role === ROLES.PATIENT) {
    const patient = await Patient.findOne({ user: user._id }).select('_id').lean();
    if (!patient) return { queueDate, tokens: [], summary: null };
    filter.patient = patient._id;
  } else if (user.role === ROLES.DOCTOR) {
    const doctor = await Doctor.findOne({ user: user._id }).select('_id').lean();
    if (!doctor) return { queueDate, tokens: [], summary: null };
    filter.doctor = doctor._id;
  }

  const tokens = await populateTokenQuery(
    QueueToken.find(filter).sort({ sequenceNumber: 1 })
  ).lean();

  // Order active tokens: EMERGENCY lane first, then URGENT priority, then sequenceNumber
  tokens.sort((a, b) => {
    if (a.lane !== b.lane) {
      if (a.lane === 'EMERGENCY') return -1;
      if (b.lane === 'EMERGENCY') return 1;
    }
    if (a.priority !== b.priority) {
      return a.priority === 'URGENT' ? -1 : 1;
    }
    return a.sequenceNumber - b.sequenceNumber;
  });

  // For patients, enrich with live position ahead in their doctor's queue
  if (user.role === ROLES.PATIENT) {
    const enriched = await Promise.all(
      tokens.map(async (tok) => {
        if (
          ![
            QUEUE_TOKEN_STATUSES.WAITING,
            QUEUE_TOKEN_STATUSES.CALLED,
          ].includes(tok.status)
        ) {
          return { ...tok, positionAhead: 0 };
        }
        const doctorQueue = await QueueToken.find({
          doctor: tok.doctor?._id || tok.doctor,
          queueDate,
          status: {
            $in: [QUEUE_TOKEN_STATUSES.WAITING, QUEUE_TOKEN_STATUSES.CALLED],
          },
        })
          .select('_id priority sequenceNumber')
          .lean();

        doctorQueue.sort((a, b) => {
          if (a.priority !== b.priority) {
            return a.priority === 'URGENT' ? -1 : 1;
          }
          return a.sequenceNumber - b.sequenceNumber;
        });

        const idx = doctorQueue.findIndex(
          (item) => String(item._id) === String(tok._id)
        );
        return {
          ...tok,
          positionAhead: idx >= 0 ? idx : 0,
        };
      })
    );
    return { queueDate, tokens: enriched, summary: null };
  }

  // Summary analytics for staff / operations
  const waitingTokens = tokens.filter(
    (t) =>
      t.status === QUEUE_TOKEN_STATUSES.WAITING ||
      t.status === QUEUE_TOKEN_STATUSES.CALLED
  );
  const inConsultationCount = tokens.filter(
    (t) => t.status === QUEUE_TOKEN_STATUSES.IN_CONSULTATION
  ).length;
  const completedCount = tokens.filter(
    (t) => t.status === QUEUE_TOKEN_STATUSES.COMPLETED
  ).length;

  const avgWaitMinutes = waitingTokens.length
    ? Math.round(
        waitingTokens.reduce(
          (sum, t) => sum + (t.estimatedWaitMinutes || 0),
          0
        ) / waitingTokens.length
      )
    : 0;

  const deptBuckets = {};
  for (const tok of tokens) {
    const name = tok.department?.name || 'General';
    if (!deptBuckets[name]) {
      deptBuckets[name] = {
        department: name,
        waiting: 0,
        inConsultation: 0,
        completed: 0,
      };
    }
    if (
      tok.status === QUEUE_TOKEN_STATUSES.WAITING ||
      tok.status === QUEUE_TOKEN_STATUSES.CALLED
    ) {
      deptBuckets[name].waiting += 1;
    } else if (tok.status === QUEUE_TOKEN_STATUSES.IN_CONSULTATION) {
      deptBuckets[name].inConsultation += 1;
    } else if (tok.status === QUEUE_TOKEN_STATUSES.COMPLETED) {
      deptBuckets[name].completed += 1;
    }
  }

  return {
    queueDate,
    tokens,
    summary: {
      totalTokens: tokens.length,
      waitingCount: waitingTokens.length,
      inConsultationCount,
      completedCount,
      averageWaitMinutes: avgWaitMinutes,
      byDepartment: Object.values(deptBuckets),
    },
  };
}

const TOKEN_TRANSITIONS = {
  [QUEUE_TOKEN_STATUSES.WAITING]: [
    QUEUE_TOKEN_STATUSES.CALLED,
    QUEUE_TOKEN_STATUSES.IN_CONSULTATION,
    QUEUE_TOKEN_STATUSES.SKIPPED,
    QUEUE_TOKEN_STATUSES.CANCELLED,
  ],
  [QUEUE_TOKEN_STATUSES.CALLED]: [
    QUEUE_TOKEN_STATUSES.IN_CONSULTATION,
    QUEUE_TOKEN_STATUSES.COMPLETED,
    QUEUE_TOKEN_STATUSES.SKIPPED,
    QUEUE_TOKEN_STATUSES.CANCELLED,
  ],
  [QUEUE_TOKEN_STATUSES.IN_CONSULTATION]: [QUEUE_TOKEN_STATUSES.COMPLETED],
  [QUEUE_TOKEN_STATUSES.SKIPPED]: [
    QUEUE_TOKEN_STATUSES.WAITING,
    QUEUE_TOKEN_STATUSES.CANCELLED,
  ],
};

async function updateQueueTokenStatus(tokenId, payload, req) {
  const token = await QueueToken.findById(tokenId);
  if (!token) {
    throw new ApiError(404, 'Queue token not found');
  }

  if (req.user.role === ROLES.DOCTOR) {
    const doc = await Doctor.findOne({ user: req.user._id }).select('_id').lean();
    if (!doc || String(doc._id) !== String(token.doctor)) {
      throw new ApiError(403, 'Not authorized to manage another doctor’s queue');
    }
  }

  const allowed = TOKEN_TRANSITIONS[token.status] || [];
  if (!allowed.includes(payload.status)) {
    throw new ApiError(
      400,
      `Cannot transition token from "${token.status}" to "${payload.status}"`
    );
  }

  token.status = payload.status;
  if (payload.notes !== undefined) token.notes = payload.notes;
  if (payload.status === QUEUE_TOKEN_STATUSES.CALLED) {
    token.calledAt = new Date();
  } else if (payload.status === QUEUE_TOKEN_STATUSES.IN_CONSULTATION) {
    token.consultationStartedAt = new Date();
  } else if (payload.status === QUEUE_TOKEN_STATUSES.COMPLETED) {
    token.completedAt = new Date();
  }
  await token.save();

  // Synchronize Appointment status and journey timestamps
  const appointment = token.appointment
    ? await Appointment.findById(token.appointment)
    : null;
  if (appointment) {
    if (payload.status === QUEUE_TOKEN_STATUSES.IN_CONSULTATION) {
      appointment.status = APPOINTMENT_STATUSES.IN_CONSULTATION;
      if (!appointment.consultationStartedAt) {
        appointment.consultationStartedAt = new Date();
      }
    } else if (payload.status === QUEUE_TOKEN_STATUSES.COMPLETED) {
      appointment.status = APPOINTMENT_STATUSES.COMPLETED;
      if (!appointment.completedAt) {
        appointment.completedAt = new Date();
      }
    } else if (payload.status === QUEUE_TOKEN_STATUSES.CANCELLED) {
      appointment.status = APPOINTMENT_STATUSES.CANCELLED;
      appointment.cancelledAt = new Date();
      appointment.cancelledBy = req.user._id;
    } else if (payload.status === QUEUE_TOKEN_STATUSES.SKIPPED) {
      appointment.status = APPOINTMENT_STATUSES.NO_SHOW;
    } else if (payload.status === QUEUE_TOKEN_STATUSES.WAITING) {
      appointment.status = APPOINTMENT_STATUSES.WAITING;
    }
    await appointment.save();
    safeBroadcast('appointment:updated', {
      appointmentId: String(appointment._id),
      status: appointment.status,
    });
  }

  if (token.doctor) {
    await recomputeDoctorWaitingEstimates(token.doctor, token.queueDate);
  }

  const populated = await populateTokenQuery(
    QueueToken.findById(token._id)
  ).lean();

  const patientUserId = populated.patient?.user?._id;
  if (patientUserId) {
    const doctorName = populated.doctor?.user?.fullName || 'your doctor';
    const room = populated.doctor?.roomNumber
      ? ` (Room ${populated.doctor.roomNumber})`
      : '';

    const notificationMap = {
      [QUEUE_TOKEN_STATUSES.CALLED]: {
        type: NOTIFICATION_TYPES.QUEUE_CALLED,
        title: `Now Calling Token ${populated.tokenNumber}`,
        message: `Please proceed to ${doctorName}${room}.`,
      },
      [QUEUE_TOKEN_STATUSES.IN_CONSULTATION]: {
        type: NOTIFICATION_TYPES.CONSULTATION_STARTED,
        title: `Consultation Started`,
        message: `Your consultation with ${doctorName} is now in progress.`,
      },
      [QUEUE_TOKEN_STATUSES.COMPLETED]: {
        type: NOTIFICATION_TYPES.CONSULTATION_COMPLETED,
        title: `Visit Completed`,
        message: `Your consultation with ${doctorName} has been marked completed.`,
      },
    };

    const noteCfg = notificationMap[payload.status];
    if (noteCfg) {
      await createNotification({
        recipientUserId: patientUserId,
        ...noteCfg,
        relatedResourceType: 'QueueToken',
        relatedResourceId: token._id,
      });
    }
  }

  await recordAuditLog({
    req,
    action: 'QUEUE_TOKEN_STATUS_UPDATED',
    resourceType: 'QueueToken',
    resourceId: token._id,
    status: 'SUCCESS',
    metadata: { tokenNumber: token.tokenNumber, status: token.status },
  });

  emitQueueEvents(populated);
  return populated;
}

async function resolveAppointmentFromQrToken(rawQrToken) {
  const tokenHash = hashQrToken(rawQrToken);
  const appointment = await Appointment.findOne({ qrTokenHash: tokenHash })
    .select('+qrTokenHash')
    .populate({
      path: 'patient',
      select: 'mrn gender bloodGroup user',
      populate: { path: 'user', select: 'fullName phone' },
    })
    .populate({
      path: 'doctor',
      select: 'employeeId specialization roomNumber user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate('department', 'name code floor');

  if (!appointment) {
    throw new ApiError(404, 'Invalid or unrecognized check-in QR code');
  }

  const existingToken = await QueueToken.exists({ appointment: appointment._id });
  if (
    appointment.qrUsedAt ||
    existingToken ||
    ![APPOINTMENT_STATUSES.PENDING, APPOINTMENT_STATUSES.CONFIRMED].includes(
      appointment.status
    )
  ) {
    throw new ApiError(
      409,
      'This QR code has already been used or the appointment is no longer eligible for check-in'
    );
  }

  const todayStr = toLocalDateString(new Date());
  if (
    (appointment.qrExpiresAt && appointment.qrExpiresAt < new Date()) ||
    appointment.scheduledDate < todayStr
  ) {
    throw new ApiError(400, 'This check-in QR code has expired');
  }

  if (appointment.scheduledDate !== todayStr) {
    throw new ApiError(
      400,
      `QR check-in is only permitted on the scheduled appointment date (${appointment.scheduledDate})`
    );
  }

  return { appointment, tokenHash };
}

async function validateQrCheckInToken(qrToken, req) {
  const { appointment } = await resolveAppointmentFromQrToken(qrToken);

  if (!appointment.qrVerifiedAt) {
    appointment.qrVerifiedAt = new Date();
    appointment.qrVerifiedBy = req.user._id;
    await appointment.save();

    if (appointment.patient?.user?._id) {
      await createNotification({
        recipientUserId: appointment.patient.user._id,
        type: NOTIFICATION_TYPES.APPOINTMENT_VERIFIED,
        title: `QR Pass Verified (${appointment.appointmentNumber})`,
        message: `Reception verified your arrival for ${appointment.doctor?.user?.fullName || 'your doctor'}. Confirming queue token next.`,
        relatedResourceType: 'Appointment',
        relatedResourceId: appointment._id,
      });
    }
  }

  await recordAuditLog({
    req,
    action: 'QR_CHECKIN_VALIDATED',
    resourceType: 'Appointment',
    resourceId: appointment._id,
    status: 'SUCCESS',
    metadata: { appointmentNumber: appointment.appointmentNumber },
  });

  return {
    appointmentId: appointment._id,
    appointmentNumber: appointment.appointmentNumber,
    scheduledDate: appointment.scheduledDate,
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    status: appointment.status,
    reasonForVisit: appointment.reasonForVisit,
    qrVerifiedAt: appointment.qrVerifiedAt,
    patient: appointment.patient,
    doctor: appointment.doctor,
    department: appointment.department,
  };
}

async function confirmQrCheckIn({ qrToken, priority = 'NORMAL', notes = '' }, req) {
  const { appointment, tokenHash } = await resolveAppointmentFromQrToken(qrToken);

  const verifiedAt = appointment.qrVerifiedAt || new Date();
  const claimed = await Appointment.findOneAndUpdate(
    {
      _id: appointment._id,
      qrTokenHash: tokenHash,
      qrUsedAt: null,
      status: { $in: [APPOINTMENT_STATUSES.PENDING, APPOINTMENT_STATUSES.CONFIRMED] },
    },
    {
      $set: {
        qrUsedAt: new Date(),
        qrVerifiedAt: verifiedAt,
        qrVerifiedBy: appointment.qrVerifiedBy || req.user._id,
        checkedInAt: new Date(),
      },
    },
    { new: true }
  );

  if (!claimed) {
    throw new ApiError(409, 'This QR code has already been checked in');
  }

  try {
    const token = await checkInAppointment(
      claimed._id,
      { priority, notes: notes || 'QR check-in' },
      req
    );
    return token;
  } catch (err) {
    await Appointment.updateOne(
      { _id: claimed._id },
      { $set: { qrUsedAt: null } }
    );
    throw err;
  }
}

function populateEmergencyQuery(query) {
  return query
    .populate({
      path: 'patient',
      select: 'mrn walkInName walkInPhone gender bloodGroup user',
      populate: { path: 'user', select: 'fullName phone' },
    })
    .populate('department', 'name code floor')
    .populate({
      path: 'assignedDoctor',
      select: 'specialization roomNumber user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate({
      path: 'assignedNurse',
      select: 'designation assignedWard user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate('queueToken', 'tokenNumber status priority lane');
}

async function registerEmergencyCase(payload, req) {
  let department = payload.departmentId
    ? await Department.findById(payload.departmentId)
    : await Department.findOne({ code: 'EMER' });

  if (!department) {
    department = await Department.findOne({ isActive: true });
  }
  if (!department) {
    throw new ApiError(400, 'No active department found for emergency intake');
  }

  let patient;
  if (payload.patientId) {
    patient = await Patient.findById(payload.patientId).populate('user', 'fullName');
    if (!patient) throw new ApiError(404, 'Selected patient not found');
  } else {
    patient = await Patient.create({
      walkInName: payload.walkInName,
      walkInPhone: payload.walkInPhone || '',
      gender: payload.gender || 'prefer_not_to_say',
      bloodGroup: payload.bloodGroup || 'UNKNOWN',
      isWalkInOnly: true,
    });
  }

  let assignedDoctor = null;
  if (payload.assignedDoctorId) {
    assignedDoctor = await Doctor.findById(payload.assignedDoctorId).populate('user', '_id fullName');
    if (!assignedDoctor) throw new ApiError(404, 'Assigned doctor not found');
  }

  let assignedNurse = null;
  if (payload.assignedNurseId) {
    assignedNurse = await Staff.findById(payload.assignedNurseId).populate('user', '_id fullName');
    if (!assignedNurse) throw new ApiError(404, 'Assigned nurse not found');
  }

  const emergencyCase = await EmergencyCase.create({
    patient: patient._id,
    department: department._id,
    assignedDoctor: assignedDoctor ? assignedDoctor._id : null,
    assignedNurse: assignedNurse ? assignedNurse._id : null,
    triageLevel: payload.triageLevel || TRIAGE_LEVELS.P2_EMERGENCY,
    chiefComplaint: payload.chiefComplaint,
    vitals: payload.vitals || {},
    arrivalTime: new Date(),
    status: 'TRIAGED',
    registeredBy: req.user._id,
    notes: payload.notes || '',
  });

  const queueDate = toLocalDateString(new Date());
  const token = await generateSequentialToken({
    queueDate,
    department,
    appointment: null,
    emergencyCase,
    lane: 'EMERGENCY',
    patient,
    doctor: assignedDoctor,
    priority: 'URGENT',
    notes: `Emergency Triage (${emergencyCase.triageLevel}): ${payload.chiefComplaint}`,
    checkedInBy: req.user._id,
    estimatedWaitMinutes: 0,
    tokenPrefix: 'EMG',
  });

  emergencyCase.queueToken = token._id;
  await emergencyCase.save();

  const [populatedCase, populatedToken] = await Promise.all([
    populateEmergencyQuery(EmergencyCase.findById(emergencyCase._id)).lean(),
    populateTokenQuery(QueueToken.findById(token._id)).lean(),
  ]);

  const patientDisplayName = patient.user?.fullName || patient.walkInName || 'Emergency Patient';

  const notifyUserIds = [
    assignedDoctor?.user?._id,
    assignedNurse?.user?._id,
  ].filter(Boolean);

  await Promise.all(
    notifyUserIds.map((uid) =>
      createNotification({
        recipientUserId: uid,
        type: NOTIFICATION_TYPES.EMERGENCY_REGISTERED,
        title: `Emergency Triage ${emergencyCase.triageLevel} (${emergencyCase.caseNumber})`,
        message: `${patientDisplayName} registered in ${department.name}: ${emergencyCase.chiefComplaint}`,
        relatedResourceType: 'EmergencyCase',
        relatedResourceId: emergencyCase._id,
      })
    )
  );

  await recordAuditLog({
    req,
    action: 'EMERGENCY_CASE_REGISTERED',
    resourceType: 'EmergencyCase',
    resourceId: emergencyCase._id,
    status: 'SUCCESS',
    metadata: {
      caseNumber: emergencyCase.caseNumber,
      triageLevel: emergencyCase.triageLevel,
      tokenNumber: token.tokenNumber,
    },
  });

  emitQueueEvents(populatedToken);
  safeBroadcast('emergency:registered', populatedCase);

  return populatedCase;
}

async function listEmergencyCases(query = {}) {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.triageLevel) filter.triageLevel = query.triageLevel;
  return populateEmergencyQuery(
    EmergencyCase.find(filter).sort({ arrivalTime: -1 }).limit(50)
  ).lean();
}

async function updateEmergencyCaseStatus(caseId, payload, req) {
  const emergencyCase = await EmergencyCase.findById(caseId);
  if (!emergencyCase) {
    throw new ApiError(404, 'Emergency case not found');
  }
  emergencyCase.status = payload.status;
  if (payload.assignedDoctorId !== undefined) {
    emergencyCase.assignedDoctor = payload.assignedDoctorId || null;
  }
  if (payload.notes !== undefined) {
    emergencyCase.notes = payload.notes;
  }
  await emergencyCase.save();

  const populated = await populateEmergencyQuery(
    EmergencyCase.findById(emergencyCase._id)
  ).lean();

  safeBroadcast('emergency:updated', populated);
  return populated;
}

module.exports = {
  checkInAppointment,
  registerWalkIn,
  validateQrCheckInToken,
  confirmQrCheckIn,
  registerEmergencyCase,
  listEmergencyCases,
  updateEmergencyCaseStatus,
  getQueueSnapshot,
  updateQueueTokenStatus,
};
