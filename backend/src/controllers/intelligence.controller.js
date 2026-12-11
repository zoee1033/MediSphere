const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const intelligenceService = require('../services/intelligence.service');

const getOverview = asyncHandler(async (req, res) => {
  const data = await intelligenceService.getPredictiveOverview(
    req.query.horizonHours,
    req.user
  );
  return ApiResponse.ok(res, data, 'Predictive overview retrieved');
});

const generateRecommendations = asyncHandler(async (req, res) => {
  const data = await intelligenceService.generateRecommendations(req);
  return ApiResponse.ok(
    res,
    data,
    'Candidate recommendations generated for human review'
  );
});

const reviewRecommendation = asyncHandler(async (req, res) => {
  const updated = await intelligenceService.reviewRecommendation(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, updated, 'Recommendation review recorded');
});

const runSimulation = asyncHandler(async (req, res) => {
  const result = await intelligenceService.simulateEmergency(req.body, req);
  return ApiResponse.ok(res, result, 'Emergency scenario simulation complete');
});

const getReports = asyncHandler(async (req, res) => {
  const report = await intelligenceService.getOperationalReports(req.user);
  return ApiResponse.ok(res, report, 'Operational report retrieved');
});

const getSettings = asyncHandler(async (req, res) => {
  const settings = await intelligenceService.getOrCreateSettings();
  return ApiResponse.ok(res, settings.toJSON(), 'System settings retrieved');
});

const updateSettings = asyncHandler(async (req, res) => {
  const settings = await intelligenceService.updateSystemSettings(
    req.body,
    req
  );
  return ApiResponse.ok(res, settings, 'System settings updated');
});

module.exports = {
  getOverview,
  generateRecommendations,
  reviewRecommendation,
  runSimulation,
  getReports,
  getSettings,
  updateSettings,
};
