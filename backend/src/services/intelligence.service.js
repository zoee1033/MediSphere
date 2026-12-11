const SystemSettings = require('../models/SystemSettings.model');
const OperationalRecommendation = require('../models/OperationalRecommendation.model');
const Appointment = require('../models/Appointment.model');
const Consultation = require('../models/Consultation.model');
const Admission = require('../models/Admission.model');
const QueueToken = require('../models/QueueToken.model');
const AuditLog = require('../models/AuditLog.model');
const { getCommandCenterData } = require('./operations.service');
const { buildDemandForecast } = require('./intelligence/demandForecast.engine');
const { detectDepartmentBottlenecks } = require('./intelligence/bottleneck.engine');
const { buildCandidateRecommendations } = require('./intelligence/recommendations.engine');
const { runEmergencySimulation } = require('./intelligence/simulation.engine');
const ApiError = require('../utils/ApiError');
const { recordAuditLog } = require('./audit.service');

async function getOrCreateSettings() {
  let settings = await SystemSettings.findOne({
    singletonKey: 'HOSPITAL_NEXUS_DEFAULT',
  });
  if (!settings) {
    settings = await SystemSettings.create({
      singletonKey: 'HOSPITAL_NEXUS_DEFAULT',
    });
  }
  return settings;
}

async function updateSystemSettings(payload, req) {
  const settings = await getOrCreateSettings();

  for (const key of [
    'hospitalName',
    'appointmentCancelWindowHours',
    'appointmentRescheduleWindowHours',
    'defaultConsultationDurationMin',
    'bedOccupancyAlertThresholdPercent',
    'queueWaitAlertMinutes',
    'enableWalkInIntake',
  ]) {
    if (payload[key] !== undefined) {
      settings[key] = payload[key];
    }
  }
  settings.updatedBy = req.user._id;
  await settings.save();

  await recordAuditLog({
    req,
    action: 'SYSTEM_SETTINGS_UPDATED',
    resourceType: 'SystemSettings',
    resourceId: settings._id,
    status: 'SUCCESS',
    metadata: { updatedFields: Object.keys(payload) },
  });

  return settings.toJSON();
}

