/**
 * Modular Patient & Bed Demand Forecasting Engine (Rule-Based Baseline v1.1).
 * Anchored to live MongoDB appointment history, active queue counts, bed occupancy, and staffing.
 */
function buildDemandForecast({
  horizonHours = 48,
  activeAppointmentsCount = 0,
  todaysQueueCount = 0,
  totalBeds = 0,
  occupiedBeds = 0,
  activeAdmissionsCount = 0,
  activeDoctors = 0,
  activeStaff = 0,
  historicalDailyCounts = [],
  departmentWorkload = [],
}) {
  const stepHours = horizonHours <= 24 ? 4 : horizonHours <= 48 ? 8 : 24;
  const steps = Math.max(3, Math.round(horizonHours / stepHours));

  const historicalTotalVisits = historicalDailyCounts.reduce(
    (sum, d) => sum + Number(d.actualVisits || 0),
    0
  );
  const historicalAvgDaily = historicalDailyCounts.length
    ? historicalTotalVisits / historicalDailyCounts.length
    : 0;

  const hasSufficientData =
    historicalTotalVisits > 0 ||
    activeAppointmentsCount > 0 ||
    todaysQueueCount > 0 ||
    occupiedBeds > 0;

  const liveDayBaseline = Math.max(
    activeAppointmentsCount + todaysQueueCount,
    Math.round(historicalAvgDaily)
  );

  // Transparent rule-based baseline hourly rate (0 when hospital has zero activity)
  const baseOutpatientHourly = hasSufficientData
    ? Math.max(0.5, Number((Math.max(1, liveDayBaseline) / 10).toFixed(2)))
    : 0;
  const baseBedOccupancyRate = totalBeds > 0 ? occupiedBeds / totalBeds : 0;

  const series = [];
  const now = new Date();
  let forecastedOutpatientTotal = 0;
  let peakStep = null;

  for (let i = 1; i <= steps; i += 1) {
    const targetTime = new Date(now.getTime() + i * stepHours * 60 * 60 * 1000);
    const hourOfDay = targetTime.getHours();

    // Transparent diurnal clinic weight (daytime OPD peak vs evening/night baseline)
    const diurnalWeight =
      hourOfDay >= 9 && hourOfDay <= 17
        ? 1.25
        : hourOfDay >= 18 && hourOfDay <= 21
        ? 0.85
        : 0.45;

    const projectedOutpatientVisits = Math.round(
      baseOutpatientHourly * stepHours * diurnalWeight
    );
    forecastedOutpatientTotal += projectedOutpatientVisits;

    const projectedNetBedDelta = Math.round(projectedOutpatientVisits * 0.08);
    const projectedOccupiedBeds = Math.min(
      totalBeds || activeAdmissionsCount + projectedNetBedDelta,
      Math.max(0, occupiedBeds + Math.min(projectedNetBedDelta, 2))
    );

    const label =
      stepHours >= 24
        ? targetTime.toISOString().slice(0, 10)
        : `${String(hourOfDay).padStart(2, '0')}:00`;

    const point = {
      step: i,
      label,
      isForecast: true,
      projectedOutpatientVisits,
      projectedOccupiedBeds,
      projectedBedUtilizationPercent: totalBeds
        ? Math.round((projectedOccupiedBeds / totalBeds) * 100)
        : 0,
    };
    series.push(point);

    if (!peakStep || projectedOutpatientVisits > peakStep.projectedOutpatientVisits) {
      peakStep = point;
    }
  }

  // Combined historical (actual) + forecasted trend for distinct Recharts visualization
  const trendSeries = [
    ...historicalDailyCounts.map((h) => ({
      label: h.label,
      date: h.date,
      historicalOutpatientVisits: h.actualVisits,
      projectedOutpatientVisits: null,
      isForecast: false,
    })),
    ...series.map((s) => ({
      label: `+${s.step * stepHours}h (${s.label})`,
      historicalOutpatientVisits: null,
      projectedOutpatientVisits: s.projectedOutpatientVisits,
      projectedOccupiedBeds: s.projectedOccupiedBeds,
      isForecast: true,
    })),
  ];

  // Department-wise demand projection proportional to real department load
  const totalDeptLoad = departmentWorkload.reduce(
    (s, d) => s + (d.appointmentsToday || 0) + (d.waitingQueue || 0),
    0
  );
  const deptCount = Math.max(1, departmentWorkload.length);
  const departmentDemand = departmentWorkload.map((d) => {
    const currentLoad = (d.appointmentsToday || 0) + (d.waitingQueue || 0);
    const share =
      totalDeptLoad > 0 ? currentLoad / totalDeptLoad : 1 / deptCount;
    const forecastedVisits = hasSufficientData
      ? Math.round(forecastedOutpatientTotal * share)
      : 0;
    const doctorCapacityHorizon =
      (d.doctorsCount || 0) * Math.max(1, Math.round(horizonHours / 24)) * 16;

    return {
      departmentId: d.departmentId,
      department: d.department,
      code: d.code,
      currentLoad,
      doctorsCount: d.doctorsCount || 0,
      nursesCount: d.nursesCount || 0,
      forecastedVisits,
      estimatedCapacityVisits: doctorCapacityHorizon,
      capacityGap: Math.max(0, forecastedVisits - doctorCapacityHorizon),
    };
  });

  const estimatedPeriodCapacity =
    activeDoctors * Math.max(1, Math.round(horizonHours / 24)) * 16;

  return {
    engine: 'RULE_BASED_BASELINE_V1',
    generatedAt: now.toISOString(),
    horizonHours,
    forecastPeriodLabel:
      horizonHours === 168 ? 'Next 7 Days (Daily)' : `Next ${horizonHours} Hours`,
    isForecast: true,
    hasSufficientData,
    methodology:
      'Transparent diurnal-weighted projection anchored to 7-day MongoDB appointment history, today’s active bookings, live waiting queue, bed occupancy, and staffing rosters.',
    confidenceNote:
      'Baseline rule-based estimate derived strictly from observed MongoDB volume. No statistical confidence or ML accuracy percentage is fabricated.',
    modelInputs: [
      `7-day historical appointments: ${historicalTotalVisits}`,
      `Today’s scheduled appointments: ${activeAppointmentsCount}`,
      `Today’s queue tokens: ${todaysQueueCount}`,
      `Bed occupancy: ${occupiedBeds} / ${totalBeds}`,
      `Active doctors: ${activeDoctors} • Active clinical/ops staff: ${activeStaff}`,
      'Diurnal outpatient weighting: 1.25x (09:00–17:00), 0.85x (18:00–21:00), 0.45x overnight',
    ],
    baseline: {
      activeAppointmentsCount,
      todaysQueueCount,
      historicalTotalVisits,
      historicalAvgDaily: Number(historicalAvgDaily.toFixed(1)),
      totalBeds,
      occupiedBeds,
      currentOccupancyPercent: Math.round(baseBedOccupancyRate * 100),
      activeDoctors,
      activeStaff,
      estimatedPeriodCapacity,
    },
    summary: {
      forecastedOutpatientVisits: forecastedOutpatientTotal,
      historicalOutpatientVisits: historicalTotalVisits,
      peakPeriodLabel: peakStep?.label || 'N/A',
      peakExpectedVisits: peakStep?.projectedOutpatientVisits ?? 0,
      capacityStatus:
        !hasSufficientData
          ? 'INSUFFICIENT_DATA'
          : forecastedOutpatientTotal > estimatedPeriodCapacity
          ? 'EXCEEDS_CAPACITY'
          : 'WITHIN_CAPACITY',
    },
    historicalSeries: historicalDailyCounts,
    series,
    trendSeries,
    departmentDemand,
  };
}

module.exports = {
  buildDemandForecast,
};
