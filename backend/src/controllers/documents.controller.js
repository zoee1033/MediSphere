const fs = require('fs');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const documentsService = require('../services/documents.service');

const searchPatients = asyncHandler(async (req, res) => {
  const patients = await documentsService.searchPatientsForDocuments({
    search: req.query.search || '',
    limit: Number(req.query.limit) || 20,
  });
  return ApiResponse.ok(res, patients, 'Patients retrieved');
});

const getPatientContext = asyncHandler(async (req, res) => {
  const context = await documentsService.getPatientEncounterContext(
    req.params.patientId,
    req.user
  );
  return ApiResponse.ok(res, context, 'Patient clinical encounter context retrieved');
});

const uploadDocument = asyncHandler(async (req, res) => {
  const doc = await documentsService.uploadPatientDocument(
    req.body,
    req.file,
    req
  );
  return ApiResponse.created(res, doc, 'Patient document uploaded securely');
});

const listDocuments = asyncHandler(async (req, res) => {
  const docs = await documentsService.listPatientDocuments(req.query, req.user);
  return ApiResponse.ok(res, docs, 'Patient documents retrieved');
});

const getDocumentById = asyncHandler(async (req, res) => {
  const doc = await documentsService.getDocumentDetails(req.params.id, req.user);
  return ApiResponse.ok(res, doc, 'Document metadata retrieved');
});

const downloadDocumentFile = asyncHandler(async (req, res) => {
  const info = await documentsService.getDocumentStreamInfo(req.params.id, req);
  const inline = req.query.disposition !== 'attachment';
  const safeName = String(info.originalFileName || `${info.documentNumber}`).replace(/["\r\n]/g, '_');

  res.setHeader('Content-Type', info.mimeType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader(
    'Content-Disposition',
    `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`
  );
  return fs.createReadStream(info.filePath).pipe(res);
});

const verifyDocument = asyncHandler(async (req, res) => {
  const updated = await documentsService.verifyPatientDocument(
    req.params.id,
    req.body,
    req
  );
  return ApiResponse.ok(res, updated, 'Document clinically verified by physician');
});

module.exports = {
  searchPatients,
  getPatientContext,
  uploadDocument,
  listDocuments,
  getDocumentById,
  downloadDocumentFile,
  verifyDocument,
};
