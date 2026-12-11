/**
 * Modular Emergency & Operational What-If Simulation Engine (Rule-Based v1.1).
 * Computes hypothetical workload, staffing, and bed impact against live MongoDB baselines
 * without mutating live operational records.
 */
const SCENARIO_PROFILES = {
  MASS_CASUALTY: {
    label: 'Mass Casualty Incident (MCI)',
    admissionRate: 0.65,
    icuShare: 0.3,
    surgeryShare: 0.35,
    recommendedProtocol:
      'Activate Trauma Triage Level 1, hold elective OT suites, and mobilize surgical & ICU nursing pools.',
  },
  RESPIRATORY_SURGE: {
    label: 'Acute Respiratory Surge',
    admissionRate: 0.45,
    icuShare: 0.25,
    surgeryShare: 0.05,
    recommendedProtocol:
      'Convert step-down beds to isolation/oxygen-capable bays and expand respiratory triage.',
  },
  ICU_OVERFLOW: {
    label: 'Critical Care Capacity Overflow',
    admissionRate: 0.8,
    icuShare: 0.75,
    surgeryShare: 0.1,
    recommendedProtocol:
      'Review step-down eligibility for stabilized CCU/ICU patients and pause elective ICU-dependent surgeries.',
  },
  STAFF_SHORTAGE: {
    label: 'Clinical Workforce Shortage',
    admissionRate: 0.2,
    icuShare: 0.15,
    surgeryShare: 0.1,
    recommendedProtocol:
      'Consolidate outpatient clinics, activate on-call reserve rosters, and defer non-urgent appointments.',
  },
};

