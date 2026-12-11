/**
 * MediSphere Phase 10D Idempotent Demonstration Dataset Seeder
 *
 * IMPORTANT:
 * - Strictly additive and idempotent: NEVER deletes, resets, or overwrites real/existing records.
 * - All demo accounts use the `@medisphere-demo.in` domain (default demo password: `DemoPass@2026`).
 * - Clinical, pricing (INR), and triage records are fictional demonstration examples only.
 *
 * Run only after explicit review/approval:
 *   npm run seed:demo
 */

const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const { ROLES, APPOINTMENT_STATUSES } = require('../config/roles');
const { computeInvoiceBreakdown, DEMO_INR_TARIFFS } = require('./currency');
const { generateQrCheckInToken, computeQrExpiry } = require('./qrToken');
const { toLocalDateString, formatMinutesToTime, combineDateAndTime } = require('./timeSlots');

const User = require('../models/User.model');
const Department = require('../models/Department.model');
const Patient = require('../models/Patient.model');
const Doctor = require('../models/Doctor.model');
const DoctorSchedule = require('../models/DoctorSchedule.model');
const Staff = require('../models/Staff.model');
const Appointment = require('../models/Appointment.model');
const Consultation = require('../models/Consultation.model');
const Prescription = require('../models/Prescription.model');
const LabReport = require('../models/LabReport.model');
const Bed = require('../models/Bed.model');
const Admission = require('../models/Admission.model');
const EmergencyCase = require('../models/EmergencyCase.model');
const Shift = require('../models/Shift.model');
const OperationTheatre = require('../models/OperationTheatre.model');
const Notification = require('../models/Notification.model');
const { NOTIFICATION_TYPES } = require('../models/Notification.model');
const AuditLog = require('../models/AuditLog.model');

const DEMO_PASSWORD = process.env.MEDISPHERE_DEMO_PASSWORD || 'DemoPass@2026';

function addDays(baseDate, offsetDays) {
  const d = new Date(baseDate);
  d.setDate(d.getDate() + offsetDays);
  return d;
}

const DEPARTMENTS_SPEC = [
  { code: 'MED', name: 'General Medicine', floor: 'Ground Floor, Wing A', description: 'Primary adult medicine and preventive consultations' },
  { code: 'CARD', name: 'Cardiology', floor: '1st Floor, Wing B', description: 'Cardiac care, ECG, and non-invasive diagnostics' },
  { code: 'ORTH', name: 'Orthopaedics', floor: '2nd Floor, Wing A', description: 'Musculoskeletal injury, fracture, and joint clinic' },
  { code: 'PED', name: 'Paediatrics', floor: '1st Floor, Wing C', description: 'Child health, immunization, and paediatric urgent care' },
  { code: 'NEUR', name: 'Neurology', floor: '3rd Floor, Wing B', description: 'Neurological disorders, migraine, and stroke follow-up' },
  { code: 'DERM', name: 'Dermatology', floor: '2nd Floor, Wing C', description: 'Clinical dermatology and skin procedure outpatient wing' },
  { code: 'GYN', name: 'Gynaecology', floor: '3rd Floor, Wing A', description: 'Obstetrics, maternal wellness, and gynaecology clinic' },
  { code: 'EMG', name: 'Emergency', floor: 'Ground Floor, Trauma Bay', description: '24x7 emergency resuscitation and acute triage bay' },
  { code: 'RAD', name: 'Radiology', floor: 'Lower Ground, Imaging Wing', description: 'Digital X-ray, ultrasound, CT, and MRI imaging' },
  { code: 'LAB', name: 'Laboratory', floor: 'Lower Ground, Diagnostics', description: 'Pathology, haematology, biochemistry, and microbiology' },
];

