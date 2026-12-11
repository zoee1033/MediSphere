const fs = require('fs');
const PatientDocument = require('../models/PatientDocument.model');
const Patient = require('../models/Patient.model');
const Doctor = require('../models/Doctor.model');
const Appointment = require('../models/Appointment.model');
const Consultation = require('../models/Consultation.model');
const User = require('../models/User.model');
const { NOTIFICATION_TYPES } = require('../models/Notification.model');
const { ROLES } = require('../config/roles');
const ApiError = require('../utils/ApiError');
const {
  saveValidatedDocumentFile,
  resolveDocumentFilePath,
} = require('../middleware/upload.middleware');
const { createNotification } = require('./notifications.service');
const { recordAuditLog } = require('./audit.service');

function populateDocumentQuery(query) {
  return query
    .populate({
      path: 'patient',
      select: 'mrn walkInName gender bloodGroup user',
      populate: { path: 'user', select: 'fullName email phone' },
    })
    .populate({
      path: 'doctor',
      select: 'employeeId specialization roomNumber user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate('appointment', 'appointmentNumber scheduledDate startTime status')
    .populate('consultation', 'consultationNumber diagnosis createdAt')
    .populate('uploadedBy', 'fullName role')
    .populate({
      path: 'reviewedByDoctor',
      select: 'user',
      populate: { path: 'user', select: 'fullName' },
    });
}

async function assertDoctorCanAccessPatient(doctorId, patientId, docRecord = null) {
  if (docRecord && docRecord.doctor && String(docRecord.doctor) === String(doctorId)) {
    return true;
  }
  const [hasApt, hasCon] = await Promise.all([
    Appointment.exists({ doctor: doctorId, patient: patientId }),
    Consultation.exists({ doctor: doctorId, patient: patientId }),
  ]);
  return Boolean(hasApt || hasCon);
}

async function searchPatientsForDocuments({ search = '', limit = 20 }) {
  const userFilter = { role: ROLES.PATIENT, isActive: true };
  let matchingUserIds = [];

  if (search) {
    const users = await User.find({
      ...userFilter,
      $or: [
        { fullName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ],
    })
      .select('_id')
      .lean();
    matchingUserIds = users.map((u) => u._id);
  }

  const patientFilter = search
    ? {
        $or: [
          { mrn: { $regex: search, $options: 'i' } },
          { walkInName: { $regex: search, $options: 'i' } },
          { user: { $in: matchingUserIds } },
        ],
      }
    : {};

  return Patient.find(patientFilter)
    .populate('user', 'fullName email phone isActive')
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
}

async function getPatientEncounterContext(patientId, reqUser) {
  const patient = await Patient.findById(patientId)
    .populate('user', 'fullName email phone')
    .lean();
  if (!patient) throw new ApiError(404, 'Patient not found');

  if (reqUser.role === ROLES.DOCTOR) {
    const doctor = await Doctor.findOne({ user: reqUser._id }).select('_id').lean();
    if (!doctor || !(await assertDoctorCanAccessPatient(doctor._id, patient._id))) {
      throw new ApiError(403, 'No authorized care relationship with this patient');
    }
  }

  const [appointments, consultations] = await Promise.all([
    Appointment.find({ patient: patient._id })
      .populate({
        path: 'doctor',
        select: 'specialization user',
        populate: { path: 'user', select: 'fullName' },
      })
      .populate('department', 'name code')
      .sort({ scheduledStartAt: -1 })
      .limit(20)
      .lean(),
    Consultation.find({ patient: patient._id })
      .populate({
        path: 'doctor',
        select: 'specialization user',
        populate: { path: 'user', select: 'fullName' },
      })
      .populate('department', 'name code')
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);

  return { patient, appointments, consultations };
}

async function uploadPatientDocument(payload, file, req) {
  const patient = await Patient.findById(payload.patientId).populate(
    'user',
    '_id fullName'
  );
  if (!patient) {
    throw new ApiError(404, 'Selected patient not found');
  }

  let doctor = null;
  if (payload.doctorId) {
    doctor = await Doctor.findById(payload.doctorId).populate('user', '_id fullName');
    if (!doctor) throw new ApiError(404, 'Selected doctor not found');
  }

  let appointment = null;
  if (payload.appointmentId) {
    appointment = await Appointment.findById(payload.appointmentId);
    if (!appointment || String(appointment.patient) !== String(patient._id)) {
      throw new ApiError(400, 'Selected appointment does not belong to this patient');
    }
    if (!doctor && appointment.doctor) {
      doctor = await Doctor.findById(appointment.doctor).populate('user', '_id fullName');
    }
  }

  let consultation = null;
  if (payload.consultationId) {
    consultation = await Consultation.findById(payload.consultationId);
    if (!consultation || String(consultation.patient) !== String(patient._id)) {
      throw new ApiError(400, 'Selected consultation does not belong to this patient');
    }
    if (!doctor && consultation.doctor) {
      doctor = await Doctor.findById(consultation.doctor).populate('user', '_id fullName');
    }
  }

  const stored = saveValidatedDocumentFile(file);

  let doc;
  try {
    doc = await PatientDocument.create({
      patient: patient._id,
      doctor: doctor ? doctor._id : null,
      appointment: appointment ? appointment._id : null,
      consultation: consultation ? consultation._id : null,
      uploadedBy: req.user._id,
      uploadedByRole: req.user.role,
      documentType: payload.documentType,
      title: payload.title,
      description: payload.description || '',
      sourceCategory:
        req.user.role === ROLES.NURSE ? 'NURSE_UPLOADED' : 'STAFF_UPLOADED',
      clinicalApprovalStatus:
        req.user.role === ROLES.DOCTOR
          ? 'DOCTOR_VERIFIED'
          : 'PENDING_DOCTOR_REVIEW',
      reviewedByDoctor:
        req.user.role === ROLES.DOCTOR && doctor ? doctor._id : null,
      reviewedAt: req.user.role === ROLES.DOCTOR ? new Date() : null,
      storageKey: stored.storageKey,
      originalFileName: file.originalname || `${payload.documentType.toLowerCase()}`,
      mimeType: stored.detectedMime,
      sizeBytes: stored.sizeBytes,
      sha256Checksum: stored.sha256Checksum,
    });
  } catch (err) {
    try {
      fs.unlinkSync(resolveDocumentFilePath(stored.storageKey));
    } catch {
      // Ignore cleanup error
    }
    throw err;
  }

  const populated = await populateDocumentQuery(
    PatientDocument.findById(doc._id)
  ).lean();

  await recordAuditLog({
    req,
    action: 'DOCUMENT_UPLOADED',
    resourceType: 'PatientDocument',
    resourceId: doc._id,
    status: 'SUCCESS',
    metadata: {
      documentNumber: doc.documentNumber,
      documentType: doc.documentType,
      patientId: String(patient._id),
      doctorId: doctor ? String(doctor._id) : null,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
    },
  });

  if (patient.user?._id) {
    await createNotification({
      recipientUserId: patient.user._id,
      type: NOTIFICATION_TYPES.DOCUMENT_UPLOADED,
      title: `New Medical Document Added (${doc.documentNumber})`,
      message: `${doc.title} (${doc.documentType.replace('_', ' ')}) has been uploaded to your patient records.`,
      relatedResourceType: 'PatientDocument',
      relatedResourceId: doc._id,
    });
  }

  if (doctor?.user?._id && String(doctor.user._id) !== String(req.user._id)) {
    await createNotification({
      recipientUserId: doctor.user._id,
      type: NOTIFICATION_TYPES.DOCUMENT_UPLOADED,
      title: `Patient Document Uploaded (${doc.documentNumber})`,
      message: `${req.user.fullName} uploaded "${doc.title}" for ${patient.user?.fullName || patient.mrn}.`,
      relatedResourceType: 'PatientDocument',
      relatedResourceId: doc._id,
    });
  }

  return populated;
}

async function listPatientDocuments(query, reqUser) {
  const filter = { isArchived: false };
  if (query.documentType) filter.documentType = query.documentType;

  if (reqUser.role === ROLES.PATIENT) {
    const ownPatient = await Patient.findOne({ user: reqUser._id }).select('_id').lean();
    if (!ownPatient) return [];
    filter.patient = ownPatient._id;
  } else if (reqUser.role === ROLES.DOCTOR) {
    const doctor = await Doctor.findOne({ user: reqUser._id }).select('_id').lean();
    if (!doctor) return [];

    if (query.patientId) {
      const allowed = await assertDoctorCanAccessPatient(doctor._id, query.patientId);
      if (!allowed) {
        throw new ApiError(403, 'Not authorized to view documents for this patient');
      }
      filter.patient = query.patientId;
    } else {
      const [aptPatients, conPatients] = await Promise.all([
        Appointment.distinct('patient', { doctor: doctor._id }),
        Consultation.distinct('patient', { doctor: doctor._id }),
      ]);
      filter.$or = [
        { doctor: doctor._id },
        { patient: { $in: [...aptPatients, ...conPatients] } },
      ];
    }
  } else if ([ROLES.NURSE, ROLES.ADMINISTRATOR].includes(reqUser.role)) {
    if (query.patientId) filter.patient = query.patientId;
    if (query.doctorId) filter.doctor = query.doctorId;
  } else {
    throw new ApiError(403, 'Insufficient permissions to access medical documents');
  }

  return populateDocumentQuery(
    PatientDocument.find(filter).sort({ createdAt: -1 })
  ).lean();
}

async function authorizeAndFetchDocument(documentId, reqUser, { includeStorageKey = false } = {}) {
  const q = PatientDocument.findById(documentId);
  if (includeStorageKey) q.select('+storageKey');
  const doc = await q;

  if (!doc || doc.isArchived) {
    throw new ApiError(404, 'Document not found');
  }

  if (reqUser.role === ROLES.PATIENT) {
    const ownPatient = await Patient.findOne({ user: reqUser._id }).select('_id').lean();
    if (!ownPatient || String(ownPatient._id) !== String(doc.patient)) {
      throw new ApiError(403, 'Not authorized to access another patient’s document');
    }
  } else if (reqUser.role === ROLES.DOCTOR) {
    const doctor = await Doctor.findOne({ user: reqUser._id }).select('_id').lean();
    if (!doctor || !(await assertDoctorCanAccessPatient(doctor._id, doc.patient, doc))) {
      throw new ApiError(403, 'Not authorized to access this patient’s document');
    }
  } else if (![ROLES.NURSE, ROLES.ADMINISTRATOR].includes(reqUser.role)) {
    throw new ApiError(403, 'Insufficient permissions to access medical documents');
  }

  return doc;
}

async function getDocumentDetails(documentId, reqUser) {
  await authorizeAndFetchDocument(documentId, reqUser);
  return populateDocumentQuery(PatientDocument.findById(documentId)).lean();
}

async function getDocumentStreamInfo(documentId, req) {
  const doc = await authorizeAndFetchDocument(documentId, req.user, {
    includeStorageKey: true,
  });

  const filePath = resolveDocumentFilePath(doc.storageKey);
  if (!fs.existsSync(filePath)) {
    throw new ApiError(404, 'Stored document file not found');
  }

  await recordAuditLog({
    req,
    action: 'DOCUMENT_ACCESSED',
    resourceType: 'PatientDocument',
    resourceId: doc._id,
    status: 'SUCCESS',
    metadata: {
      documentNumber: doc.documentNumber,
      documentType: doc.documentType,
    },
  });

  return {
    filePath,
    mimeType: doc.mimeType,
    originalFileName: doc.originalFileName,
    documentNumber: doc.documentNumber,
  };
}

async function verifyPatientDocument(documentId, payload, req) {
  const doctor = await Doctor.findOne({ user: req.user._id });
  if (!doctor) throw new ApiError(404, 'Doctor profile not found');

  const doc = await authorizeAndFetchDocument(documentId, req.user);
  doc.clinicalApprovalStatus = 'DOCTOR_VERIFIED';
  doc.reviewedByDoctor = doctor._id;
  doc.reviewedAt = new Date();
  doc.reviewNotes = payload.reviewNotes || 'Verified against clinical encounter';
  await doc.save();

  await recordAuditLog({
    req,
    action: 'DOCUMENT_CLINICALLY_VERIFIED',
    resourceType: 'PatientDocument',
    resourceId: doc._id,
    status: 'SUCCESS',
    metadata: { documentNumber: doc.documentNumber },
  });

  return populateDocumentQuery(PatientDocument.findById(doc._id)).lean();
}

module.exports = {
  searchPatientsForDocuments,
  getPatientEncounterContext,
  uploadPatientDocument,
  listPatientDocuments,
  getDocumentDetails,
  getDocumentStreamInfo,
  verifyPatientDocument,
};
