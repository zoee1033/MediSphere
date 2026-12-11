const ROLES = Object.freeze({
  PATIENT: 'patient',
  DOCTOR: 'doctor',
  NURSE: 'nurse',
  RECEPTIONIST: 'receptionist',
  DEPARTMENT_HEAD: 'department_head',
  ADMINISTRATOR: 'administrator',
});

const ALL_ROLES = Object.freeze(Object.values(ROLES));

const APPOINTMENT_STATUSES = Object.freeze({
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  CHECKED_IN: 'CHECKED_IN',
  WAITING: 'WAITING',
  IN_CONSULTATION: 'IN_CONSULTATION',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  NO_SHOW: 'NO_SHOW',
});

const ALL_APPOINTMENT_STATUSES = Object.freeze(
  Object.values(APPOINTMENT_STATUSES)
);

module.exports = {
  ROLES,
  ALL_ROLES,
  APPOINTMENT_STATUSES,
  ALL_APPOINTMENT_STATUSES,
};