const DOCTORS_SPEC = [
  { email: 'dr.demo1@medisphere-demo.in', fullName: 'Dr. Aarav Sharma', deptCode: 'MED', specialization: 'Internal Medicine', fee: DEMO_INR_TARIFFS.consultations.GENERAL, room: 'OPD-101', exp: 11 },
  { email: 'dr.demo2@medisphere-demo.in', fullName: 'Dr. Meera Iyer', deptCode: 'MED', specialization: 'Family & Metabolic Medicine', fee: DEMO_INR_TARIFFS.consultations.GENERAL, room: 'OPD-102', exp: 9 },
  { email: 'dr.demo3@medisphere-demo.in', fullName: 'Dr. Vikram Kulkarni', deptCode: 'CARD', specialization: 'Interventional Cardiology', fee: DEMO_INR_TARIFFS.consultations.SPECIALIST, room: 'CARD-201', exp: 15 },
  { email: 'dr.demo4@medisphere-demo.in', fullName: 'Dr. Ananya Sen', deptCode: 'CARD', specialization: 'Non-Invasive Cardiology', fee: DEMO_INR_TARIFFS.consultations.SPECIALIST, room: 'CARD-202', exp: 10 },
  { email: 'dr.demo5@medisphere-demo.in', fullName: 'Dr. Rohan Deshmukh', deptCode: 'ORTH', specialization: 'Joint & Trauma Surgery', fee: DEMO_INR_TARIFFS.consultations.SPECIALIST, room: 'ORTH-301', exp: 14 },
  { email: 'dr.demo6@medisphere-demo.in', fullName: 'Dr. Kavita Nair', deptCode: 'ORTH', specialization: 'Sports Orthopaedics', fee: DEMO_INR_TARIFFS.consultations.SPECIALIST, room: 'ORTH-302', exp: 8 },
  { email: 'dr.demo7@medisphere-demo.in', fullName: 'Dr.Siddharth Verma', deptCode: 'PED', specialization: 'General Paediatrics', fee: DEMO_INR_TARIFFS.consultations.GENERAL, room: 'PED-204', exp: 12 },
  { email: 'dr.demo8@medisphere-demo.in', fullName: 'Dr. Nidhi Joshi', deptCode: 'PED', specialization: 'Neonatology & Child Care', fee: DEMO_INR_TARIFFS.consultations.SPECIALIST, room: 'PED-205', exp: 9 },
  { email: 'dr.demo9@medisphere-demo.in', fullName: 'Dr. Arjun Menon', deptCode: 'NEUR', specialization: 'Clinical Neurology', fee: DEMO_INR_TARIFFS.consultations.SPECIALIST, room: 'NEUR-401', exp: 13 },
  { email: 'dr.demo10@medisphere-demo.in', fullName: 'Dr. Priya Chatterjee', deptCode: 'NEUR', specialization: 'Stroke & Headache Clinic', fee: DEMO_INR_TARIFFS.consultations.SPECIALIST, room: 'NEUR-402', exp: 10 },
  { email: 'dr.demo11@medisphere-demo.in', fullName: 'Dr. Sneha Kapoor', deptCode: 'DERM', specialization: 'Clinical Dermatology', fee: DEMO_INR_TARIFFS.consultations.GENERAL, room: 'DERM-305', exp: 7 },
  { email: 'dr.demo12@medisphere-demo.in', fullName: 'Dr.Farhan Siddiqui', deptCode: 'DERM', specialization: 'Dermatopathology', fee: DEMO_INR_TARIFFS.consultations.SPECIALIST, room: 'DERM-306', exp: 11 },
  { email: 'dr.demo13@medisphere-demo.in', fullName: 'Dr. Ritu Malhotra', deptCode: 'GYN', specialization: 'Obstetrics & Gynaecology', fee: DEMO_INR_TARIFFS.consultations.SPECIALIST, room: 'GYN-403', exp: 14 },
  { email: 'dr.demo14@medisphere-demo.in', fullName: 'Dr. Devika Rao', deptCode: 'EMG', specialization: 'Emergency Medicine', fee: DEMO_INR_TARIFFS.consultations.EMERGENCY, room: 'ER-BAY-1', exp: 12 },
  { email: 'dr.demo15@medisphere-demo.in', fullName: 'Dr. Nikhil Bansal', deptCode: 'RAD', specialization: 'Diagnostic Radiology', fee: DEMO_INR_TARIFFS.consultations.SPECIALIST, room: 'RAD-B1', exp: 9 },
  { email: 'dr.demo16@medisphere-demo.in', fullName: 'Dr. Shalini Krishnan', deptCode: 'LAB', specialization: 'Clinical Pathology', fee: DEMO_INR_TARIFFS.consultations.GENERAL, room: 'LAB-B2', exp: 10 },
];

const PATIENT_NAMES = [
  'Aarohi Patel', 'Vivaan Gupta', 'Ishaan Nair', 'Diya Menon', 'Kabir Verma',
  'Saanvi Kulkarni', 'Aditya Rao', 'Anika Joshi', 'Reyansh Iyer', 'Myra Singh',
  'Vihaan Deshmukh', 'Kiara Banerjee', 'Arnav Choudhary', 'Prisha Reddy', 'Sai Kiran',
  'Tara Bose', 'Rohan Mehta', 'Navya Krishnan', 'Dhruv Bhatia', 'Meera Pillai',
  'Karan Gill', 'Ishita Saxena', 'Yashwant Hegde', 'Nandini Trivedi', 'Harshvardhan Roy',
  'Pooja Nambiar', 'Siddhant Mishra', 'Rhea Gokhale', 'Tarun Chauhan', 'Shreya Das',
  'Manish Tiwari', 'Aarti Soni', 'Pranav Kaul', 'Komal Yadav', 'Nikhil Subramanian',
  'Swati Sengupta',
];

const BLOOD_GROUPS = ['A+', 'B+', 'O+', 'AB+', 'A-', 'B-', 'O-', 'AB-'];
const GENDERS = ['female', 'male', 'female', 'male'];

