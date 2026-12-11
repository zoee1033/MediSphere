import React, { useEffect, useState } from 'react';
import { AlertTriangle, Info, Play, Siren } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchDepartmentsList } from '../../services/appointmentsService';
import { runEmergencySimulation } from '../../services/intelligenceService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '../../components/ui';

export function AdminSimulationPage() {
  const [scenarioType, setScenarioType] = useState('MASS_CASUALTY');
  const [incomingPatients, setIncomingPatients] = useState(25);
  const [durationHours, setDurationHours] = useState(12);
  const [staffReductionPercent, setStaffReductionPercent] = useState(0);
  const [departments, setDepartments] = useState([]);
  const [targetDepartmentId, setTargetDepartmentId] = useState('');
  const [additionalDoctors, setAdditionalDoctors] = useState(0);
  const [additionalNurses, setAdditionalNurses] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    fetchDepartmentsList()
      .then((res) => setDepartments(res.data || []))
      .catch(() => {});
  }, []);

  const handleRunSimulation = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const res = await runEmergencySimulation({
        scenarioType,
        incomingPatients: Number(incomingPatients),
        durationHours: Number(durationHours),
        staffReductionPercent: Number(staffReductionPercent),
        targetDepartmentId: targetDepartmentId || undefined,
        additionalDoctors: Number(additionalDoctors || 0),
        additionalNurses: Number(additionalNurses || 0),
      });
      setResult(res.data);
    } catch (err) {
      setError(err.message || 'Unable to run emergency simulation.');
    } finally {
      setSubmitting(false);
    }
  };

  const impactBars = result
    ? [
        {
          label: 'Bed Pool Strain',
          value: `${result.projectedImpact.projectedAdmissions} needed`,
          pct: Math.min(
            100,
            Math.round(
              (result.projectedImpact.projectedAdmissions /
                Math.max(1, result.liveBaseline.totalBeds)) *
                100
            )
          ),
          barColor: 'bg-red-500',
        },
        {
          label: 'ICU Cases',
          value: `${result.projectedImpact.projectedIcuCases} critical`,
          pct: Math.min(
            100,
            Math.round(
              (result.projectedImpact.projectedIcuCases /
                Math.max(1, result.projectedImpact.projectedAdmissions)) *
                100
            )
          ),
          barColor: 'bg-amber-400',
        },
        {
          label: 'OT Strain',
          value: `${result.projectedImpact.otUtilizationStrain}x suites`,
          pct: Math.min(100, Math.round(result.projectedImpact.otUtilizationStrain * 35)),
          barColor: 'bg-sky-400',
        },
        {
          label: 'Bed Shortfall',
          value:
            result.projectedImpact.bedShortfall > 0
              ? `-${result.projectedImpact.bedShortfall} beds`
              : 'Covered',
          pct:
            result.projectedImpact.bedShortfall > 0
              ? Math.min(100, result.projectedImpact.bedShortfall * 10)
              : 15,
          barColor:
            result.projectedImpact.bedShortfall > 0
              ? 'bg-red-500'
              : 'bg-emerald-400',
        },
      ]
    : [];

  const cmp = result?.staffingComparison;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        <Card theme="admin" className="lg:col-span-6">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge theme="admin" variant="warning">
                <Siren className="h-3.5 w-3.5" />
                SIMULATED ESTIMATE
              </Badge>
              <Badge theme="admin" variant="neutral">
                Read-Only Stress Test
              </Badge>
            </div>
            <CardTitle theme="admin" className="mt-2 text-2xl">
              Operational &amp; Emergency What-If Simulation
            </CardTitle>
            <CardDescription theme="admin">
              Compare current hospital workload vs. simulated surge and staffing
              reallocation scenarios (e.g. adding doctors to General Medicine).
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form onSubmit={handleRunSimulation} className="space-y-4">
              <Select
                theme="admin"
                label="Scenario"
                value={scenarioType}
                onChange={(e) => setScenarioType(e.target.value)}
                options={[
                  {
                    value: 'MASS_CASUALTY',
                    label: 'Mass Casualty Incident (Multiple Trauma)',
                  },
                  {
                    value: 'RESPIRATORY_SURGE',
                    label: 'Acute Respiratory Surge',
                  },
                  {
                    value: 'ICU_OVERFLOW',
                    label: 'Critical Care Capacity Overflow',
                  },
                  {
                    value: 'STAFF_SHORTAGE',
                    label: 'Clinical Workforce Shortage',
                  },
                ]}
              />

              <div className="grid grid-cols-3 gap-3">
                <Input
                  theme="admin"
                  label="Incoming Patients"
                  type="number"
                  min="0"
                  max="500"
                  value={incomingPatients}
                  onChange={(e) => setIncomingPatients(e.target.value)}
                />
                <Input
                  theme="admin"
                  label="Hours"
                  type="number"
                  min="4"
                  max="72"
                  value={durationHours}
                  onChange={(e) => setDurationHours(e.target.value)}
                />
                <Input
                  theme="admin"
                  label="Staff Cut (%)"
                  type="number"
                  min="0"
                  max="80"
                  value={staffReductionPercent}
                  onChange={(e) => setStaffReductionPercent(e.target.value)}
                />
              </div>

              <div className="grid gap-3 rounded-xl border border-cmd-border bg-cmd-bg/50 p-3 sm:grid-cols-3">
                <Select
                  theme="admin"
                  label="Focus Department"
                  placeholder="Hospital-Wide"
                  value={targetDepartmentId}
                  onChange={(e) => setTargetDepartmentId(e.target.value)}
                  options={departments.map((d) => ({
                    value: d._id,
                    label: `${d.name} (${d.code})`,
                  }))}
                />
                <Input
                  theme="admin"
                  label="Add Doctors (+)"
                  type="number"
                  min="0"
                  max="25"
                  value={additionalDoctors}
                  onChange={(e) => setAdditionalDoctors(e.target.value)}
                />
                <Input
                  theme="admin"
                  label="Add Nurses (+)"
                  type="number"
                  min="0"
                  max="40"
                  value={additionalNurses}
                  onChange={(e) => setAdditionalNurses(e.target.value)}
                />
              </div>

              {error && <p className="text-xs text-red-300">{error}</p>}

              <Button
                type="submit"
                theme="admin"
                variant="primary"
                loading={submitting}
                className="w-full"
              >
                <Play className="h-4 w-4" />
                Run What-If Simulation
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card theme="admin" className="lg:col-span-6">
          <CardHeader className="flex items-center justify-between">
            <div>
              <CardTitle theme="admin">Simulated Impact Summary</CardTitle>
              <CardDescription theme="admin">
                {result
                  ? `Simulated Risk: ${result.projectedImpact.riskLevel} • Scope: ${result.inputs.targetDepartment}`
                  : 'Configure surge & staffing parameters on the left and click Run What-If Simulation.'}
              </CardDescription>
            </div>
            {result && (
              <Badge
                theme="admin"
                variant={
                  result.projectedImpact.riskLevel === 'CRITICAL'
                    ? 'danger'
                    : result.projectedImpact.riskLevel === 'ELEVATED'
                    ? 'warning'
                    : 'success'
                }
              >
                {result.projectedImpact.riskLevel}
              </Badge>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            {!result ? (
              <p className="py-10 text-center text-xs text-cmd-muted">
                Results are computed dynamically against current MongoDB beds,
                doctors, nurses, and operation theatres.
              </p>
            ) : (
              <>
                {impactBars.map((bar) => (
                  <div key={bar.label} className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-cmd-muted">{bar.label}</span>
                      <span className="font-mono font-semibold text-cmd-text">
                        {bar.value}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-cmd-bg">
                      <div
                        className={`h-full rounded-full ${bar.barColor}`}
                        style={{ width: `${bar.pct}%` }}
                      />
                    </div>
                  </div>
                ))}

                {cmp && (
                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-cmd-border bg-cmd-bg/60 p-3 text-xs">
                    <div>
                      <p className="text-cmd-muted">Workload (Current → Simulated)</p>
                      <p className="font-mono font-bold text-cmd-text">
                        {cmp.currentWorkload} → {cmp.simulatedWorkload} patients
                      </p>
                    </div>
                    <div>
                      <p className="text-cmd-muted">Doctors ({cmp.scopeName})</p>
                      <p className="font-mono font-bold text-cmd-mint">
                        {cmp.currentDoctors} → {cmp.simulatedDoctors} Dr
                      </p>
                    </div>
                    <div>
                      <p className="text-cmd-muted">Utilization Before → After</p>
                      <p className="font-mono font-bold text-cmd-text">
                        {cmp.currentUtilizationPercent}% → {cmp.simulatedUtilizationPercent}%
                      </p>
                    </div>
                    <div>
                      <p className="text-cmd-muted">Est. Wait Change</p>
                      <p className="font-mono font-bold text-amber-300">
                        {cmp.estimatedWaitBeforeMinutes}m → {cmp.estimatedWaitAfterMinutes}m (
                        {cmp.waitTimeDeltaMinutes > 0 ? `+${cmp.waitTimeDeltaMinutes}` : cmp.waitTimeDeltaMinutes}m)
                      </p>
                    </div>
                  </div>
                )}

                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <strong>Protocol:</strong> {result.recommendedProtocol}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {result && (
        <>
          <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{result.disclaimer}</span>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <Card theme="admin">
              <CardHeader>
                <div className="flex items-center gap-2 text-cmd-mint">
                  <Info className="h-4 w-4" />
                  <CardTitle theme="admin" className="text-base">
                    Assumptions Used
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-xs text-cmd-muted">
                  {(result.assumptions || []).map((a, i) => (
                    <li key={i}>• {a}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>

            <Card theme="admin">
              <CardHeader>
                <div className="flex items-center gap-2 text-amber-300">
                  <AlertTriangle className="h-4 w-4" />
                  <CardTitle theme="admin" className="text-base">
                    Model Limitations
                  </CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-xs text-cmd-muted">
                  {(result.limitations || []).map((l, i) => (
                    <li key={i}>• {l}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>

          <Card theme="admin">
            <CardHeader>
              <CardTitle theme="admin">
                Simulated Surge Arrival vs. Live Effective Bed Pool
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={result.timeline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#254C4B" />
                    <XAxis dataKey="hour" stroke="#9AB5AF" fontSize={12} />
                    <YAxis stroke="#9AB5AF" fontSize={12} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0E2424',
                        borderColor: '#254C4B',
                        borderRadius: '0.75rem',
                        color: '#F3F7F5',
                      }}
                    />
                    <Legend />
                    <Bar
                      dataKey="cumulativeArrivals"
                      name="Surge Arrivals (Simulated)"
                      fill="#38BDF8"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="bedsRequired"
                      name="Beds Required (Simulated)"
                      fill="#EF4444"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="availableBedCapacity"
                      name="Live Effective Bed Pool"
                      fill="#88C9B5"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