async function buildHistoricalDailySeries(days = 7) {
  const today = new Date();
  const dateBuckets = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(today);
    d.setDate(d.getDate() - offset);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(d.getDate()).padStart(2, '0')}`;
    dateBuckets.push({
      date: dateStr,
      label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
    });
  }

  const startDateStr = dateBuckets[0].date;
  const endDateStr = dateBuckets[dateBuckets.length - 1].date;

  const grouped = await Appointment.aggregate([
    {
      $match: {
        scheduledDate: { $gte: startDateStr, $lte: endDateStr },
        status: { $ne: 'CANCELLED' },
      },
    },
    { $group: { _id: '$scheduledDate', count: { $sum: 1 } } },
  ]);

  const countMap = new Map(grouped.map((g) => [g._id, g.count]));
  return dateBuckets.map((b) => ({
    ...b,
    actualVisits: countMap.get(b.date) || 0,
  }));
}

async function getPredictiveOverview(horizonHours, user) {
  const [settings, commandCenter, historicalDailyCounts] = await Promise.all([
    getOrCreateSettings(),
    getCommandCenterData(user),
    buildHistoricalDailySeries(7),
  ]);

  const kpis = commandCenter.kpis || {};
  const flow = commandCenter.patientFlowToday || {};

  const forecast = buildDemandForecast({
    horizonHours,
    activeAppointmentsCount: kpis.todaysAppointments || 0,
    todaysQueueCount:
      (flow.waiting || 0) + (flow.inConsultation || 0) + (flow.completed || 0),
    totalBeds: kpis.totalBeds || 0,
    occupiedBeds: kpis.occupiedBeds || 0,
    activeAdmissionsCount: kpis.activeAdmissions || 0,
    activeDoctors: kpis.activeDoctors || 0,
    activeStaff: kpis.activeStaff || 0,
    historicalDailyCounts,
    departmentWorkload: commandCenter.departmentWorkload || [],
  });

  const bottlenecks = detectDepartmentBottlenecks({
    departmentWorkload: commandCenter.departmentWorkload || [],
    occupancyThresholdPercent: settings.bedOccupancyAlertThresholdPercent,
    waitThresholdMinutes: settings.queueWaitAlertMinutes,
  });

  const recommendations = await OperationalRecommendation.find()
    .populate('department', 'name code')
    .populate('reviewedBy', 'fullName role')
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  return {
    forecast,
    bottlenecks,
    recommendations,
    commandBaseline: kpis,
    departmentWorkload: commandCenter.departmentWorkload || [],
  };
}

async function generateRecommendations(req) {
  const [settings, commandCenter] = await Promise.all([
    getOrCreateSettings(),
    getCommandCenterData(req.user),
  ]);

  const bottleneckReport = detectDepartmentBottlenecks({
    departmentWorkload: commandCenter.departmentWorkload || [],
    occupancyThresholdPercent: settings.bedOccupancyAlertThresholdPercent,
    waitThresholdMinutes: settings.queueWaitAlertMinutes,
  });

  const candidates = buildCandidateRecommendations({
    commandCenterData: commandCenter,
    bottleneckReport,
  });

  const created = [];
  for (const item of candidates) {
    const duplicatePending = await OperationalRecommendation.exists({
      title: item.title,
      status: 'PENDING_REVIEW',
    });
    if (!duplicatePending) {
      const doc = await OperationalRecommendation.create(item);
      created.push(doc.toJSON());
    }
  }

  await recordAuditLog({
    req,
    action: 'RECOMMENDATIONS_GENERATED',
    resourceType: 'OperationalRecommendation',
    status: 'SUCCESS',
    metadata: { generatedCount: created.length },
  });

  const all = await OperationalRecommendation.find()
    .populate('department', 'name code')
    .populate('reviewedBy', 'fullName role')
    .sort({ createdAt: -1 })
    .limit(30)
    .lean();

  return {
    newlyCreatedCount: created.length,
    recommendations: all,
  };
}

async function reviewRecommendation(id, payload, req) {
  const rec = await OperationalRecommendation.findById(id);
  if (!rec) {
    throw new ApiError(404, 'Operational recommendation not found');
  }
  if (rec.status !== 'PENDING_REVIEW') {
    throw new ApiError(
      400,
      `Recommendation has already been reviewed (${rec.status})`
    );
  }

  rec.status = payload.decision;
  rec.reviewNotes = payload.reviewNotes || '';
  rec.reviewedBy = req.user._id;
  rec.reviewedAt = new Date();
  await rec.save();

  await recordAuditLog({
    req,
    action: `RECOMMENDATION_${payload.decision}`,
    resourceType: 'OperationalRecommendation',
    resourceId: rec._id,
    status: 'SUCCESS',
    metadata: { title: rec.title, reviewNotes: rec.reviewNotes },
  });

  return OperationalRecommendation.findById(rec._id)
    .populate('department', 'name code')
    .populate('reviewedBy', 'fullName role')
    .lean();
}

async function simulateEmergency(payload, req) {
  const commandCenter = await getCommandCenterData(req.user);
  const simulation = runEmergencySimulation({
    ...payload,
    commandCenterData: commandCenter,
  });

  await recordAuditLog({
    req,
    action: 'EMERGENCY_SIMULATION_RUN',
    resourceType: 'Simulation',
    status: 'SUCCESS',
    metadata: {
      scenarioType: payload.scenarioType,
      incomingPatients: payload.incomingPatients,
      riskLevel: simulation.projectedImpact.riskLevel,
    },
  });

  return simulation;
}

async function getOperationalReports(user) {
  const [
    commandCenter,
    appointmentStatusAgg,
    consultations,
    admissionsWithBilling,
    totalAdmissions,
    totalTokens,
    recentAuditCount,
  ] = await Promise.all([
    getCommandCenterData(user),
    Appointment.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Consultation.find().select('billing').lean(),
    Admission.find({ 'billing.totalAmount': { $gt: 0 } }).select('billing').lean(),
    Admission.countDocuments(),
    QueueToken.countDocuments(),
    AuditLog.countDocuments(),
  ]);

  const allInvoices = [...consultations, ...admissionsWithBilling];
  const billingTotals = allInvoices.reduce(
    (acc, c) => {
      const amount = Number(c.billing?.totalAmount || 0);
      const status = c.billing?.paymentStatus || 'PENDING';
      const paidAmt =
        status === 'PAID'
          ? amount
          : status === 'WAIVED'
          ? 0
          : Number(c.billing?.paidAmount || 0);
      acc.totalBilled += amount;
      acc.totalPaid += paidAmt;
      if (['PENDING', 'PARTIALLY_PAID'].includes(status)) {
        acc.totalPending += Math.max(0, amount - paidAmt);
      }
      return acc;
    },
    {
      currency: 'INR',
      totalBilled: 0,
      totalPaid: 0,
      totalPending: 0,
      invoiceCount: allInvoices.length,
    }
  );

  return {
    generatedAt: new Date().toISOString(),
    kpis: commandCenter.kpis,
    departmentWorkload: commandCenter.departmentWorkload,
    appointmentsByStatus: appointmentStatusAgg.map((row) => ({
      status: row._id,
      count: row.count,
    })),
    billingSummary: billingTotals,
    totals: {
      admissionsRecorded: totalAdmissions,
      queueTokensIssued: totalTokens,
      auditEventsLogged: recentAuditCount,
    },
  };
}

module.exports = {
  getOrCreateSettings,
  updateSystemSettings,
  getPredictiveOverview,
  generateRecommendations,
  reviewRecommendation,
  simulateEmergency,
  getOperationalReports,
};
