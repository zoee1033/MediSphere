import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Cpu,
  HelpCircle,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  fetchPredictiveOverview,
  generateRecommendations,
  reviewRecommendation,
} from '../../services/intelligenceService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  StatCard,
} from '../../components/ui';

const SEVERITY_BADGE = {
  LOW: 'success',
  MODERATE: 'info',
  HIGH: 'warning',
  CRITICAL: 'danger',
};

export function AdminAnalyticsPage() {
  const [horizonHours, setHorizonHours] = useState(48);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [generating, setGenerating] = useState(false);

  const [reviewTarget, setReviewTarget] = useState(null);
  const [decision, setDecision] = useState('APPROVED');
  const [reviewNotes, setReviewNotes] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPredictiveOverview(horizonHours);
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load predictive analytics.');
    } finally {
      setLoading(false);
    }
  }, [horizonHours]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const handleGenerateRecs = async () => {
    setGenerating(true);
    setError(null);
    try {
      await generateRecommendations();
      loadAnalytics();
    } catch (err) {
      setError(err.message || 'Unable to generate recommendations.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setSubmittingReview(true);
    try {
      await reviewRecommendation(reviewTarget._id, { decision, reviewNotes });
      setReviewTarget(null);
      setReviewNotes('');
      loadAnalytics();
    } catch (err) {
      setError(err.message || 'Failed to record review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const forecast = data?.forecast;
  const bottlenecks = data?.bottlenecks;
  const recommendations = data?.recommendations || [];
  const allDepartments = bottlenecks?.allDepartments || [];

  const bottleneckColumns = [
    {
      key: 'department',
      label: 'Department',
      render: (r) => (
        <div>
          <p className="font-semibold text-cmd-text">{r.department}</p>
          <p className="font-mono text-[11px] text-cmd-muted">{r.code}</p>
        </div>
      ),
    },
    {
      key: 'currentLoad',
      label: 'Load / Waiting',
      render: (r) => (
        <div className="font-mono text-xs">
          <p className="text-cmd-text">{r.currentLoad} total load</p>
          <p className="text-cmd-muted">{r.waitingQueue} waiting</p>
        </div>
      ),
    },
    {
      key: 'avgWaitMinutes',
      label: 'Avg Wait',
      render: (r) => <span className="font-mono text-xs">{r.avgWaitMinutes} min</span>,
    },
    {
      key: 'staffing',
      label: 'Capacity (Dr / Nurse / Beds)',
      render: (r) => (
        <div className="font-mono text-xs">
          <p className="text-cmd-mint">
            {r.doctorsCount} Dr • {r.nursesCount} Nurse
          </p>
          <p className="text-cmd-muted">
            {r.occupiedBeds}/{r.totalBeds} beds ({r.bedUtilPercent}%)
          </p>
        </div>
      ),
    },
    {
      key: 'severity',
      label: 'Severity',
      render: (r) => (
        <Badge theme="admin" variant={SEVERITY_BADGE[r.severity] || 'neutral'}>
          {r.severity}
        </Badge>
      ),
    },
    {
      key: 'reasons',
      label: 'Reason & Suggested Action',
      render: (r) => (
        <div className="max-w-xs space-y-1 text-[11px]">
          <p className="text-cmd-text">{r.reasons?.[0]}</p>
          <p className="text-cmd-mintSoft">{r.suggestedActions?.[0]}</p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="admin">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge theme="admin" variant="default">
                <Cpu className="h-3.5 w-3.5" />
                {forecast?.engine || 'RULE_BASED_BASELINE_V1'}
              </Badge>
              <Badge theme="admin" variant="info">
                Human Review Required
              </Badge>
            </div>
            <h2 className="mt-2 font-display text-3xl font-bold text-cmd-text">
              Demand Forecasting &amp; Bottleneck Prediction
            </h2>
            <p className="mt-1 text-xs text-cmd-muted">
              Generated:{' '}
              <span className="font-mono text-cmd-mint">
                {forecast?.generatedAt
                  ? new Date(forecast.generatedAt).toLocaleString('en-IN')
                  : '—'}
              </span>{' '}
              • Period: <strong>{forecast?.forecastPeriodLabel || `${horizonHours}h`}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[24, 48, 168].map((h) => (
              <Button
                key={h}
                theme="admin"
                size="sm"
                variant={horizonHours === h ? 'primary' : 'outline'}
                onClick={() => setHorizonHours(h)}
              >
                {h === 168 ? '7 Days (Weekly)' : `${h} Hours`}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {loading ? (
        <LoadingState theme="admin" label="Computing demand & capacity analytics..." />
      ) : error ? (
        <ErrorState theme="admin" message={error} onRetry={loadAnalytics} />
      ) : (
        <>
          {/* Phase 10E Forecast Summary Metrics */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              theme="admin"
              label="Forecasted Patient Demand"
              value={forecast?.summary?.forecastedOutpatientVisits ?? 0}
              subtext={`Predicted visits (${forecast?.forecastPeriodLabel})`}
              icon={BarChart3}
            />
            <StatCard
              theme="admin"
              label="7-Day Historical Demand"
              value={forecast?.summary?.historicalOutpatientVisits ?? 0}
              subtext={`Avg ${forecast?.baseline?.historicalAvgDaily ?? 0} actual visits/day`}
              icon={BarChart3}
            />
            <StatCard
              theme="admin"
              label="Expected Peak Period"
              value={forecast?.summary?.peakPeriodLabel || 'N/A'}
              subtext={`Peak estimate: ~${forecast?.summary?.peakExpectedVisits ?? 0} visits`}
              icon={AlertTriangle}
            />
            <StatCard
              theme="admin"
              label="Staff Capacity vs Demand"
              value={`${forecast?.baseline?.activeDoctors ?? 0} Dr / ${forecast?.baseline?.activeStaff ?? 0} Staff`}
              subtext={`Est. ${forecast?.baseline?.estimatedPeriodCapacity ?? 0} slot capacity`}
              icon={Cpu}
            />
          </div>

          {/* What is Demand Forecasting? Explanation Panel */}
          <Card theme="admin" className="border-cmd-mint/30">
            <CardHeader>
              <div className="flex items-center gap-2 text-cmd-mint">
                <HelpCircle className="h-4 w-4" />
                <CardTitle theme="admin" className="text-lg">
                  What is Demand Forecasting?
                </CardTitle>
              </div>
              <CardDescription theme="admin">
                Demand forecasting estimates the number of patients expected in a
                future period using historical hospital activity and available
                demand indicators. It helps administrators prepare staffing,
                appointments and resources before patient demand increases.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 text-xs md:grid-cols-2">
              <div className="rounded-xl border border-cmd-border bg-cmd-bg/60 p-3.5">
                <p className="font-semibold text-cmd-mint">Model Inputs &amp; Methodology</p>
                <ul className="mt-2 space-y-1 text-cmd-muted">
                  {(forecast?.modelInputs || []).map((item, idx) => (
                    <li key={idx}>• {item}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-cmd-border bg-cmd-bg/60 p-3.5">
                <p className="font-semibold text-cmd-mint">Scope &amp; Uncertainty Transparency</p>
                <p className="mt-2 leading-relaxed text-cmd-muted">
                  {forecast?.confidenceNote}
                </p>
                {forecast?.departmentDemand?.length > 0 && (
                  <div className="mt-3 space-y-1">
                    <p className="font-semibold text-cmd-text">
                      Top Department Demand Projections:
                    </p>
                    {forecast.departmentDemand.slice(0, 4).map((d) => (
                      <p key={d.departmentId} className="font-mono text-[11px] text-cmd-muted">
                        • {d.department}: {d.forecastedVisits} predicted vs{' '}
                        {d.estimatedCapacityVisits} cap ({d.doctorsCount} Dr)
                      </p>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Historical vs Predicted Demand Recharts Visualization */}
          <Card theme="admin">
            <CardHeader className="flex items-center justify-between">
              <div>
                <CardTitle theme="admin">
                  Historical Activity vs. Predicted Outpatient Demand ({forecast?.forecastPeriodLabel})
                </CardTitle>
                <CardDescription theme="admin">
                  Solid blue represents actual historical MongoDB visits; dashed
                  mint represents predicted future demand.
                </CardDescription>
              </div>
              <Badge theme="admin" variant="info">
                Predicted vs Historical
              </Badge>
            </CardHeader>
            <CardContent>
              {!forecast?.hasSufficientData ? (
                <div className="rounded-2xl border border-dashed border-cmd-border bg-cmd-bg/50 p-8 text-center text-sm text-cmd-muted">
                  Insufficient historical appointment or queue activity recorded
                  yet to plot a demand baseline. Book appointments or populate
                  demo hospital activity to observe live historical vs. predicted
                  trends.
                </div>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={forecast?.trendSeries || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#2A5250" />
                      <XAxis dataKey="label" stroke="#9DB8B2" fontSize={11} />
                      <YAxis stroke="#9DB8B2" fontSize={12} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#102B2B',
                          borderColor: '#2A5250',
                          borderRadius: '0.75rem',
                          color: '#F3F7F5',
                        }}
                      />
                      <Legend />
                      <Area
                        type="monotone"
                        dataKey="historicalOutpatientVisits"
                        name="Historical Visits (Actual)"
                        stroke="#38BDF8"
                        fill="#38BDF8"
                        fillOpacity={0.25}
                        connectNulls={false}
                      />
                      <Area
                        type="monotone"
                        dataKey="projectedOutpatientVisits"
                        name="Forecasted Visits (Predicted)"
                        stroke="#88C9B5"
                        strokeDasharray="5 5"
                        fill="#88C9B5"
                        fillOpacity={0.22}
                        connectNulls={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Phase 10F Bottleneck Prediction Explanation & Department Matrix */}
          <Card theme="admin">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2 text-amber-300">
                  <HelpCircle className="h-4 w-4" />
                  <CardTitle theme="admin">
                    What is Bottleneck Prediction? ({bottlenecks?.bottleneckCount ?? 0} Active Alerts)
                  </CardTitle>
                </div>
                <CardDescription theme="admin">
                  Bottleneck prediction identifies hospital departments or
                  processes that may experience delays because patient demand
                  exceeds available operational capacity. It helps
                  administrators identify potential congestion and take
                  corrective action before delays become severe.
                </CardDescription>
              </div>
              <Badge theme="admin" variant="neutral">
                Thresholds: Bed ≥ {bottlenecks?.thresholds?.occupancyThresholdPercent}% • Wait ≥{' '}
                {bottlenecks?.thresholds?.waitThresholdMinutes}m • Queue/Dr ≥ 4
              </Badge>
            </CardHeader>
            <CardContent>
              <DataTable
                theme="admin"
                keyField="departmentId"
                columns={bottleneckColumns}
                data={allDepartments}
              />
            </CardContent>
          </Card>

          {/* Resource Allocation Recommendations (Human-In-The-Loop) */}
          <Card theme="admin">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle theme="admin">
                  Resource Allocation Recommendations
                </CardTitle>
                <CardDescription theme="admin">
                  Every operational recommendation requires authorized human
                  approval before action.
                </CardDescription>
              </div>
              <Button
                theme="admin"
                variant="primary"
                loading={generating}
                onClick={handleGenerateRecs}
              >
                <Sparkles className="h-4 w-4" />
                Run Optimization Scan
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {recommendations.length === 0 ? (
                <p className="text-sm text-cmd-muted">
                  No recommendations queued yet. Click &ldquo;Run Optimization
                  Scan&rdquo; to evaluate current capacity.
                </p>
              ) : (
                recommendations.map((rec) => (
                  <div
                    key={rec._id}
                    className="flex flex-col justify-between gap-4 rounded-xl border border-cmd-border bg-cmd-bg/60 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge
                          theme="admin"
                          variant={
                            rec.status === 'APPROVED'
                              ? 'success'
                              : rec.status === 'REJECTED'
                              ? 'danger'
                              : 'warning'
                          }
                        >
                          {rec.status.replace('_', ' ')}
                        </Badge>
                        <Badge theme="admin" variant="neutral">
                          {rec.category}
                        </Badge>
                        <span className="text-sm font-semibold text-cmd-text">
                          {rec.title}
                        </span>
                      </div>
                      <p className="text-cmd-muted">
                        <strong>Rationale:</strong> {rec.rationale}
                      </p>
                      <p className="text-cmd-mintSoft">
                        <strong>Suggested Action:</strong> {rec.suggestedAction}
                      </p>
                      {rec.reviewedBy && (
                        <p className="text-[11px] text-cmd-muted">
                          Reviewed by {rec.reviewedBy.fullName}{' '}
                          {rec.reviewNotes ? `— "${rec.reviewNotes}"` : ''}
                        </p>
                      )}
                    </div>

                    {rec.status === 'PENDING_REVIEW' && (
                      <div className="flex shrink-0 gap-2">
                        <Button
                          theme="admin"
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            setDecision('APPROVED');
                            setReviewNotes('');
                            setReviewTarget(rec);
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Approve
                        </Button>
                        <Button
                          theme="admin"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setDecision('REJECTED');
                            setReviewNotes('');
                            setReviewTarget(rec);
                          }}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}

      <Modal
        isOpen={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        theme="admin"
        title={`${
          decision === 'APPROVED' ? 'Approve' : 'Reject'
        } Recommendation`}
        description={reviewTarget?.title || ''}
      >
        <form onSubmit={handleSubmitReview} className="space-y-4">
          <Input
            theme="admin"
            label="Human Reviewer Notes"
            value={reviewNotes}
            onChange={(e) => setReviewNotes(e.target.value)}
            placeholder="Record operational rationale for audit trail..."
          />
          <div className="flex justify-end gap-2">
            <Button
              theme="admin"
              variant="outline"
              onClick={() => setReviewTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              theme="admin"
              variant={decision === 'APPROVED' ? 'primary' : 'danger'}
              loading={submittingReview}
            >
              Confirm {decision}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
