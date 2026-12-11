const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const doctorsService = require('../services/doctors.service');

const getDoctors = asyncHandler(async (req, res) => {
  const result = await doctorsService.listDoctors(req.query);
  return ApiResponse.ok(res, result.items, 'Doctors retrieved', result.meta);
});

const getDoctorDetails = asyncHandler(async (req, res) => {
  const result = await doctorsService.getDoctorById(req.params.id);
  return ApiResponse.ok(res, result, 'Doctor profile retrieved');
});

const getDoctorSlots = asyncHandler(async (req, res) => {
  const result = await doctorsService.getDoctorAvailableSlots(
    req.params.id,
    req.query.date
  );
  return ApiResponse.ok(res, result, 'Doctor slots computed');
});

const getMySchedule = asyncHandler(async (req, res) => {
  const result = await doctorsService.getMyDoctorSchedule(req.user._id);
  return ApiResponse.ok(res, result, 'Doctor schedule retrieved');
});

const updateMySchedule = asyncHandler(async (req, res) => {
  const schedule = await doctorsService.updateMyDoctorSchedule(
    req.user._id,
    req.body,
    req
  );
  return ApiResponse.ok(res, schedule, 'Doctor schedule updated');
});

const updateScheduleByDoctorId = asyncHandler(async (req, res) => {
  const schedule = await doctorsService.updateDoctorSchedule(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, schedule, 'Doctor schedule updated');
});

module.exports = {
  getDoctors,
  getDoctorDetails,
  getDoctorSlots,
  getMySchedule,
  updateMySchedule,
  updateScheduleByDoctorId,
};
