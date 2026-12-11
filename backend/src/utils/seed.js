const { connectDatabase, disconnectDatabase } = require('../config/db');
const { ROLES } = require('../config/roles');
const User = require('../models/User.model');
const Department = require('../models/Department.model');
const Patient = require('../models/Patient.model');
const Doctor = require('../models/Doctor.model');
const DoctorSchedule = require('../models/DoctorSchedule.model');
const Staff = require('../models/Staff.model');
const Bed = require('../models/Bed.model');
const Shift = require('../models/Shift.model');
const OperationTheatre = require('../models/OperationTheatre.model');
const Admission = require('../models/Admission.model');
const { toLocalDateString } = require('./timeSlots');
const { createRoleProfileForUser } = require('../services/auth.service');

const DEFAULT_SEED_PASSWORD =
  process.env.SEED_DEFAULT_PASSWORD || 'NexusPass#2026';

const DEPARTMENTS_SEED = [
  {
    name: 'Cardiology',
    code: 'CARD',
    floor: '3rd Floor, East Wing',
    description: 'Comprehensive cardiac care, diagnostics, and interventional cardiology.',
  },
  {
    name: 'Neurology',
    code: 'NEUR',
    floor: '4th Floor, East Wing',
    description: 'Neurological disorders, stroke care, and neurophysiology.',
  },
  {
    name: 'Orthopedics',
    code: 'ORTH',
    floor: '2nd Floor, West Wing',
    description: 'Musculoskeletal care, joint replacement, and trauma rehabilitation.',
  },
  {
    name: 'General Medicine',
    code: 'GENM',
    floor: '1st Floor, Central Block',
    description: 'Primary internal medicine, preventive screening, and outpatient clinics.',
  },
  {
    name: 'Emergency & Trauma',
    code: 'EMER',
    floor: 'Ground Floor, North Entrance',
    description: '24/7 acute triage, resuscitation, and emergency stabilization.',
  },
];

const DEFAULT_WEEKLY_SLOTS = [
  { dayOfWeek: 0, isWorking: false, startTime: '09:00', endTime: '13:00', breakStart: '12:00', breakEnd: '12:00', slotDurationMinutes: 15 },
  { dayOfWeek: 1, isWorking: true, startTime: '09:00', endTime: '17:00', breakStart: '13:00', breakEnd: '14:00', slotDurationMinutes: 15 },
  { dayOfWeek: 2, isWorking: true, startTime: '09:00', endTime: '17:00', breakStart: '13:00', breakEnd: '14:00', slotDurationMinutes: 15 },
  { dayOfWeek: 3, isWorking: true, startTime: '09:00', endTime: '17:00', breakStart: '13:00', breakEnd: '14:00', slotDurationMinutes: 15 },
  { dayOfWeek: 4, isWorking: true, startTime: '09:00', endTime: '17:00', breakStart: '13:00', breakEnd: '14:00', slotDurationMinutes: 15 },
  { dayOfWeek: 5, isWorking: true, startTime: '09:00', endTime: '17:00', breakStart: '13:00', breakEnd: '14:00', slotDurationMinutes: 15 },
  { dayOfWeek: 6, isWorking: true, startTime: '09:00', endTime: '13:00', breakStart: '12:00', breakEnd: '12:00', slotDurationMinutes: 15 },
];

