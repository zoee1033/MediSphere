/**
 * Modular Resource Allocation Recommendation Generator (Rule-Based v1).
 * Outputs candidate recommendations requiring explicit human review.
 */
function buildCandidateRecommendations({
  commandCenterData,
  bottleneckReport,
}) {
  const candidates = [];
  const kpis = commandCenterData?.kpis || {};
  const theatres = commandCenterData?.operationTheatres || {};

  for (const bn of bottleneckReport?.bottlenecks || []) {
    if (bn.bedUtilPercent >= 80) {
      candidates.push({
        category: 'BED_CAPACITY',
        priority: 'HIGH',
        department: bn.departmentId,
        title: `Prepare overflow / step-down beds in ${bn.department}`,
        rationale: bn.reasons.join('; '),
        suggestedAction: `Prioritize cleaning turnover for ${bn.department} beds and review pending discharges with attending physicians.`,
      });
    }
    if (bn.waitingQueue >= 3) {
      candidates.push({
        category: 'QUEUE_FLOW',
        priority: 'MEDIUM',
        department: bn.departmentId,
        title: `Rebalance clinic queue load in ${bn.department}`,
        rationale: bn.reasons.join('; '),
        suggestedAction: `Assign an additional float physician or extend evening clinic slots for ${bn.department}.`,
      });
    }
  }

  if (kpis.cleaningBeds >= 2) {
    candidates.push({
      category: 'BED_CAPACITY',
      priority: 'MEDIUM',
      department: null,
      title: 'Expedite environmental services bed turnover',
      rationale: `${kpis.cleaningBeds} bed(s) currently awaiting cleaning clearance.`,
      suggestedAction:
        'Dispatch ward support staff to prioritize CLEANING -> AVAILABLE transitions.',
    });
  }

  if (kpis.activeStaff > 0 && kpis.onShiftToday < Math.ceil(kpis.activeStaff * 0.4)) {
    candidates.push({
      category: 'STAFFING',
      priority: 'MEDIUM',
      department: null,
      title: 'Review today’s active shift coverage',
      rationale: `Only ${kpis.onShiftToday} shift(s) logged today out of ${kpis.activeStaff} active personnel.`,
      suggestedAction:
        'Verify shift roster assignments in Workforce Management before peak clinic hours.',
    });
  }

  if (theatres.cleaning >= 1 && theatres.available <= 1) {
    candidates.push({
      category: 'OT_SCHEDULING',
      priority: 'HIGH',
      department: null,
      title: 'Prioritize Operation Theatre suite turnaround',
      rationale: `${theatres.available} OT(s) currently available while ${theatres.cleaning} suite(s) are in cleaning.`,
      suggestedAction:
        'Coordinate surgical nursing team to ready cleaning OT suites for urgent cases.',
    });
  }

  return candidates;
}

module.exports = {
  buildCandidateRecommendations,
};