const CLINICAL_TEMPLATES = [
  { complaint: 'Seasonal viral fever and body ache (Fictional Demo)', diagnosis: 'Acute viral febrile illness', icd: 'B34.9', drug: 'Paracetamol 650mg', dosage: '1 tablet', freq: 'SOS / TDS after meals', days: 3, lab: 'Complete Blood Count (CBC)', cat: 'HEMATOLOGY', labFee: DEMO_INR_TARIFFS.diagnostics.CBC },
  { complaint: 'Mild exertional chest tightness & palpitations (Fictional Demo)', diagnosis: 'Stable effort angina evaluation', icd: 'I20.9', drug: 'Atorvastatin 10mg', dosage: '1 tablet', freq: 'Once nightly', days: 30, lab: '12-Lead ECG', cat: 'CARDIOLOGY', labFee: DEMO_INR_TARIFFS.diagnostics.ECG },
  { complaint: 'Right ankle sprain post stair slip (Fictional Demo)', diagnosis: 'Grade I lateral ankle ligament sprain', icd: 'S93.4', drug: 'Aceclofenac 100mg', dosage: '1 tablet', freq: 'Twice daily after food', days: 5, lab: 'Ankle X-Ray AP/Lateral', cat: 'IMAGING', labFee: DEMO_INR_TARIFFS.diagnostics.X_RAY },
  { complaint: 'Persistent dry cough and nocturnal wheeze (Fictional Demo)', diagnosis: 'Allergic bronchitis', icd: 'J45.9', drug: 'Montelukast 10mg', dosage: '1 tablet', freq: 'Once daily at bedtime', days: 14, lab: 'Chest X-Ray PA View', cat: 'IMAGING', labFee: DEMO_INR_TARIFFS.diagnostics.X_RAY },
  { complaint: 'Recurrent throbbing unilateral headache (Fictional Demo)', diagnosis: 'Migraine without aura', icd: 'G43.0', drug: 'Sumatriptan 50mg', dosage: '1 tablet', freq: 'At onset (max 2/day)', days: 10, lab: 'Complete Metabolic Panel', cat: 'BIOCHEMISTRY', labFee: 550 },
  { complaint: 'Abdominal bloating and epigastric discomfort (Fictional Demo)', diagnosis: 'Dyspepsia / gastritis', icd: 'K29.7', drug: 'Pantoprazole 40mg', dosage: '1 tablet', freq: 'Before breakfast', days: 14, lab: 'Ultrasound Whole Abdomen', cat: 'IMAGING', labFee: DEMO_INR_TARIFFS.diagnostics.ULTRASOUND },
];

async function upsertUser({ fullName, email, phone, role, passwordHash }) {
  let user = await User.findOne({ email: email.toLowerCase() });
  let created = false;
  if (!user) {
    user = await User.create({
      fullName: fullName.replace('Dr.', 'Dr. ').replace(/\s+/g, ' ').trim(),
      email: email.toLowerCase(),
      phone,
      role,
      passwordHash,
      isActive: true,
    });
    created = true;
  }
  return { user, created };
}

async function ensureDemoSchedule(doctorId) {
  const existing = await DoctorSchedule.findOne({ doctor: doctorId });
  if (existing) return existing;
  return DoctorSchedule.create({
    doctor: doctorId,
    weeklySlots: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
      dayOfWeek,
      isWorking: dayOfWeek !== 0,
      startTime: '09:00',
      endTime: '17:00',
      breakStart: '13:00',
      breakEnd: '14:00',
      slotDurationMinutes: 15,
    })),
  });
}