async function seedDatabase() {
  await connectDatabase({ strict: true });

  const departmentMap = {};
  for (const dept of DEPARTMENTS_SEED) {
    const doc = await Department.findOneAndUpdate(
      { code: dept.code },
      { $setOnInsert: dept },
      { upsert: true, new: true }
    );
    departmentMap[dept.code] = doc;
  }

  const usersToSeed = [
    {
      fullName: 'Amina Tariq',
      email: 'patient@hospitalnexus.org',
      phone: '+1-555-0101',
      role: ROLES.PATIENT,
      profile: {
        gender: 'female',
        bloodGroup: 'O+',
        address: '420 Cedar Grove Lane',
      },
    },
    {
      fullName: 'Dr. Julian Vance',
      email: 'doctor@hospitalnexus.org',
      phone: '+1-555-0102',
      role: ROLES.DOCTOR,
      profile: {
        departmentId: departmentMap.CARD._id,
        specialization: 'Interventional Cardiology',
        licenseNumber: 'MD-HN-44910',
        yearsOfExperience: 12,
        consultationFee: 180,
        roomNumber: 'C-304',
      },
    },
    {
      fullName: 'Dr. Priya Nair',
      email: 'priya.nair@hospitalnexus.org',
      phone: '+1-555-0112',
      role: ROLES.DOCTOR,
      profile: {
        departmentId: departmentMap.NEUR._id,
        specialization: 'Clinical Neurology & Stroke',
        licenseNumber: 'MD-HN-44925',
        yearsOfExperience: 9,
        consultationFee: 165,
        roomNumber: 'N-412',
      },
    },
    {
      fullName: 'Dr. Samuel Alvarez',
      email: 'samuel.alvarez@hospitalnexus.org',
      phone: '+1-555-0114',
      role: ROLES.DOCTOR,
      profile: {
        departmentId: departmentMap.ORTH._id,
        specialization: 'Orthopedic Sports Surgery',
        licenseNumber: 'MD-HN-44941',
        yearsOfExperience: 14,
        consultationFee: 195,
        roomNumber: 'O-208',
      },
    },
    {
      fullName: 'Clara Bennett',
      email: 'nurse@hospitalnexus.org',
      phone: '+1-555-0103',
      role: ROLES.NURSE,
      profile: {
        departmentId: departmentMap.CARD._id,
        designation: 'Senior Charge Nurse',
        assignedWard: 'Cardiac Step-Down Ward 3B',
        shiftPreference: 'MORNING',
      },
    },
    {
      fullName: 'Marcus Chen',
      email: 'reception@hospitalnexus.org',
      phone: '+1-555-0104',
      role: ROLES.RECEPTIONIST,
      profile: {
        departmentId: departmentMap.GENM._id,
        designation: 'Lead Front Desk Coordinator',
        shiftPreference: 'MORNING',
      },
    },
    {
      fullName: 'Dr. Elena Rostova',
      email: 'depthead@hospitalnexus.org',
      phone: '+1-555-0105',
      role: ROLES.DEPARTMENT_HEAD,
      profile: {
        departmentId: departmentMap.CARD._id,
        designation: 'Chief of Cardiology',
        shiftPreference: 'MORNING',
      },
    },
    {
      fullName: 'David Okafor',
      email: 'admin@hospitalnexus.org',
      phone: '+1-555-0106',
      role: ROLES.ADMINISTRATOR,
      profile: {
        designation: 'Director of Hospital Operations',
        shiftPreference: 'ROTATIONAL',
      },
    },
  ];

  const passwordHash = await User.hashPassword(DEFAULT_SEED_PASSWORD);

  for (const item of usersToSeed) {
    let user = await User.findOne({ email: item.email });
    if (!user) {
      user = await User.create({
        fullName: item.fullName,
        email: item.email,
        passwordHash,
        phone: item.phone,
        role: item.role,
        isActive: true,
      });
      await createRoleProfileForUser(user, item.profile);
      console.log(`[Seed] Created ${item.role}: ${item.email}`);
    } else {
      const hasProfile =
        item.role === ROLES.PATIENT
          ? await Patient.exists({ user: user._id })
          : item.role === ROLES.DOCTOR
          ? await Doctor.exists({ user: user._id })
          : await Staff.exists({ user: user._id });
      if (!hasProfile) {
        await createRoleProfileForUser(user, item.profile);
      }
      console.log(`[Seed] Existing ${item.role}: ${item.email}`);
    }

    if (item.role === ROLES.DOCTOR) {
      const doctor = await Doctor.findOne({ user: user._id });
      if (doctor) {
        await DoctorSchedule.findOneAndUpdate(
          { doctor: doctor._id },
          { $setOnInsert: { doctor: doctor._id, weeklySlots: DEFAULT_WEEKLY_SLOTS } },
          { upsert: true, new: true }
        );
      }
    }

    if (item.role === ROLES.DEPARTMENT_HEAD) {
      await Department.updateOne(
        { _id: departmentMap.CARD._id, headOfDepartment: null },
        { $set: { headOfDepartment: user._id } }
      );
    }
  }

  // Seed Hospital Beds (idempotent)
  const bedsSeed = [
    { bedNumber: 'CARD-3B-01', wardName: 'Cardiac Step-Down Ward 3B', department: departmentMap.CARD._id, bedType: 'STEP_DOWN', floor: '3rd Floor, East Wing' },
    { bedNumber: 'CARD-3B-02', wardName: 'Cardiac Step-Down Ward 3B', department: departmentMap.CARD._id, bedType: 'STEP_DOWN', floor: '3rd Floor, East Wing' },
    { bedNumber: 'CARD-CCU-01', wardName: 'Cardiac Critical Care', department: departmentMap.CARD._id, bedType: 'CCU', floor: '3rd Floor, East Wing' },
    { bedNumber: 'NEUR-4A-01', wardName: 'Neuro Telemetry 4A', department: departmentMap.NEUR._id, bedType: 'GENERAL', floor: '4th Floor, East Wing' },
    { bedNumber: 'NEUR-ICU-01', wardName: 'Neuro ICU', department: departmentMap.NEUR._id, bedType: 'ICU', floor: '4th Floor, East Wing' },
    { bedNumber: 'ORTH-2W-01', wardName: 'Orthopedic Recovery 2W', department: departmentMap.ORTH._id, bedType: 'GENERAL', floor: '2nd Floor, West Wing' },
    { bedNumber: 'ORTH-2W-02', wardName: 'Orthopedic Recovery 2W', department: departmentMap.ORTH._id, bedType: 'GENERAL', floor: '2nd Floor, West Wing' },
    { bedNumber: 'EMER-ISO-01', wardName: 'Emergency Stabilization', department: departmentMap.EMER._id, bedType: 'ISOLATION', floor: 'Ground Floor' },
  ];

  for (const bed of bedsSeed) {
    await Bed.findOneAndUpdate(
      { bedNumber: bed.bedNumber },
      { $setOnInsert: bed },
      { upsert: true, new: true }
    );
  }

  // Seed Operation Theatres (idempotent)
  const otSeed = [
    { theatreCode: 'OT-1', name: 'Cardiac Suite 1', department: departmentMap.CARD._id, floor: '3rd Floor', status: 'AVAILABLE' },
    { theatreCode: 'OT-2', name: 'Neurosurgery Suite 2', department: departmentMap.NEUR._id, floor: '4th Floor', status: 'AVAILABLE' },
    { theatreCode: 'OT-3', name: 'Orthopedic Trauma Suite 3', department: departmentMap.ORTH._id, floor: '2nd Floor', status: 'CLEANING' },
    { theatreCode: 'OT-4', name: 'Emergency Trauma Suite 4', department: departmentMap.EMER._id, floor: 'Ground Floor', status: 'AVAILABLE' },
  ];

  for (const ot of otSeed) {
    await OperationTheatre.findOneAndUpdate(
      { theatreCode: ot.theatreCode },
      { $setOnInsert: ot },
      { upsert: true, new: true }
    );
  }

  // Seed today's Shifts for clinical staff
  const todayStr = toLocalDateString(new Date());
  const nurseUser = await User.findOne({ email: 'nurse@hospitalnexus.org' });
  const docUser = await User.findOne({ email: 'doctor@hospitalnexus.org' });
  if (nurseUser) {
    await Shift.findOneAndUpdate(
      { staffUser: nurseUser._id, shiftDate: todayStr, shiftType: 'MORNING' },
      {
        $setOnInsert: {
          staffUser: nurseUser._id,
          department: departmentMap.CARD._id,
          shiftDate: todayStr,
          shiftType: 'MORNING',
          startTime: '07:00',
          endTime: '15:00',
          assignedWard: 'Cardiac Step-Down Ward 3B',
          status: 'ACTIVE',
        },
      },
      { upsert: true }
    );
  }
  if (docUser) {
    await Shift.findOneAndUpdate(
      { staffUser: docUser._id, shiftDate: todayStr, shiftType: 'MORNING' },
      {
        $setOnInsert: {
          staffUser: docUser._id,
          department: departmentMap.CARD._id,
          shiftDate: todayStr,
          shiftType: 'MORNING',
          startTime: '09:00',
          endTime: '17:00',
          assignedWard: 'Cardiology Clinic & CCU',
          status: 'ACTIVE',
        },
      },
      { upsert: true }
    );
  }

  // Seed 1 sample inpatient admission if none exist yet
  const activeAdmissions = await Admission.countDocuments({ status: 'ADMITTED' });
  if (activeAdmissions === 0 && docUser) {
    const doctor = await Doctor.findOne({ user: docUser._id });
    const bed = await Bed.findOne({ bedNumber: 'CARD-3B-01', status: 'AVAILABLE' });
    let inpatient = await Patient.findOne({ walkInName: 'Imran Qureshi' });
    if (!inpatient) {
      inpatient = await Patient.create({
        walkInName: 'Imran Qureshi',
        walkInPhone: '+1-555-0192',
        gender: 'male',
        bloodGroup: 'B+',
        isWalkInOnly: true,
      });
    }
    if (doctor && bed && inpatient) {
      const adm = await Admission.create({
        patient: inpatient._id,
        admittingDoctor: doctor._id,
        department: bed.department,
        bed: bed._id,
        wardName: bed.wardName,
        admissionType: 'ELECTIVE',
        reasonForAdmission: 'Post-angioplasty telemetry monitoring',
        nursingTasks: [
          {
            title: 'Record 4-hourly vitals & ECG telemetry check',
            priority: 'URGENT',
            dueTime: '14:00',
            status: 'PENDING',
          },
          {
            title: 'Verify evening antiplatelet medication administration',
            priority: 'NORMAL',
            dueTime: '18:00',
            status: 'PENDING',
          },
        ],
      });
      bed.status = 'OCCUPIED';
      bed.currentAdmission = adm._id;
      await bed.save();
      console.log(`[Seed] Created sample inpatient admission on ${bed.bedNumber}`);
    }
  }

  console.log('\n[Seed] Complete. Default development seed password:', DEFAULT_SEED_PASSWORD);
  await disconnectDatabase();
}

seedDatabase().catch(async (err) => {
  console.error('[Seed] Failed:', err);
  await disconnectDatabase();
  process.exit(1);
});
