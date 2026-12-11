/**
 * Modular Department Bottleneck Detection Engine (Rule-Based v1.1).
 * Evaluates every department against explicit bed, queue-to-doctor, and waiting-time thresholds.
 */
const SEVERITY_RANK = { LOW: 0, MODERATE: 1, HIGH: 2, CRITICAL: 3 };

function upgradeSeverity(current, candidate) {
  return SEVERITY_RANK[candidate] > SEVERITY_RANK[current] ? candidate : current;
}

function detectDepartmentBottlenecks({
  departmentWorkload = [],
  occupancyThresholdPercent = 85,
  waitThresholdMinutes = 45,
}) {
  const allDepartments = [];
  const bottlenecks = [];

  for (const dept of departmentWorkload) {
    const reasons = [];
    const suggestedActions = [];
    let severity = 'LOW';

    const bedUtilPercent =
      dept.totalBeds > 0
        ? Math.round((dept.occupiedBeds / dept.totalBeds) * 100)
        : 0;
    const doctorsCount = Number(dept.doctorsCount || 0);
    const nursesCount = Number(dept.nursesCount || 0);
    const waitingQueue = Number(dept.waitingQueue || 0);
    const appointmentsToday = Number(dept.appointmentsToday || 0);
    const avgWaitMinutes = Number(dept.avgWaitMinutes || 0);
    const currentLoad = appointmentsToday + waitingQueue;
    const queuePerDoctor =
      doctorsCount > 0 ? waitingQueue / doctorsCount : waitingQueue;

    // 1. Bed occupancy rules
    const criticalBedThreshold = Math.min(98, occupancyThresholdPercent + 10);
    const moderateBedThreshold = Math.max(60, occupancyThresholdPercent - 15);
    if (dept.totalBeds > 0 && bedUtilPercent >= criticalBedThreshold) {
      reasons.push(
        `Bed occupancy critically high at ${bedUtilPercent}% (critical >= ${criticalBedThreshold}%)`
      );
      severity = upgradeSeverity(severity, 'CRITICAL');
      suggestedActions.push(
        'Review bed availability, expedite cleaning turnover, and evaluate step-down discharges.'
      );
    } else if (dept.totalBeds > 0 && bedUtilPercent >= occupancyThresholdPercent) {
      reasons.push(
        `Bed occupancy at ${bedUtilPercent}% (threshold >= ${occupancyThresholdPercent}%)`
      );
      severity = upgradeSeverity(severity, 'HIGH');
      suggestedActions.push(
        'Review bed availability and prepare overflow beds for incoming admissions.'
      );
    } else if (dept.totalBeds > 0 && bedUtilPercent >= moderateBedThreshold) {
      reasons.push(
        `Bed occupancy approaching threshold at ${bedUtilPercent}% (moderate >= ${moderateBedThreshold}%)`
      );
      severity = upgradeSeverity(severity, 'MODERATE');
      suggestedActions.push('Monitor bed turnover cadence across wards.');
    }

    // 2. Waiting time rules
    const criticalWait = Math.round(waitThresholdMinutes * 1.5);
    const moderateWait = Math.round(waitThresholdMinutes * 0.6);
    if (avgWaitMinutes >= criticalWait && waitingQueue > 0) {
      reasons.push(
        `Average wait time ${avgWaitMinutes} min exceeds critical limit (>= ${criticalWait} min)`
      );
      severity = upgradeSeverity(severity, 'CRITICAL');
      suggestedActions.push(
        'Review doctor availability and redistribute non-urgent outpatient slots.'
      );
    } else if (avgWaitMinutes >= waitThresholdMinutes && waitingQueue > 0) {
      reasons.push(
        `Average wait time ${avgWaitMinutes} min exceeds alert threshold (>= ${waitThresholdMinutes} min)`
      );
      severity = upgradeSeverity(severity, 'HIGH');
      suggestedActions.push('Review staff allocation and open relief consultation rooms.');
    } else if (avgWaitMinutes >= moderateWait && waitingQueue > 0) {
      reasons.push(
        `Average wait time ${avgWaitMinutes} min (moderate >= ${moderateWait} min)`
      );
      severity = upgradeSeverity(severity, 'MODERATE');
    }

    // 3. Doctor / queue ratio rules
    if (waitingQueue > 0 && doctorsCount === 0) {
      reasons.push(
        `${waitingQueue} patient(s) waiting with 0 active doctors assigned`
      );
      severity = upgradeSeverity(severity, 'CRITICAL');
      suggestedActions.push(
        'Immediately review doctor availability or reassign on-call coverage.'
      );
    } else if (queuePerDoctor >= 6) {
      reasons.push(
        `Severe queue load (${queuePerDoctor.toFixed(1)} patients/doctor; critical >= 6)`
      );
      severity = upgradeSeverity(severity, 'CRITICAL');
      suggestedActions.push(
        'Adjust appointment capacity and review float physician allocation.'
      );
    } else if (queuePerDoctor >= 4) {
      reasons.push(
        `High queue-to-doctor ratio (${waitingQueue} waiting across ${doctorsCount} doctor(s); threshold >= 4)`
      );
      severity = upgradeSeverity(severity, 'HIGH');
      suggestedActions.push('Review doctor availability and queue pacing.');
    } else if (queuePerDoctor >= 2 || (appointmentsToday >= 8 && doctorsCount <= 1)) {
      reasons.push(
        appointmentsToday >= 8 && doctorsCount <= 1
          ? `${appointmentsToday} scheduled appointments with only ${doctorsCount} doctor`
          : `Moderate queue load (${queuePerDoctor.toFixed(1)} waiting/doctor)`
      );
      severity = upgradeSeverity(severity, 'MODERATE');
      suggestedActions.push('Adjust appointment capacity or balance afternoon slots.');
    }

    if (reasons.length === 0) {
      reasons.push('Load and capacity are currently within healthy operating thresholds.');
      suggestedActions.push('No corrective escalation required.');
    }

    const record = {
      departmentId: dept.departmentId,
      department: dept.department,
      code: dept.code,
      severity,
      currentLoad,
      appointmentsToday,
      waitingQueue,
      avgWaitMinutes,
      doctorsCount,
      nursesCount,
      occupiedBeds: dept.occupiedBeds || 0,
      totalBeds: dept.totalBeds || 0,
      bedUtilPercent,
      resourceCapacityLabel: `${doctorsCount} Dr • ${nursesCount} Nurse • ${dept.totalBeds || 0} Beds`,
      reasons,
      suggestedActions: Array.from(new Set(suggestedActions)),
    };

    allDepartments.push(record);
    if (severity !== 'LOW') {
      bottlenecks.push(record);
    }
  }

  return {
    engine: 'RULE_BASED_BOTTLENECK_V1',
    thresholds: {
      occupancyThresholdPercent,
      waitThresholdMinutes,
      queuePerDoctorHigh: 4,
      queuePerDoctorCritical: 6,
    },
    bottleneckCount: bottlenecks.length,
    bottlenecks,
    allDepartments,
  };
}

module.exports = {
  detectDepartmentBottlenecks,
};
