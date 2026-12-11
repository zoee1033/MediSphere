const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const queueService = require('../services/queue.service');

const checkIn = asyncHandler(async (req, res) => {
  const token = await queueService.checkInAppointment(
    req.params.appointmentId,
    req.body,
    req
  );
  return ApiResponse.created(res, token, 'Patient checked in and token issued');
});

const registerWalkIn = asyncHandler(async (req, res) => {
  const token = await queueService.registerWalkIn(req.body, req);
  return ApiResponse.created(
    res,
    token,
    'Walk-in patient registered and queue token issued'
  );
});

const getQueue = asyncHandler(async (req, res) => {
  const snapshot = await queueService.getQueueSnapshot(req.query, req.user);
  return ApiResponse.ok(res, snapshot, 'Queue snapshot retrieved');
});

const updateTokenStatus = asyncHandler(async (req, res) => {
  const token = await queueService.updateQueueTokenStatus(
    req.params.tokenId,
    req.body,
    req
  );
  return ApiResponse.ok(res, token, 'Queue token updated');
});

const validateQrToken = asyncHandler(async (req, res) => {
  const result = await queueService.validateQrCheckInToken(
    req.body.qrToken,
    req
  );
  return ApiResponse.ok(res, result, 'QR check-in pass verified');
});

const confirmQrCheckIn = asyncHandler(async (req, res) => {
  const token = await queueService.confirmQrCheckIn(req.body, req);
  return ApiResponse.created(
    res,
    token,
    'QR appointment checked in and queue token issued'
  );
});

const registerEmergency = asyncHandler(async (req, res) => {
  const emergencyCase = await queueService.registerEmergencyCase(req.body, req);
  return ApiResponse.created(
    res,
    emergencyCase,
    'Emergency case registered in priority triage lane'
  );
});

const listEmergency = asyncHandler(async (req, res) => {
  const cases = await queueService.listEmergencyCases(req.query);
  return ApiResponse.ok(res, cases, 'Emergency triage cases retrieved');
});

const updateEmergencyStatus = asyncHandler(async (req, res) => {
  const updated = await queueService.updateEmergencyCaseStatus(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, updated, 'Emergency case status updated');
});

module.exports = {
  checkIn,
  registerWalkIn,
  validateQrToken,
  confirmQrCheckIn,
  registerEmergency,
  listEmergency,
  updateEmergencyStatus,
  getQueue,
  updateTokenStatus,
};
