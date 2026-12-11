const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const appointmentsService = require('../services/appointments.service');

const createAppointment = asyncHandler(async (req, res) => {
  const appointment = await appointmentsService.createAppointment(req.body, req);
  return ApiResponse.created(
    res,
    appointment,
    'Appointment booked successfully'
  );
});

const getAppointments = asyncHandler(async (req, res) => {
  const result = await appointmentsService.listAppointments(req.query, req.user);
  return ApiResponse.ok(
    res,
    result.items,
    'Appointments retrieved',
    result.meta
  );
});

const rescheduleAppointment = asyncHandler(async (req, res) => {
  const appointment = await appointmentsService.rescheduleAppointment(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(
    res,
    appointment,
    'Appointment rescheduled successfully'
  );
});

const cancelAppointment = asyncHandler(async (req, res) => {
  const appointment = await appointmentsService.cancelAppointment(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(
    res,
    appointment,
    'Appointment cancelled successfully'
  );
});

const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const appointment = await appointmentsService.updateAppointmentStatus(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(
    res,
    appointment,
    'Appointment status updated successfully'
  );
});

const searchPatients = asyncHandler(async (req, res) => {
  const patients = await appointmentsService.searchPatientsForBooking(req.query);
  return ApiResponse.ok(res, patients, 'Patients retrieved');
});

const issueAppointmentQr = asyncHandler(async (req, res) => {
  const pass = await appointmentsService.issueAppointmentQrPass(
    req.params.id,
    req
  );
  return ApiResponse.ok(res, pass, 'QR check-in pass issued');
});

module.exports = {
  createAppointment,
  getAppointments,
  rescheduleAppointment,
  issueAppointmentQr,
  cancelAppointment,
  updateAppointmentStatus,
  searchPatients,
};
