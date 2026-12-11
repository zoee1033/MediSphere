const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const clinicalService = require('../services/clinical.service');

const getAuthorizedPatients = asyncHandler(async (req, res) => {
  const patients = await clinicalService.listDoctorAuthorizedPatients(
    req.user._id,
    req.query.search || ''
  );
  return ApiResponse.ok(res, patients, 'Authorized patients retrieved');
});

const getPatientHistory = asyncHandler(async (req, res) => {
  const history = await clinicalService.getAuthorizedPatientHistory(
    req.params.patientId,
    req.user
  );
  return ApiResponse.ok(res, history, 'Patient clinical history retrieved');
});

const createConsultation = asyncHandler(async (req, res) => {
  const consultation = await clinicalService.createConsultation(req.body, req);
  return ApiResponse.created(
    res,
    consultation,
    'Consultation record saved successfully'
  );
});

const getConsultations = asyncHandler(async (req, res) => {
  const items = await clinicalService.listConsultations(req.user);
  return ApiResponse.ok(res, items, 'Consultations retrieved');
});

const createPrescription = asyncHandler(async (req, res) => {
  const rx = await clinicalService.createPrescription(req.body, req);
  return ApiResponse.created(res, rx, 'Prescription created successfully');
});

const getPrescriptions = asyncHandler(async (req, res) => {
  const items = await clinicalService.listPrescriptions(req.user);
  return ApiResponse.ok(res, items, 'Prescriptions retrieved');
});

const orderLabReport = asyncHandler(async (req, res) => {
  const report = await clinicalService.orderLabReport(req.body, req);
  return ApiResponse.created(res, report, 'Lab test ordered successfully');
});

const getLabReports = asyncHandler(async (req, res) => {
  const items = await clinicalService.listLabReports(req.user);
  return ApiResponse.ok(res, items, 'Lab reports retrieved');
});

const updateLabResults = asyncHandler(async (req, res) => {
  const report = await clinicalService.updateLabResults(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, report, 'Lab results updated');
});

const reviewLabReport = asyncHandler(async (req, res) => {
  const report = await clinicalService.reviewLabReport(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, report, 'Lab report marked reviewed');
});

const getBilling = asyncHandler(async (req, res) => {
  const data = await clinicalService.listBillingRecords(req.user);
  return ApiResponse.ok(res, data, 'Billing records retrieved');
});

const patchBillingStatus = asyncHandler(async (req, res) => {
  const updated = await clinicalService.updateBillingStatus(
    req.params.consultationId,
    req.body,
    req
  );
  return ApiResponse.ok(res, updated, 'Billing status updated');
});

module.exports = {
  getAuthorizedPatients,
  getPatientHistory,
  createConsultation,
  getConsultations,
  createPrescription,
  getPrescriptions,
  orderLabReport,
  getLabReports,
  updateLabResults,
  reviewLabReport,
  getBilling,
  patchBillingStatus,
};
