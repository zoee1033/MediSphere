const Consultation = require('../models/Consultation.model');
const Prescription = require('../models/Prescription.model');
const LabReport = require('../models/LabReport.model');
const PatientDocument = require('../models/PatientDocument.model');
const Appointment = require('../models/Appointment.model');
const Admission = require('../models/Admission.model');
const QueueToken = require('../models/QueueToken.model');
const { QUEUE_TOKEN_STATUSES } = require('../models/QueueToken.model');
const Patient = require('../models/Patient.model');
const Doctor = require('../models/Doctor.model');
const { NOTIFICATION_TYPES } = require('../models/Notification.model');
const { APPOINTMENT_STATUSES, ROLES } = require('../config/roles');
const ApiError = require('../utils/ApiError');
const { computeInvoiceBreakdown } = require('../utils/currency');
const { createNotification } = require('./notifications.service');
const { recordAuditLog } = require('./audit.service');

async function getDoctorForUser(userId) {
  const doctor = await Doctor.findOne({ user: userId }).populate(
    'user',
    'fullName'
  );
  if (!doctor) {
    throw new ApiError(404, 'Doctor profile not found for current user');
  }
  return doctor;
}

async function getPatientForUser(userId) {
  const patient = await Patient.findOne({ user: userId }).populate(
    'user',
    'fullName email phone'
  );
  if (!patient) {
    throw new ApiError(404, 'Patient profile not found for current user');
  }
  return patient;
}

async function assertDoctorCareRelationship(doctorId, patientId) {
  const [hasAppointment, hasConsultation] = await Promise.all([
    Appointment.exists({ doctor: doctorId, patient: patientId }),
    Consultation.exists({ doctor: doctorId, patient: patientId }),
  ]);

  if (!hasAppointment && !hasConsultation) {
    throw new ApiError(
      403,
      'Access denied: you do not have an authorized care relationship with this patient'
    );
  }
}

async function listDoctorAuthorizedPatients(userId, search = '') {
  const doctor = await getDoctorForUser(userId);

  const [aptPatients, conPatients] = await Promise.all([
    Appointment.distinct('patient', { doctor: doctor._id }),
    Consultation.distinct('patient', { doctor: doctor._id }),
  ]);

  const uniqueIds = Array.from(
    new Set([...aptPatients, ...conPatients].map((id) => String(id)))
  );

  if (uniqueIds.length === 0) return [];

  const patients = await Patient.find({ _id: { $in: uniqueIds } })
    .populate('user', 'fullName email phone')
    .sort({ updatedAt: -1 })
    .lean();

  const q = search.trim().toLowerCase();
  return patients.filter((p) => {
    if (!q) return true;
    const name = (p.user?.fullName || p.walkInName || '').toLowerCase();
    const mrn = (p.mrn || '').toLowerCase();
    return name.includes(q) || mrn.includes(q);
  });
}

async function getAuthorizedPatientHistory(patientId, reqUser) {
  const patient = await Patient.findById(patientId)
    .populate('user', 'fullName email phone')
    .lean();

  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }

  if (reqUser.role === ROLES.PATIENT) {
    const ownPatient = await getPatientForUser(reqUser._id);
    if (String(ownPatient._id) !== String(patient._id)) {
      throw new ApiError(403, 'Not authorized to view another patient’s records');
    }
  } else if (reqUser.role === ROLES.DOCTOR) {
    const doctor = await getDoctorForUser(reqUser._id);
    await assertDoctorCareRelationship(doctor._id, patient._id);
  } else if (reqUser.role !== ROLES.ADMINISTRATOR) {
    throw new ApiError(403, 'Insufficient permissions to inspect patient history');
  }

  const [consultations, prescriptions, labReports, appointments, documents] =
    await Promise.all([
      Consultation.find({ patient: patient._id })
        .populate({
          path: 'doctor',
          select: 'specialization user',
          populate: { path: 'user', select: 'fullName' },
        })
        .populate('department', 'name code')
        .sort({ createdAt: -1 })
        .lean(),
      Prescription.find({ patient: patient._id })
        .populate({
          path: 'doctor',
          select: 'specialization user',
          populate: { path: 'user', select: 'fullName' },
        })
        .populate('consultation', 'consultationNumber diagnosis')
        .sort({ createdAt: -1 })
        .lean(),
      LabReport.find({ patient: patient._id })
        .populate({
          path: 'orderedByDoctor',
          select: 'specialization user',
          populate: { path: 'user', select: 'fullName' },
        })
        .populate({
          path: 'reviewedByDoctor',
          select: 'user',
          populate: { path: 'user', select: 'fullName' },
        })
        .sort({ createdAt: -1 })
        .lean(),
      Appointment.find({ patient: patient._id })
        .populate('department', 'name')
        .populate({
          path: 'doctor',
          select: 'specialization user',
          populate: { path: 'user', select: 'fullName' },
        })
        .sort({ scheduledStartAt: -1 })
        .limit(20)
        .lean(),
      PatientDocument.find({ patient: patient._id, isArchived: false })
        .populate({
          path: 'doctor',
          select: 'specialization user',
          populate: { path: 'user', select: 'fullName' },
        })
        .populate('uploadedBy', 'fullName role')
        .sort({ createdAt: -1 })
        .lean(),
    ]);

  return {
    patient,
    consultations,
    prescriptions,
    labReports,
    appointments,
    documents,
  };
}

