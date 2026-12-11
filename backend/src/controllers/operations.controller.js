const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const operationsService = require('../services/operations.service');

const getBeds = asyncHandler(async (req, res) => {
  const beds = await operationsService.listBeds(req.query);
  return ApiResponse.ok(res, beds, 'Beds retrieved');
});

const createBed = asyncHandler(async (req, res) => {
  const bed = await operationsService.createBed(req.body, req);
  return ApiResponse.created(res, bed, 'Bed created successfully');
});

const updateBedStatus = asyncHandler(async (req, res) => {
  const bed = await operationsService.updateBedStatus(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, bed, 'Bed status updated');
});

const getAdmissions = asyncHandler(async (req, res) => {
  const admissions = await operationsService.listAdmissions(req.query);
  return ApiResponse.ok(res, admissions, 'Admissions retrieved');
});

const admitPatient = asyncHandler(async (req, res) => {
  const admission = await operationsService.admitPatient(req.body, req);
  return ApiResponse.created(res, admission, 'Patient admitted successfully');
});

const transferAdmission = asyncHandler(async (req, res) => {
  const admission = await operationsService.transferAdmission(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, admission, 'Patient transferred successfully');
});

const dischargeAdmission = asyncHandler(async (req, res) => {
  const admission = await operationsService.dischargeAdmission(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, admission, 'Patient discharged successfully');
});

const addNursingTask = asyncHandler(async (req, res) => {
  const admission = await operationsService.addNursingTask(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.created(res, admission, 'Nursing task added');
});

const updateNursingTask = asyncHandler(async (req, res) => {
  const admission = await operationsService.updateNursingTask(
    req.params.id,
    req.params.taskId,
    req.body,
    req
  );
  return ApiResponse.ok(res, admission, 'Nursing task updated');
});

const getShifts = asyncHandler(async (req, res) => {
  const shifts = await operationsService.listShifts(req.query, req.user);
  return ApiResponse.ok(res, shifts, 'Shifts retrieved');
});

const createShift = asyncHandler(async (req, res) => {
  const shift = await operationsService.createShift(req.body, req);
  return ApiResponse.created(res, shift, 'Shift assigned successfully');
});

const updateShiftStatus = asyncHandler(async (req, res) => {
  const shift = await operationsService.updateShiftStatus(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, shift, 'Shift status updated');
});

const getTheatres = asyncHandler(async (req, res) => {
  const theatres = await operationsService.listOperationTheatres();
  return ApiResponse.ok(res, theatres, 'Operation theatres retrieved');
});

const createTheatre = asyncHandler(async (req, res) => {
  const ot = await operationsService.createOperationTheatre(req.body, req);
  return ApiResponse.created(res, ot, 'Operation theatre created');
});

const updateTheatreStatus = asyncHandler(async (req, res) => {
  const ot = await operationsService.updateOperationTheatreStatus(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, ot, 'Operation theatre status updated');
});

const scheduleSurgery = asyncHandler(async (req, res) => {
  const ot = await operationsService.scheduleSurgery(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.created(res, ot, 'Surgery scheduled');
});

const getCommandCenter = asyncHandler(async (req, res) => {
  const data = await operationsService.getCommandCenterData(req.user);
  return ApiResponse.ok(res, data, 'Command center telemetry retrieved');
});

module.exports = {
  getBeds,
  createBed,
  updateBedStatus,
  getAdmissions,
  admitPatient,
  transferAdmission,
  dischargeAdmission,
  addNursingTask,
  updateNursingTask,
  getShifts,
  createShift,
  updateShiftStatus,
  getTheatres,
  createTheatre,
  updateTheatreStatus,
  scheduleSurgery,
  getCommandCenter,
};
