const Doctor = require('../models/Doctor.model');
const User = require('../models/User.model');
const DoctorSchedule = require('../models/DoctorSchedule.model');
const Appointment = require('../models/Appointment.model');
const { ACTIVE_BOOKING_STATUSES } = require('../models/Appointment.model');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');
const {
  combineDateAndTime,
  generateDaySlots,
  toLocalDateString,
} = require('../utils/timeSlots');
const { recordAuditLog } = require('./audit.service');

async function ensureDoctorSchedule(doctorId) {
  let schedule = await DoctorSchedule.findOne({ doctor: doctorId });
  if (!schedule) {
    schedule = await DoctorSchedule.create({ doctor: doctorId });
  }
  return schedule;
}

async function listDoctors({
  page = 1,
  limit = 12,
  search = '',
  departmentId,
  specialization,
  availableOnly,
}) {
  const filter = {};
  if (departmentId) filter.department = departmentId;
  if (specialization) {
    filter.specialization = { $regex: specialization, $options: 'i' };
  }
  if (typeof availableOnly === 'boolean') {
    filter.isAvailableForBooking = availableOnly;
  }

  // Filter only active user accounts
  const userQuery = { role: 'doctor', isActive: true };
  if (search) {
    userQuery.$or = [{ fullName: { $regex: search, $options: 'i' } }];
  }

  const matchingUsers = await User.find(userQuery).select('_id').lean();
  const matchingUserIds = matchingUsers.map((u) => u._id);

  if (search) {
    filter.$or = [
      { user: { $in: matchingUserIds } },
      { specialization: { $regex: search, $options: 'i' } },
    ];
  } else {
    filter.user = { $in: matchingUserIds };
  }

  const skip = (page - 1) * limit;
  const [doctors, total] = await Promise.all([
    Doctor.find(filter)
      .populate('user', 'fullName email phone isActive')
      .populate('department', 'name code floor')
      .sort({ yearsOfExperience: -1, createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Doctor.countDocuments(filter),
  ]);

  return {
    items: doctors.filter((doc) => doc.user && doc.user.isActive),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function getDoctorById(doctorId) {
  const doctor = await Doctor.findById(doctorId)
    .populate('user', 'fullName email phone isActive')
    .populate('department', 'name code floor description')
    .lean();

  if (!doctor || !doctor.user || !doctor.user.isActive) {
    throw new ApiError(404, 'Doctor profile not found');
  }

  const schedule = await ensureDoctorSchedule(doctor._id);

  return {
    doctor,
    schedule: schedule.toJSON(),
  };
}

async function getDoctorAvailableSlots(doctorId, dateStr) {
  const doctor = await Doctor.findById(doctorId)
    .populate('user', 'fullName isActive')
    .populate('department', 'name code')
    .lean();

  if (!doctor || !doctor.user || !doctor.user.isActive) {
    throw new ApiError(404, 'Doctor not found');
  }

  const todayStr = toLocalDateString(new Date());
  if (dateStr < todayStr) {
    return {
      date: dateStr,
      doctorId: doctor._id,
      isAvailableForBooking: doctor.isAvailableForBooking,
      slots: [],
      message: 'Past dates cannot be booked',
    };
  }

  if (!doctor.isAvailableForBooking) {
    return {
      date: dateStr,
      doctorId: doctor._id,
      isAvailableForBooking: false,
      slots: [],
      message: 'This doctor is currently paused for new bookings',
    };
  }

  const schedule = await ensureDoctorSchedule(doctor._id);
  const candidateSlots = generateDaySlots(
    schedule,
    dateStr,
    doctor.consultationDurationMinutes || env.defaultConsultationDurationMin
  );

  const bookedAppointments = await Appointment.find({
    doctor: doctor._id,
    scheduledDate: dateStr,
    status: { $in: ACTIVE_BOOKING_STATUSES },
  })
    .select('startTime')
    .lean();

  const bookedStartTimes = new Set(
    bookedAppointments.map((a) => a.startTime)
  );
  const now = new Date();

  const slots = candidateSlots.map((slot) => {
    const slotDateTime = combineDateAndTime(dateStr, slot.startTime);
    const isPast = slotDateTime <= now;
    const isBooked = bookedStartTimes.has(slot.startTime);

    return {
      ...slot,
      isBooked,
      isPast,
      available: !isBooked && !isPast,
    };
  });

  return {
    date: dateStr,
    doctorId: doctor._id,
    isAvailableForBooking: true,
    slots,
  };
}

async function getMyDoctorSchedule(userId) {
  const doctor = await Doctor.findOne({ user: userId }).lean();
  if (!doctor) {
    throw new ApiError(404, 'Doctor profile not found for current user');
  }
  const schedule = await ensureDoctorSchedule(doctor._id);
  return {
    doctor,
    schedule: schedule.toJSON(),
  };
}

async function updateDoctorSchedule(doctorId, payload, req) {
  const doctor = await Doctor.findById(doctorId);
  if (!doctor) {
    throw new ApiError(404, 'Doctor profile not found');
  }

  const schedule = await ensureDoctorSchedule(doctor._id);

  if (payload.weeklySlots !== undefined) {
    schedule.weeklySlots = payload.weeklySlots;
  }
  if (payload.dateOverrides !== undefined) {
    schedule.dateOverrides = payload.dateOverrides;
  }

  await schedule.save();

  await recordAuditLog({
    req,
    action: 'DOCTOR_SCHEDULE_UPDATED',
    resourceType: 'DoctorSchedule',
    resourceId: schedule._id,
    status: 'SUCCESS',
    metadata: { doctorId: String(doctor._id) },
  });

  return schedule.toJSON();
}

async function updateMyDoctorSchedule(userId, payload, req) {
  const doctor = await Doctor.findOne({ user: userId });
  if (!doctor) {
    throw new ApiError(404, 'Doctor profile not found for current user');
  }
  return updateDoctorSchedule(doctor._id, payload, req);
}

module.exports = {
  ensureDoctorSchedule,
  listDoctors,
  getDoctorById,
  getDoctorAvailableSlots,
  getMyDoctorSchedule,
  updateMyDoctorSchedule,
  updateDoctorSchedule,
};