async function createConsultation(payload, req) {
  const doctor = await getDoctorForUser(req.user._id);

  let appointment = null;
  let patient = null;

  if (payload.appointmentId) {
    appointment = await Appointment.findById(payload.appointmentId);
    if (!appointment) {
      throw new ApiError(404, 'Linked appointment not found');
    }
    if (String(appointment.doctor) !== String(doctor._id)) {
      throw new ApiError(
        403,
        'You can only record consultations for your own assigned appointments'
      );
    }
    patient = await Patient.findById(appointment.patient).populate(
      'user',
      'fullName'
    );
  } else if (payload.patientId) {
    await assertDoctorCareRelationship(doctor._id, payload.patientId);
    patient = await Patient.findById(payload.patientId).populate(
      'user',
      'fullName'
    );
  } else {
    throw new ApiError(
      400,
      'Either appointmentId or patientId is required to create a consultation'
    );
  }

  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }

  const consultationFee = Number(doctor.consultationFee || 0);
  const additionalCharges = Number(payload.additionalCharges || 0);
  const lineItems = [
    {
      description: `Consultation — ${doctor.user?.fullName || 'Physician'} (${doctor.specialization || 'OPD'})`,
      category: 'CONSULTATION',
      quantity: 1,
      unitPrice: consultationFee,
      amount: consultationFee,
    },
  ];
  if (additionalCharges > 0) {
    lineItems.push({
      description: 'Clinical Procedures / Additional Charges',
      category: 'PROCEDURE',
      quantity: 1,
      unitPrice: additionalCharges,
      amount: additionalCharges,
    });
  }
  for (const extra of payload.extraItems || []) {
    lineItems.push({
      description: extra.description,
      category: extra.category || 'OTHER',
      quantity: extra.quantity || 1,
      unitPrice: Number(extra.unitPrice || 0),
    });
  }

  const breakdown = computeInvoiceBreakdown({
    lineItems,
    discountAmount: payload.discountAmount || 0,
    taxPercent: payload.taxPercent || 0,
    paidAmount: 0,
    paymentStatus: 'PENDING',
  });

  let consultation;
  try {
    consultation = await Consultation.create({
      appointment: appointment ? appointment._id : undefined,
      patient: patient._id,
      doctor: doctor._id,
      department: appointment?.department || doctor.department,
      chiefComplaint: payload.chiefComplaint,
      vitals: payload.vitals || {},
      clinicalNotes: payload.clinicalNotes || '',
      diagnosis: payload.diagnosis,
      icdCode: payload.icdCode || '',
      followUpDate: payload.followUpDate || null,
      followUpInstructions: payload.followUpInstructions || '',
      billing: {
        currency: breakdown.currency,
        lineItems: breakdown.lineItems,
        consultationFee,
        additionalCharges,
        subtotal: breakdown.subtotal,
        discountAmount: breakdown.discountAmount,
        taxPercent: breakdown.taxPercent,
        taxAmount: breakdown.taxAmount,
        totalAmount: breakdown.totalAmount,
        paidAmount: breakdown.paidAmount,
        paymentStatus: breakdown.paymentStatus,
      },
      status: 'COMPLETED',
      completedAt: new Date(),
    });
  } catch (err) {
    if (err && err.code === 11000 && err.keyPattern?.appointment) {
      throw new ApiError(
        409,
        'A consultation record already exists for this appointment'
      );
    }
    throw err;
  }

  if (appointment && payload.completeAppointment !== false) {
    appointment.status = APPOINTMENT_STATUSES.COMPLETED;
    await appointment.save();

    await QueueToken.updateOne(
      {
        appointment: appointment._id,
        status: {
          $in: [
            QUEUE_TOKEN_STATUSES.WAITING,
            QUEUE_TOKEN_STATUSES.CALLED,
            QUEUE_TOKEN_STATUSES.IN_CONSULTATION,
          ],
        },
      },
      {
        $set: {
          status: QUEUE_TOKEN_STATUSES.COMPLETED,
          completedAt: new Date(),
        },
      }
    );
  }

  const populated = await Consultation.findById(consultation._id)
    .populate({
      path: 'patient',
      select: 'mrn walkInName gender bloodGroup user',
      populate: { path: 'user', select: 'fullName email phone' },
    })
    .populate({
      path: 'doctor',
      select: 'specialization employeeId user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate('department', 'name code')
    .lean();

  if (patient.user?._id) {
    await createNotification({
      recipientUserId: patient.user._id,
      type: NOTIFICATION_TYPES.CONSULTATION_COMPLETED,
      title: `Consultation Summary Ready (${consultation.consultationNumber})`,
      message: `${doctor.user?.fullName || 'Your doctor'} recorded your consultation summary and diagnosis.`,
      relatedResourceType: 'Consultation',
      relatedResourceId: consultation._id,
    });
  }

  await recordAuditLog({
    req,
    action: 'CONSULTATION_CREATED',
    resourceType: 'Consultation',
    resourceId: consultation._id,
    status: 'SUCCESS',
    metadata: {
      consultationNumber: consultation.consultationNumber,
      patientId: String(patient._id),
      invoiceNumber: consultation.billing.invoiceNumber,
    },
  });

  return populated;
}

async function listConsultations(user) {
  const filter = {};
  if (user.role === ROLES.PATIENT) {
    const patient = await getPatientForUser(user._id);
    filter.patient = patient._id;
  } else if (user.role === ROLES.DOCTOR) {
    const doctor = await getDoctorForUser(user._id);
    filter.doctor = doctor._id;
  }

  return Consultation.find(filter)
    .populate({
      path: 'patient',
      select: 'mrn walkInName gender bloodGroup user',
      populate: { path: 'user', select: 'fullName email phone' },
    })
    .populate({
      path: 'doctor',
      select: 'specialization employeeId user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate('department', 'name code')
    .populate('appointment', 'appointmentNumber scheduledDate startTime')
    .sort({ createdAt: -1 })
    .lean();
}

async function createPrescription(payload, req) {
  const doctor = await getDoctorForUser(req.user._id);
  const consultation = await Consultation.findById(payload.consultationId);

  if (!consultation) {
    throw new ApiError(404, 'Consultation not found');
  }
  if (String(consultation.doctor) !== String(doctor._id)) {
    throw new ApiError(
      403,
      'You can only create prescriptions for your own consultations'
    );
  }

  const patient = await Patient.findById(consultation.patient).populate(
    'user',
    'fullName'
  );

  const prescription = await Prescription.create({
    consultation: consultation._id,
    patient: consultation.patient,
    doctor: doctor._id,
    medications: payload.medications,
    generalInstructions: payload.generalInstructions || '',
    validUntil: payload.validUntil ? new Date(payload.validUntil) : null,
  });

  const populated = await Prescription.findById(prescription._id)
    .populate({
      path: 'patient',
      select: 'mrn walkInName user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate({
      path: 'doctor',
      select: 'specialization user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate('consultation', 'consultationNumber diagnosis')
    .lean();

  if (patient?.user?._id) {
    await createNotification({
      recipientUserId: patient.user._id,
      type: NOTIFICATION_TYPES.SYSTEM_ALERT,
      title: `New Prescription Issued (${prescription.prescriptionNumber})`,
      message: `${doctor.user?.fullName || 'Your doctor'} prescribed ${payload.medications.length} medication(s).`,
      relatedResourceType: 'Prescription',
      relatedResourceId: prescription._id,
    });
  }

  await recordAuditLog({
    req,
    action: 'PRESCRIPTION_CREATED',
    resourceType: 'Prescription',
    resourceId: prescription._id,
    status: 'SUCCESS',
    metadata: {
      prescriptionNumber: prescription.prescriptionNumber,
      medicationCount: payload.medications.length,
    },
  });

  return populated;
}

async function listPrescriptions(user) {
  const filter = {};
  if (user.role === ROLES.PATIENT) {
    const patient = await getPatientForUser(user._id);
    filter.patient = patient._id;
  } else if (user.role === ROLES.DOCTOR) {
    const doctor = await getDoctorForUser(user._id);
    filter.doctor = doctor._id;
  }

  return Prescription.find(filter)
    .populate({
      path: 'patient',
      select: 'mrn walkInName user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate({
      path: 'doctor',
      select: 'specialization user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate('consultation', 'consultationNumber diagnosis')
    .sort({ createdAt: -1 })
    .lean();
}

async function orderLabReport(payload, req) {
  const doctor = await getDoctorForUser(req.user._id);
  await assertDoctorCareRelationship(doctor._id, payload.patientId);

  const report = await LabReport.create({
    consultation: payload.consultationId || null,
    patient: payload.patientId,
    orderedByDoctor: doctor._id,
    testName: payload.testName,
    testCategory: payload.testCategory,
    priority: payload.priority,
    labCharge: Number(payload.labCharge || 0),
    status: 'ORDERED',
  });

  await recordAuditLog({
    req,
    action: 'LAB_REPORT_ORDERED',
    resourceType: 'LabReport',
    resourceId: report._id,
    status: 'SUCCESS',
    metadata: { reportNumber: report.reportNumber, testName: report.testName },
  });

  return LabReport.findById(report._id)
    .populate({
      path: 'patient',
      select: 'mrn walkInName user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate({
      path: 'orderedByDoctor',
      select: 'specialization user',
      populate: { path: 'user', select: 'fullName' },
    })
    .lean();
}

async function listLabReports(user) {
  const filter = {};
  if (user.role === ROLES.PATIENT) {
    const patient = await getPatientForUser(user._id);
    filter.patient = patient._id;
  } else if (user.role === ROLES.DOCTOR) {
    const doctor = await getDoctorForUser(user._id);
    filter.orderedByDoctor = doctor._id;
  }

  return LabReport.find(filter)
    .populate({
      path: 'patient',
      select: 'mrn walkInName user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate({
      path: 'orderedByDoctor',
      select: 'specialization user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate({
      path: 'reviewedByDoctor',
      select: 'user',
      populate: { path: 'user', select: 'fullName' },
    })
    .sort({ createdAt: -1 })
    .lean();
}

async function updateLabResults(reportId, payload, req) {
  const report = await LabReport.findById(reportId);
  if (!report) {
    throw new ApiError(404, 'Lab report not found');
  }

  if (req.user.role === ROLES.DOCTOR) {
    const doctor = await getDoctorForUser(req.user._id);
    if (String(report.orderedByDoctor) !== String(doctor._id)) {
      throw new ApiError(403, 'Not authorized to update another doctor’s lab order');
    }
  }

  report.status = payload.status;
  report.summary = payload.summary || report.summary;
  if (payload.results && payload.results.length > 0) {
    report.results = payload.results;
  }
  await report.save();

  const patient = await Patient.findById(report.patient).populate('user', '_id');
  if (payload.status === 'RESULTS_READY' && patient?.user?._id) {
    await createNotification({
      recipientUserId: patient.user._id,
      type: NOTIFICATION_TYPES.SYSTEM_ALERT,
      title: `Lab Results Ready (${report.reportNumber})`,
      message: `Results for "${report.testName}" are now available and awaiting physician review.`,
      relatedResourceType: 'LabReport',
      relatedResourceId: report._id,
    });
  }

  await recordAuditLog({
    req,
    action: 'LAB_RESULTS_UPDATED',
    resourceType: 'LabReport',
    resourceId: report._id,
    status: 'SUCCESS',
    metadata: { reportNumber: report.reportNumber, status: report.status },
  });

  return LabReport.findById(report._id)
    .populate({
      path: 'patient',
      select: 'mrn walkInName user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate({
      path: 'orderedByDoctor',
      select: 'specialization user',
      populate: { path: 'user', select: 'fullName' },
    })
    .lean();
}

async function reviewLabReport(reportId, payload, req) {
  const doctor = await getDoctorForUser(req.user._id);
  const report = await LabReport.findById(reportId);

  if (!report) {
    throw new ApiError(404, 'Lab report not found');
  }
  if (String(report.orderedByDoctor) !== String(doctor._id)) {
    throw new ApiError(
      403,
      'You can only review lab reports ordered under your care'
    );
  }
  if (report.status === 'ORDERED') {
    throw new ApiError(
      400,
      'Lab results must be entered before physician review'
    );
  }

  report.status = 'REVIEWED';
  report.reviewedByDoctor = doctor._id;
  report.reviewedAt = new Date();
  report.doctorReviewNotes = payload.doctorReviewNotes;
  await report.save();

  const patient = await Patient.findById(report.patient).populate('user', '_id');
  if (patient?.user?._id) {
    await createNotification({
      recipientUserId: patient.user._id,
      type: NOTIFICATION_TYPES.SYSTEM_ALERT,
      title: `Lab Report Reviewed (${report.reportNumber})`,
      message: `${doctor.user?.fullName || 'Your doctor'} reviewed "${report.testName}".`,
      relatedResourceType: 'LabReport',
      relatedResourceId: report._id,
    });
  }

  await recordAuditLog({
    req,
    action: 'LAB_REPORT_REVIEWED',
    resourceType: 'LabReport',
    resourceId: report._id,
    status: 'SUCCESS',
    metadata: { reportNumber: report.reportNumber },
  });

  return LabReport.findById(report._id)
    .populate({
      path: 'patient',
      select: 'mrn walkInName user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate({
      path: 'orderedByDoctor',
      select: 'specialization user',
      populate: { path: 'user', select: 'fullName' },
    })
    .populate({
      path: 'reviewedByDoctor',
      select: 'user',
      populate: { path: 'user', select: 'fullName' },
    })
    .lean();
}

async function listBillingRecords(user) {
  const filter = {};
  if (user.role === ROLES.PATIENT) {
    const patient = await getPatientForUser(user._id);
    filter.patient = patient._id;
  }

  const [consultations, admissions] = await Promise.all([
    Consultation.find(filter)
      .select(
        'consultationNumber diagnosis billing createdAt patient doctor department appointment'
      )
      .populate({
        path: 'patient',
        select: 'mrn walkInName user',
        populate: { path: 'user', select: 'fullName' },
      })
      .populate({
        path: 'doctor',
        select: 'specialization user',
        populate: { path: 'user', select: 'fullName' },
      })
      .populate('department', 'name')
      .populate('appointment', 'appointmentNumber scheduledDate startTime')
      .sort({ createdAt: -1 })
      .lean(),
    Admission.find(filter)
      .select(
        'admissionNumber reasonForAdmission wardName admittedAt dischargedAt status billing createdAt patient admittingDoctor department bed'
      )
      .populate({
        path: 'patient',
        select: 'mrn walkInName user',
        populate: { path: 'user', select: 'fullName' },
      })
      .populate({
        path: 'admittingDoctor',
        select: 'specialization user',
        populate: { path: 'user', select: 'fullName' },
      })
      .populate('department', 'name')
      .populate('bed', 'bedNumber bedType wardName')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  const consultationInvoices = consultations.map((c) => {
    const total = Number(c.billing?.totalAmount || 0);
    const paidAmt =
      c.billing?.paymentStatus === 'PAID'
        ? total
        : Number(c.billing?.paidAmount || 0);
    return {
      ...c,
      recordType: 'CONSULTATION',
      billing: {
        ...c.billing,
        currency: c.billing?.currency || 'INR',
        subtotal: c.billing?.subtotal ?? total,
        discountAmount: c.billing?.discountAmount ?? 0,
        taxPercent: c.billing?.taxPercent ?? 0,
        taxAmount: c.billing?.taxAmount ?? 0,
        paidAmount: paidAmt,
        lineItems:
          c.billing?.lineItems?.length > 0
            ? c.billing.lineItems
            : [
                {
                  description: 'Consultation Fee',
                  category: 'CONSULTATION',
                  quantity: 1,
                  unitPrice: Number(c.billing?.consultationFee || total),
                  amount: Number(c.billing?.consultationFee || total),
                },
                ...(Number(c.billing?.additionalCharges || 0) > 0
                  ? [
                      {
                        description: 'Additional Clinical Charges',
                        category: 'PROCEDURE',
                        quantity: 1,
                        unitPrice: Number(c.billing.additionalCharges),
                        amount: Number(c.billing.additionalCharges),
                      },
                    ]
                  : []),
              ],
      },
    };
  });

  const admissionInvoices = admissions
    .filter((a) => a.billing && a.billing.invoiceNumber)
    .map((a) => {
      const total = Number(a.billing?.totalAmount || 0);
      const paidAmt =
        a.billing?.paymentStatus === 'PAID'
          ? total
          : Number(a.billing?.paidAmount || 0);
      return {
        _id: a._id,
        recordType: 'ADMISSION',
        consultationNumber: a.admissionNumber,
        diagnosis: `Inpatient Stay — ${a.wardName || a.bed?.wardName || 'Ward'} (${a.bed?.bedNumber || 'Bed'})`,
        patient: a.patient,
        doctor: a.admittingDoctor,
        department: a.department,
        createdAt: a.admittedAt || a.createdAt,
        billing: {
          ...a.billing,
          currency: a.billing?.currency || 'INR',
          subtotal: a.billing?.subtotal ?? total,
          discountAmount: a.billing?.discountAmount ?? 0,
          taxPercent: a.billing?.taxPercent ?? 0,
          taxAmount: a.billing?.taxAmount ?? 0,
          paidAmount: paidAmt,
        },
      };
    });

  const items = [...consultationInvoices, ...admissionInvoices].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  const totals = items.reduce(
    (acc, item) => {
      const amount = Number(item.billing?.totalAmount || 0);
      const status = item.billing?.paymentStatus || 'PENDING';
      const paidAmt =
        status === 'PAID'
          ? amount
          : status === 'WAIVED'
          ? 0
          : Number(item.billing?.paidAmount || 0);

      acc.totalBilled += amount;
      acc.totalPaid += paidAmt;
      if (['PENDING', 'PARTIALLY_PAID'].includes(status)) {
        acc.totalPending += Math.max(0, amount - paidAmt);
      }
      return acc;
    },
    { currency: 'INR', totalBilled: 0, totalPaid: 0, totalPending: 0 }
  );

  return { items, summary: totals };
}

async function updateBillingStatus(recordId, payload, req) {
  let doc = await Consultation.findById(recordId);
  let resourceType = 'Consultation';
  if (!doc) {
    doc = await Admission.findById(recordId);
    resourceType = 'Admission';
  }
  if (!doc) {
    throw new ApiError(404, 'Invoice record not found');
  }

  const currentLineItems =
    doc.billing?.lineItems?.length > 0
      ? doc.billing.lineItems
      : [
          {
            description:
              resourceType === 'Admission'
                ? `Inpatient Ward Stay (${doc.wardName || 'Ward'})`
                : 'Consultation & Clinical Visit',
            category: resourceType === 'Admission' ? 'WARD' : 'CONSULTATION',
            quantity: 1,
            unitPrice: Number(doc.billing?.totalAmount || 0),
            amount: Number(doc.billing?.totalAmount || 0),
          },
        ];

  const breakdown = computeInvoiceBreakdown({
    lineItems: currentLineItems,
    discountAmount:
      payload.discountAmount !== undefined
        ? payload.discountAmount
        : doc.billing?.discountAmount || 0,
    taxPercent:
      payload.taxPercent !== undefined
        ? payload.taxPercent
        : doc.billing?.taxPercent || 0,
    paidAmount:
      payload.paidAmount !== undefined
        ? payload.paidAmount
        : payload.paymentStatus === 'PAID'
        ? undefined
        : doc.billing?.paidAmount || 0,
    paymentStatus: payload.paymentStatus,
  });

  doc.billing.currency = 'INR';
  doc.billing.lineItems = breakdown.lineItems;
  doc.billing.subtotal = breakdown.subtotal;
  doc.billing.discountAmount = breakdown.discountAmount;
  doc.billing.taxPercent = breakdown.taxPercent;
  doc.billing.taxAmount = breakdown.taxAmount;
  doc.billing.totalAmount = breakdown.totalAmount;
  doc.billing.paidAmount = breakdown.paidAmount;
  doc.billing.paymentStatus = breakdown.paymentStatus;
  doc.billing.paidAt =
    breakdown.paymentStatus === 'PAID' || breakdown.paymentStatus === 'PARTIALLY_PAID'
      ? new Date()
      : null;

  await doc.save();

  await recordAuditLog({
    req,
    action: 'BILLING_STATUS_UPDATED',
    resourceType,
    resourceId: doc._id,
    status: 'SUCCESS',
    metadata: {
      invoiceNumber: doc.billing.invoiceNumber,
      paymentStatus: doc.billing.paymentStatus,
      totalAmount: doc.billing.totalAmount,
      paidAmount: doc.billing.paidAmount,
    },
  });

  return doc.toJSON();
}

module.exports = {
  listDoctorAuthorizedPatients,
  getAuthorizedPatientHistory,
  createConsultation,
  listConsultations,
  createPrescription,
  listPrescriptions,
  orderLabReport,
  listLabReports,
  updateLabResults,
  reviewLabReport,
  listBillingRecords,
  updateBillingStatus,
};