function runEmergencySimulation({
  scenarioType = 'MASS_CASUALTY',
  incomingPatients = 20,
  durationHours = 12,
  staffReductionPercent = 0,
  targetDepartmentId = null,
  additionalDoctors = 0,
  additionalNurses = 0,
  commandCenterData,
}) {
  const profile =
    SCENARIO_PROFILES[scenarioType] || SCENARIO_PROFILES.MASS_CASUALTY;

  const kpis = commandCenterData?.kpis || {};
  const deptWorkload = commandCenterData?.departmentWorkload || [];
  const availableBeds = kpis.availableBeds || 0;
  const cleaningBeds = kpis.cleaningBeds || 0;
  const totalBeds = kpis.totalBeds || 0;
  const availableOTs = commandCenterData?.operationTheatres?.available || 0;
  const activeStaff = kpis.activeStaff || 0;
  const activeDoctors = kpis.activeDoctors || 0;

  const projectedAdmissions = Math.round(incomingPatients * profile.admissionRate);
  const projectedIcuCases = Math.round(projectedAdmissions * profile.icuShare);
  const projectedSurgicalCases = Math.round(
    incomingPatients * profile.surgeryShare
  );

  const effectiveBedPool = availableBeds + cleaningBeds;
  const bedShortfall = Math.max(0, projectedAdmissions - effectiveBedPool);
  const effectiveStaff = Math.max(
    1,
    Math.round(activeStaff * (1 - staffReductionPercent / 100)) +
      Number(additionalDoctors || 0) +
      Number(additionalNurses || 0)
  );
  const patientsPerStaff = Number((incomingPatients / effectiveStaff).toFixed(2));

  const otUtilizationStrain =
    availableOTs > 0
      ? Number((projectedSurgicalCases / availableOTs).toFixed(2))
      : projectedSurgicalCases;

  const riskLevel =
    bedShortfall > 3 || otUtilizationStrain > 3 || patientsPerStaff > 5
      ? 'CRITICAL'
      : bedShortfall > 0 || otUtilizationStrain > 1.5
      ? 'ELEVATED'
      : 'MANAGEABLE';

  // Department Staffing What-If Analysis (e.g. "What if 2 additional doctors were assigned to General Medicine?")
  const selectedDept = targetDepartmentId
    ? deptWorkload.find((d) => String(d.departmentId) === String(targetDepartmentId))
    : null;

  const baselineDoctors = selectedDept
    ? Number(selectedDept.doctorsCount || 0)
    : activeDoctors;
  const baselineNurses = selectedDept
    ? Number(selectedDept.nursesCount || 0)
    : Math.max(0, activeStaff - activeDoctors);
  const baselineWaitMin = selectedDept
    ? Number(selectedDept.avgWaitMinutes || kpis.averageWaitingTimeMinutes || 15)
    : Number(kpis.averageWaitingTimeMinutes || 15);
  const baselineLoad = selectedDept
    ? Number((selectedDept.appointmentsToday || 0) + (selectedDept.waitingQueue || 0))
    : Number((kpis.todaysAppointments || 0) + (commandCenterData?.patientFlowToday?.waiting || 0));

  const simDoctors = Math.max(
    0,
    Math.round(baselineDoctors * (1 - staffReductionPercent / 100)) +
      Number(additionalDoctors || 0)
  );
  const simNurses = Math.max(
    0,
    Math.round(baselineNurses * (1 - staffReductionPercent / 100)) +
      Number(additionalNurses || 0)
  );

  const loadWithSurge = baselineLoad + (selectedDept ? Math.round(incomingPatients * 0.4) : incomingPatients);
  const currentPatientsPerDoctor =
    baselineDoctors > 0 ? Number((baselineLoad / baselineDoctors).toFixed(2)) : baselineLoad;
  const simulatedPatientsPerDoctor =
    simDoctors > 0 ? Number((loadWithSurge / simDoctors).toFixed(2)) : loadWithSurge;

  // Transparent inverse-throughput waiting-time estimate (anchored to baseline wait & doctor ratio)
  const effectiveWaitBasis = Math.max(10, baselineWaitMin);
  const simulatedWaitMinutes =
    simDoctors > 0
      ? Math.round(
          effectiveWaitBasis *
            ((Math.max(1, baselineDoctors) / simDoctors) *
              (loadWithSurge / Math.max(1, baselineLoad || 1)))
        )
      : effectiveWaitBasis * 2;

  const currentUtilPercent =
    baselineDoctors > 0
      ? Math.min(200, Math.round((baselineLoad / (baselineDoctors * 16)) * 100))
      : baselineLoad > 0
      ? 100
      : 0;
  const simulatedUtilPercent =
    simDoctors > 0
      ? Math.min(200, Math.round((loadWithSurge / (simDoctors * 16)) * 100))
      : loadWithSurge > 0
      ? 100
      : 0;

  const hourlyTimeline = [];
  const buckets = Math.min(6, Math.max(3, Math.round(durationHours / 2)));
  for (let i = 1; i <= buckets; i += 1) {
    const progress = i / buckets;
    const arrivalsAtStep = Math.round(incomingPatients * progress);
    const bedsNeededAtStep = Math.round(arrivalsAtStep * profile.admissionRate);
    hourlyTimeline.push({
      hour: `+${Math.round(durationHours * progress)}h`,
      cumulativeArrivals: arrivalsAtStep,
      bedsRequired: bedsNeededAtStep,
      availableBedCapacity: effectiveBedPool,
    });
  }

  return {
    isSimulated: true,
    disclaimer:
      'SIMULATED ESTIMATE: Scenario results are rule-based planning projections calculated against live hospital telemetry and are not guaranteed real-world outcomes. Zero database records were modified.',
    engine: 'RULE_BASED_SIMULATION_V1',
    scenarioType,
    scenarioLabel: profile.label,
    inputs: {
      incomingPatients,
      durationHours,
      staffReductionPercent,
      targetDepartment: selectedDept ? selectedDept.department : 'Hospital-Wide',
      additionalDoctors: Number(additionalDoctors || 0),
      additionalNurses: Number(additionalNurses || 0),
    },
    liveBaseline: {
      totalBeds,
      availableBeds,
      cleaningBeds,
      availableOTs,
      activeStaff,
      activeDoctors,
    },
    projectedImpact: {
      projectedAdmissions,
      projectedIcuCases,
      projectedSurgicalCases,
      bedShortfall,
      effectiveStaff,
      patientsPerStaff,
      otUtilizationStrain,
      riskLevel,
    },
    staffingComparison: {
      scopeName: selectedDept ? selectedDept.department : 'Hospital-Wide',
      currentWorkload: baselineLoad,
      simulatedWorkload: loadWithSurge,
      currentDoctors: baselineDoctors,
      simulatedDoctors: simDoctors,
      currentNurses: baselineNurses,
      simulatedNurses: simNurses,
      currentPatientsPerDoctor,
      simulatedPatientsPerDoctor,
      currentUtilizationPercent: currentUtilPercent,
      simulatedUtilizationPercent: simulatedUtilPercent,
      estimatedWaitBeforeMinutes: baselineWaitMin,
      estimatedWaitAfterMinutes: simulatedWaitMinutes,
      waitTimeDeltaMinutes: simulatedWaitMinutes - baselineWaitMin,
    },
    assumptions: [
      `Scenario admission conversion rate: ${Math.round(profile.admissionRate * 100)}% (${Math.round(profile.icuShare * 100)}% requiring ICU/critical beds).`,
      'Standard physician outpatient/shift capacity benchmarked at 16 encounters per doctor.',
      'Estimated waiting-time change scales inversely with active physician ratio and proportionally with arrival volume.',
      'Cleaning beds are counted inside the effective short-term surge bed pool.',
    ],
    limitations: [
      'Does not model individual clinician subspecialty mismatches, equipment bottlenecks, or regional ambulance diversion.',
      'Assumes uniform patient arrival distribution across the simulation window.',
      'Requires human operational approval before reallocating rosters or beds.',
    ],
    recommendedProtocol: profile.recommendedProtocol,
    timeline: hourlyTimeline,
  };
}

module.exports = {
  SCENARIO_PROFILES,
  runEmergencySimulation,
};