async function seedDemoData() {
  const summary = {
    departmentsCreated: 0,
    usersCreated: 0,
    doctorsCreated: 0,
    patientsCreated: 0,
    appointmentsCreated: 0,
    consultationsCreated: 0,
    prescriptionsCreated: 0,
    labReportsCreated: 0,
    bedsCreated: 0,
    admissionsCreated: 0,
    emergencyCasesCreated: 0,
    shiftsCreated: 0,
    theatresCreated: 0,
    notificationsCreated: 0,
  };

  await connectDB();
  const passwordHash = await User.hashPassword(DEMO_PASSWORD);
  const now = new Date();
  const todayStr = toLocalDateString(now);

  // 1. Departments (10 total coverage)
  const deptByCode = {};
  for (const spec of DEPARTMENTS_SPEC) {
    let dept = await Department.findOne({
      $or: [{ code: spec.code }, { name: spec.name }],
    });
    if (!dept) {
      dept = await Department.create({
        name: spec.name,
        code: spec.code,
        floor: spec.floor,
        description: `${spec.description} (Demo Department)`,
        isActive: true,
      });
      summary.departmentsCreated += 1;
    }
    deptByCode[spec.code] = dept;
  }

  // 2. Demo Admin, Dept Head, Nurses (4), Receptionists (2)
  const staffSpecs = [
    { fullName: 'Arundhati Rao (Demo Admin)', email: 'admin.demo@medisphere-demo.in', phone: '+91-98000-00101', role: ROLES.ADMINISTRATOR, deptCode: 'MED', designation: 'Hospital Operations Director' },
    { fullName: 'Dr. Ramesh Nair (Demo HOD)', email: 'hod.demo@medisphere-demo.in', phone: '+91-98000-00102', role: ROLES.DEPARTMENT_HEAD, deptCode: 'MED', designation: 'Head of General Medicine' },
    { fullName: 'Sister Lata Nair (Demo)', email: 'nurse.demo1@medisphere-demo.in', phone: '+91-98000-00201', role: ROLES.NURSE, deptCode: 'MED', designation: 'Senior Ward Nurse', ward: 'General Ward A' },
    { fullName: 'Sister Sunita Verma (Demo)', email: 'nurse.demo2@medisphere-demo.in', phone: '+91-98000-00202', role: ROLES.NURSE, deptCode: 'CARD', designation: 'CCU Staff Nurse', ward: 'Cardiac Care Unit' },
    { fullName: 'Brother Rajesh Kumar (Demo)', email: 'nurse.demo3@medisphere-demo.in', phone: '+91-98000-00203', role: ROLES.NURSE, deptCode: 'EMG', designation: 'Emergency Triage Nurse', ward: 'Trauma Bay' },
    { fullName: 'Sister Deepa Pillai (Demo)', email: 'nurse.demo4@medisphere-demo.in', phone: '+91-98000-00204', role: ROLES.NURSE, deptCode: 'PED', designation: 'Paediatric Ward Nurse', ward: 'Paediatric Ward' },
    { fullName: 'Kiran Deshpande (Demo Desk)', email: 'recep.demo1@medisphere-demo.in', phone: '+91-98000-00301', role: ROLES.RECEPTIONIST, deptCode: 'MED', designation: 'Front Desk Coordinator' },
    { fullName: 'Ritu Saxena (Demo Desk)', email: 'recep.demo2@medisphere-demo.in', phone: '+91-98000-00302', role: ROLES.RECEPTIONIST, deptCode: 'EMG', designation: 'Emergency Intake Desk' },
  ];

  const demoAdminUserRes = await upsertUser({ ...staffSpecs[0], passwordHash });
  if (demoAdminUserRes.created) summary.usersCreated += 1;
  const demoActorUser = demoAdminUserRes.user;

  const nurseStaffDocs = [];
  const nurseUsers = [];
  for (const s of staffSpecs.slice(1)) {
    const uRes = await upsertUser({ ...s, passwordHash });
    if (uRes.created) summary.usersCreated += 1;
    let staff = await Staff.findOne({ user: uRes.user._id });
    if (!staff) {
      staff = await Staff.create({
        user: uRes.user._id,
        department: deptByCode[s.deptCode]?._id || null,
        designation: s.designation,
        assignedWard: s.ward || '',
        shiftPreference: 'MORNING',
        isAvailableForShift: true,
      });
    }
    if (s.role === ROLES.NURSE) {
      nurseStaffDocs.push(staff);
      nurseUsers.push({ user: uRes.user, staff, deptId: deptByCode[s.deptCode]?._id, ward: s.ward || '' });
    }
  }

  // 3. 16 Fictional Doctors
  const demoDoctors = [];
  for (let i = 0; i < DOCTORS_SPEC.length; i += 1) {
    const ds = DOCTORS_SPEC[i];
    const phone = `+91-98000-005${String(i + 10).padStart(2, '0')}`;
    const { user, created } = await upsertUser({
      fullName: ds.fullName,
      email: ds.email,
      phone,
      role: ROLES.DOCTOR,
      passwordHash,
    });
    if (created) summary.usersCreated += 1;

    let doc = await Doctor.findOne({ user: user._id });
    if (!doc) {
      doc = await Doctor.create({
        user: user._id,
        department: deptByCode[ds.deptCode]._id,
        specialization: ds.specialization,
        licenseNumber: `MCI-DEMO-${1001 + i}`,
        yearsOfExperience: ds.exp,
        consultationFee: ds.fee,
        roomNumber: ds.room,
        consultationDurationMinutes: 15,
        isAvailable: true,
      });
      summary.doctorsCreated += 1;
    }
    await ensureDemoSchedule(doc._id);
    demoDoctors.push({ doc, user, deptCode: ds.deptCode, fee: ds.fee });
  }

  // 4. 36 Fictional Patients
  const demoPatients = [];
  for (let i = 0; i < PATIENT_NAMES.length; i += 1) {
    const email = `patient.demo${i + 1}@medisphere-demo.in`;
    const phone = `+91-98000-${String(10001 + i).padStart(5, '0')}`;
    const { user, created } = await upsertUser({
      fullName: PATIENT_NAMES[i],
      email,
      phone,
      role: ROLES.PATIENT,
      passwordHash,
    });
    if (created) summary.usersCreated += 1;

    let patient = await Patient.findOne({ user: user._id });
    if (!patient) {
      const dobYear = 1965 + ((i * 3) % 45);
      patient = await Patient.create({
        user: user._id,
        dateOfBirth: new Date(dobYear, (i * 2) % 12, 10 + (i % 15)),
        gender: GENDERS[i % GENDERS.length],
        bloodGroup: BLOOD_GROUPS[i % BLOOD_GROUPS.length],
        address: `${10 + i}, Green Park Residency, Sector ${(i % 8) + 1} (Demo Address)`,
      });
      summary.patientsCreated += 1;
    }
    demoPatients.push({ patient, user });
  }

  // 5. 48 Appointments across -5 days .. +3 days (skipping duplicates safely)
  const completedAppointments = [];
  const totalAppointmentsToPlan = 48;
  for (let i = 0; i < totalAppointmentsToPlan; i += 1) {
    const patObj = demoPatients[i % demoPatients.length];
    const docObj = demoDoctors[i % demoDoctors.length];
    const isPastCompleted = i < 24;
    const isCancelled = i >= 24 && i < 27;
    const dayOffset = isPastCompleted
      ? -1 - (i % 6)
      : isCancelled
      ? 1 + (i % 2)
      : (i - 27) % 4; // 0 (today) .. +3 days

    const scheduledDate = toLocalDateString(addDays(now, dayOffset));
    const slotMinute = 9 * 60 + 15 * (Math.floor(i / demoDoctors.length) * 3 + (i % 4));
    const startTime = formatMinutesToTime(slotMinute);
    const endTime = formatMinutesToTime(slotMinute + 15);
    const scheduledStartAt = combineDateAndTime(scheduledDate, startTime);

    const existingApt = await Appointment.findOne({
      doctor: docObj.doc._id,
      scheduledDate,
      startTime,
    });

    if (existingApt) {
      if (existingApt.isDemoData && existingApt.status === APPOINTMENT_STATUSES.COMPLETED) {
        completedAppointments.push({ apt: existingApt, patObj, docObj, idx: i });
      }
      continue;
    }

    const qrGenAt = addDays(now, Math.min(dayOffset - 1, 0));
    const { rawToken, tokenHash } = generateQrCheckInToken();
    void rawToken; // Never persisted unhashed

    let status = APPOINTMENT_STATUSES.CONFIRMED;
    const extraFields = {};
    if (isPastCompleted) {
      status = APPOINTMENT_STATUSES.COMPLETED;
      extraFields.qrVerifiedAt = new Date(scheduledStartAt.getTime() - 15 * 60000);
      extraFields.qrUsedAt = new Date(scheduledStartAt.getTime() - 12 * 60000);
      extraFields.checkedInAt = new Date(scheduledStartAt.getTime() - 12 * 60000);
      extraFields.consultationStartedAt = scheduledStartAt;
      extraFields.completedAt = new Date(scheduledStartAt.getTime() + 15 * 60000);
    } else if (isCancelled) {
      status = APPOINTMENT_STATUSES.CANCELLED;
      extraFields.cancelledAt = now;
      extraFields.cancelledBy = patObj.user._id;
      extraFields.cancellationReason = 'Patient requested demo reschedule';
    }

    const template = CLINICAL_TEMPLATES[i % CLINICAL_TEMPLATES.length];
    const apt = await Appointment.create({
      patient: patObj.patient._id,
      doctor: docObj.doc._id,
      department: docObj.doc.department,
      bookedBy: patObj.user._id,
      scheduledDate,
      startTime,
      endTime,
      scheduledStartAt,
      status,
      bookingType: i % 5 === 0 && isPastCompleted ? 'WALK_IN' : 'ONLINE',
      reasonForVisit: template.complaint,
      qrTokenHash: tokenHash,
      qrGeneratedAt: qrGenAt,
      qrExpiresAt: computeQrExpiry(scheduledDate),
      isDemoData: true,
      ...extraFields,
    });
    summary.appointmentsCreated += 1;

    if (status === APPOINTMENT_STATUSES.COMPLETED) {
      completedAppointments.push({ apt, patObj, docObj, idx: i });
    }
  }

  // 6. Consultations (up to 24), Prescriptions (18), Lab Reports (24)
  for (let i = 0; i < completedAppointments.length; i += 1) {
    const { apt, patObj, docObj, idx } = completedAppointments[i];
    const tmpl = CLINICAL_TEMPLATES[idx % CLINICAL_TEMPLATES.length];

    let consultation = await Consultation.findOne({ appointment: apt._id });
    if (!consultation) {
      const fee = docObj.fee || DEMO_INR_TARIFFS.consultations.GENERAL;
      const addl = i % 3 === 0 ? DEMO_INR_TARIFFS.diagnostics.ECG : i % 4 === 0 ? DEMO_INR_TARIFFS.diagnostics.CBC : 0;
      const paymentStatus = i % 5 === 0 ? 'PENDING' : i % 4 === 0 ? 'PARTIALLY_PAID' : 'PAID';
      const discount = i % 6 === 0 ? 50 : 0;
      const lineItems = [
        { description: `${docObj.doc.specialization} Consultation`, category: 'CONSULTATION', quantity: 1, unitPrice: fee },
      ];
      if (addl > 0) {
        lineItems.push({ description: 'Point-of-Care Diagnostic Screening', category: 'DIAGNOSTIC', quantity: 1, unitPrice: addl });
      }
      const rawSubtotal = fee + addl;
      const provisionalTotal = Math.max(0, rawSubtotal - discount);
      const paidAmount =
        paymentStatus === 'PAID'
          ? provisionalTotal
          : paymentStatus === 'PARTIALLY_PAID'
          ? Math.round(provisionalTotal * 0.5)
          : 0;

      const breakdown = computeInvoiceBreakdown({
        lineItems,
        discountAmount: discount,
        taxPercent: 0,
        paidAmount,
        paymentStatus,
      });

      consultation = await Consultation.create({
        appointment: apt._id,
        patient: patObj.patient._id,
        doctor: docObj.doc._id,
        department: docObj.doc.department,
        chiefComplaint: tmpl.complaint,
        vitals: {
          bloodPressure: `${112 + (i % 24)}/${72 + (i % 14)}`,
          heartRateBpm: 68 + (i % 22),
          temperatureC: i % 4 === 0 ? 38.1 : 36.8,
          spo2Percent: 97 + (i % 3),
          weightKg: 54 + (i % 28),
        },
        clinicalNotes: `[DEMO DATA] Fictional outpatient clinical summary for ${patObj.user.fullName}.`,
        diagnosis: `${tmpl.diagnosis} (Fictional Demo)`,
        icdCode: tmpl.icd,
        billing: {
          currency: breakdown.currency,
          lineItems: breakdown.lineItems,
          consultationFee: fee,
          additionalCharges: addl,
          subtotal: breakdown.subtotal,
          discountAmount: breakdown.discountAmount,
          taxPercent: breakdown.taxPercent,
          taxAmount: breakdown.taxAmount,
          totalAmount: breakdown.totalAmount,
          paidAmount: breakdown.paidAmount,
          paymentStatus: breakdown.paymentStatus,
        },
        status: 'COMPLETED',
        completedAt: apt.completedAt || new Date(),
      });
      summary.consultationsCreated += 1;
    }

    if (i < 18) {
      const existingRx = await Prescription.findOne({ consultation: consultation._id });
      if (!existingRx) {
        await Prescription.create({
          consultation: consultation._id,
          patient: patObj.patient._id,
          doctor: docObj.doc._id,
          medications: [
            {
              drugName: tmpl.drug,
              dosage: tmpl.dosage,
              frequency: tmpl.freq,
              durationDays: tmpl.days,
              route: 'Oral',
              instructions: 'Fictional demo prescription item.',
            },
          ],
          generalInstructions: '[DEMO DATA] Take prescribed doses with adequate hydration.',
          validUntil: addDays(now, 30),
        });
        summary.prescriptionsCreated += 1;
      }
    }

    const existingLab = await LabReport.findOne({ consultation: consultation._id });
    if (!existingLab) {
      const labStatus = i % 4 === 0 ? 'ORDERED' : i % 3 === 0 ? 'RESULTS_READY' : 'REVIEWED';
      await LabReport.create({
        consultation: consultation._id,
        patient: patObj.patient._id,
        orderedByDoctor: docObj.doc._id,
        testName: `${tmpl.lab} (Demo)`,
        testCategory: tmpl.cat,
        priority: i % 6 === 0 ? 'URGENT' : 'ROUTINE',
        labCharge: tmpl.labFee,
        status: labStatus,
        summary:
          labStatus === 'ORDERED'
            ? ''
            : '[DEMO DATA] Sample processed cleanly; values within expected illustrative reference range.',
        results:
          labStatus === 'ORDERED'
            ? []
            : [
                {
                  parameter: 'Primary Marker (Demo)',
                  value: i % 5 === 0 ? 'Slightly Elevated' : 'Normal',
                  unit: 'Index',
                  referenceRange: 'Normal',
                  flag: i % 5 === 0 ? 'HIGH' : 'NORMAL',
                },
              ],
        doctorReviewNotes:
          labStatus === 'REVIEWED' ? '[DEMO DATA] Correlated with clinical findings; routine follow-up.' : '',
        reviewedAt: labStatus === 'REVIEWED' ? new Date() : null,
      });
      summary.labReportsCreated += 1;
    }
  }

  // 7. 12 Demo Beds + 6 Demo Admissions (INR tariffs)
  const bedSpecs = [
    { num: 'DEMO-BED-101', ward: 'General Ward A', dept: 'MED', type: 'GENERAL', occupied: true },
    { num: 'DEMO-BED-102', ward: 'General Ward A', dept: 'MED', type: 'GENERAL', occupied: true },
    { num: 'DEMO-BED-103', ward: 'General Ward A', dept: 'MED', type: 'GENERAL', occupied: false },
    { num: 'DEMO-BED-104', ward: 'General Ward B', dept: 'ORTH', type: 'GENERAL', occupied: true },
    { num: 'DEMO-BED-105', ward: 'General Ward B', dept: 'ORTH', type: 'GENERAL', occupied: false },
    { num: 'DEMO-BED-201', ward: 'Cardiac Care Unit', dept: 'CARD', type: 'CCU', occupied: true },
    { num: 'DEMO-BED-202', ward: 'Cardiac Care Unit', dept: 'CARD', type: 'STEP_DOWN', occupied: false },
    { num: 'DEMO-BED-301', ward: 'Intensive Care Unit', dept: 'EMG', type: 'ICU', occupied: false },
    { num: 'DEMO-BED-302', ward: 'Intensive Care Unit', dept: 'EMG', type: 'ICU', occupied: false },
    { num: 'DEMO-BED-401', ward: 'Paediatric Ward', dept: 'PED', type: 'PEDIATRIC', occupied: false },
    { num: 'DEMO-BED-402', ward: 'Isolation Bay', dept: 'MED', type: 'ISOLATION', occupied: false },
    { num: 'DEMO-BED-403', ward: 'Neuro Step-Down', dept: 'NEUR', type: 'STEP_DOWN', occupied: false },
  ];

  const demoBeds = [];
  for (const bs of bedSpecs) {
    let bed = await Bed.findOne({ bedNumber: bs.num });
    if (!bed) {
      bed = await Bed.create({
        bedNumber: bs.num,
        wardName: bs.ward,
        department: deptByCode[bs.dept]._id,
        bedType: bs.type,
        floor: deptByCode[bs.dept].floor,
        status: bs.occupied ? 'OCCUPIED' : 'AVAILABLE',
        notes: 'Fictional Phase 10D demonstration bed',
      });
      summary.bedsCreated += 1;
    }
    demoBeds.push({ bed, bs });
  }

  // Create 4 ADMITTED + 2 DISCHARGED demo admissions using dedicated demo patients 24..29
  const occupiedBeds = demoBeds.filter((x) => x.bs.occupied);
  for (let i = 0; i < 6; i += 1) {
    const patObj = demoPatients[24 + i];
    const docObj = demoDoctors[i % 5];
    const isAdmitted = i < 4 && occupiedBeds[i];
    const targetBed = isAdmitted ? occupiedBeds[i].bed : demoBeds[7 + (i % 3)].bed;
    const existingAdm = await Admission.findOne({
      patient: patObj.patient._id,
      isDemoData: true,
    });
    if (existingAdm) continue;

    const rate = targetBed.bedType === 'ICU' || targetBed.bedType === 'CCU'
      ? DEMO_INR_TARIFFS.wardsPerDay.PRIVATE
      : DEMO_INR_TARIFFS.wardsPerDay.GENERAL;
    const days = isAdmitted ? 2 + (i % 3) : 4;
    const payStatus = isAdmitted ? (i % 2 === 0 ? 'PENDING' : 'PARTIALLY_PAID') : 'PAID';
    const breakdown = computeInvoiceBreakdown({
      lineItems: [
        {
          description: `${targetBed.wardName} (${targetBed.bedType}) — ${days} day(s) [Demo]`,
          category: 'WARD',
          quantity: days,
          unitPrice: rate,
        },
      ],
      discountAmount: 0,
      taxPercent: 0,
      paidAmount: payStatus === 'PAID' ? rate * days : payStatus === 'PARTIALLY_PAID' ? rate : 0,
      paymentStatus: payStatus,
    });

    const adm = await Admission.create({
      patient: patObj.patient._id,
      admittingDoctor: docObj.doc._id,
      department: targetBed.department,
      bed: targetBed._id,
      wardName: targetBed.wardName,
      admissionType: i === 0 ? 'EMERGENCY' : 'ELECTIVE',
      reasonForAdmission: `[DEMO DATA] Fictional inpatient care episode #${i + 1}`,
      status: isAdmitted ? 'ADMITTED' : 'DISCHARGED',
      admittedAt: addDays(now, -days),
      dischargedAt: isAdmitted ? null : addDays(now, -1),
      dischargeNotes: isAdmitted ? '' : '[DEMO DATA] Stable at fictional discharge.',
      billing: {
        currency: 'INR',
        dailyWardRate: rate,
        daysBilled: days,
        subtotal: breakdown.subtotal,
        discountAmount: 0,
        taxPercent: 0,
        taxAmount: 0,
        totalAmount: breakdown.totalAmount,
        paidAmount: breakdown.paidAmount,
        paymentStatus: breakdown.paymentStatus,
        lineItems: breakdown.lineItems,
      },
      isDemoData: true,
    });
    summary.admissionsCreated += 1;

    if (isAdmitted && !targetBed.currentAdmission) {
      targetBed.status = 'OCCUPIED';
      targetBed.currentAdmission = adm._id;
      await targetBed.save();
    }
  }

  // 8. 4 Realistic Fictional Emergency Cases
  const emergencySpecs = [
    {
      caseNum: 'EMG-DEMO01',
      triageLevel: 'P1_RESUSCITATION',
      status: 'IN_TREATMENT',
      complaint: '[DEMO DATA] Acute chest pain radiating to left arm, diaphoresis',
      vitals: { bloodPressure: '96/62', heartRateBpm: 118, temperatureC: 36.7, spo2Percent: 92, respiratoryRate: 24 },
      docIdx: 13, // Emergency Medicine
      patIdx: 30,
    },
    {
      caseNum: 'EMG-DEMO02',
      triageLevel: 'P2_EMERGENCY',
      status: 'TRIAGED',
      complaint: '[DEMO DATA] High-grade fever (103F) with dehydration and rigors',
      vitals: { bloodPressure: '108/70', heartRateBpm: 110, temperatureC: 39.4, spo2Percent: 96, respiratoryRate: 22 },
      docIdx: 0,
      patIdx: 31,
    },
    {
      caseNum: 'EMG-DEMO03',
      triageLevel: 'P2_EMERGENCY',
      status: 'IN_TREATMENT',
      complaint: '[DEMO DATA] Suspected closed distal radius fracture after fall',
      vitals: { bloodPressure: '126/82', heartRateBpm: 94, temperatureC: 36.9, spo2Percent: 99, respiratoryRate: 18 },
      docIdx: 4,
      patIdx: 32,
    },
    {
      caseNum: 'EMG-DEMO04',
      triageLevel: 'P3_URGENT',
      status: 'STABILIZED',
      complaint: '[DEMO DATA] Acute bronchospasm / mild asthma exacerbation',
      vitals: { bloodPressure: '120/78', heartRateBpm: 98, temperatureC: 37.0, spo2Percent: 95, respiratoryRate: 23 },
      docIdx: 1,
      patIdx: 33,
    },
  ];

  for (let i = 0; i < emergencySpecs.length; i += 1) {
    const es = emergencySpecs[i];
    const existingEmg = await EmergencyCase.findOne({ caseNumber: es.caseNum });
    if (existingEmg) continue;

    await EmergencyCase.create({
      caseNumber: es.caseNum,
      patient: demoPatients[es.patIdx].patient._id,
      department: deptByCode.EMG._id,
      assignedDoctor: demoDoctors[es.docIdx].doc._id,
      assignedNurse: nurseStaffDocs[i % nurseStaffDocs.length]?._id || null,
      triageLevel: es.triageLevel,
      chiefComplaint: es.complaint,
      vitals: es.vitals,
      arrivalTime: new Date(now.getTime() - (i + 1) * 25 * 60000),
      status: es.status,
      registeredBy: demoActorUser._id,
      notes: 'Fictional demonstration triage scenario — not medical advice.',
      isDemoData: true,
    });
    summary.emergencyCasesCreated += 1;
  }

  // 9. Shifts for today across nurses & doctors
  for (const nu of nurseUsers) {
    const existingShift = await Shift.findOne({
      staffUser: nu.user._id,
      shiftDate: todayStr,
      shiftType: 'MORNING',
    });
    if (!existingShift) {
      await Shift.create({
        staffUser: nu.user._id,
        department: nu.deptId || deptByCode.MED._id,
        shiftDate: todayStr,
        shiftType: 'MORNING',
        startTime: '07:00',
        endTime: '15:00',
        assignedWard: nu.ward,
        status: 'ACTIVE',
        notes: 'Fictional Phase 10D demo shift',
      });
      summary.shiftsCreated += 1;
    }
  }

  // 10. Demo Operation Theatre & Schedule
  const otSpecs = [
    { code: 'DEMO-OT-1', name: 'Modular Cardiac OT (Demo)', dept: 'CARD', status: 'AVAILABLE', proc: '' },
    { code: 'DEMO-OT-2', name: 'Orthopaedic Trauma Suite (Demo)', dept: 'ORTH', status: 'IN_SURGERY', proc: 'ORIF Distal Radius (Demo)' },
  ];
  for (let i = 0; i < otSpecs.length; i += 1) {
    const ots = otSpecs[i];
    let ot = await OperationTheatre.findOne({ theatreCode: ots.code });
    if (!ot) {
      ot = await OperationTheatre.create({
        theatreCode: ots.code,
        name: ots.name,
        department: deptByCode[ots.dept]._id,
        floor: '2nd Floor, Surgical Block',
        status: ots.status,
        activeProcedureName: ots.proc,
        scheduledSurgeries: [
          {
            procedureName: 'Elective Arthroscopy Evaluation (Demo)',
            surgeon: demoDoctors[4].doc._id,
            patient: demoPatients[34].patient._id,
            scheduledDate: todayStr,
            startTime: '14:00',
            endTime: '15:30',
            status: 'SCHEDULED',
          },
        ],
      });
      summary.theatresCreated += 1;
    }
  }

  // 11. Sample Demo Notifications & Audit Event
  const existingNote = await Notification.findOne({
    recipient: demoPatients[0].user._id,
    relatedResourceType: 'DemoSeed',
  });
  if (!existingNote) {
    await Notification.create({
      recipient: demoPatients[0].user._id,
      type: NOTIFICATION_TYPES.SYSTEM_ALERT,
      title: 'Welcome to MediSphere Demo Portal',
      message: 'Fictional Phase 10D demonstration records are loaded for walkthroughs.',
      relatedResourceType: 'DemoSeed',
      relatedResourceId: 'PHASE_10D_V1',
    });
    summary.notificationsCreated += 1;
  }

  await AuditLog.create({
    actor: demoActorUser._id,
    actorRole: ROLES.ADMINISTRATOR,
    action: 'DEMO_DATASET_SEEDED',
    resourceType: 'System',
    status: 'SUCCESS',
    metadata: { demoBatch: 'PHASE_10D_V1', summary },
  });

  return summary;
}

if (require.main === module) {
  seedDemoData()
    .then(async (summary) => {
      console.log('[MediSphere] Demo dataset seeding summary:', summary);
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[MediSphere] Demo seeding failed:', err);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}

module.exports = { seedDemoData, DEMO_PASSWORD };
