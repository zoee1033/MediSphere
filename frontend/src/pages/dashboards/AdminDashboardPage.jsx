import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BedDouble,
  BriefcaseMedical,
  CalendarDays,
  Clock,
  RefreshCw,
  Users,
} from 'lucide-react';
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
import { fetchCommandCenter } from '../../services/operationsService';
import { getSocket } from '../../services/socketService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  LoadingState,
} from '../../components/ui';

export function AdminDashboardPage() {
  const navigate = useNavigate();
  const [telemetry, setTelemetry] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadCommandCenter = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCommandCenter();
      setTelemetry(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load Hospital Command Center.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCommandCenter();
    const socket = getSocket();
    const refresh = () => loadCommandCenter();
    socket.on('operations:updated', refresh);
    socket.on('queue:updated', refresh);
    socket.on('appointment:created', refresh);
    socket.on('appointment:updated', refresh);
    return () => {
      socket.off('operations:updated', refresh);
      socket.off('queue:updated', refresh);
      socket.off('appointment:created', refresh);
      socket.off('appointment:updated', refresh);
    };
  }, [loadCommandCenter]);

  const kpis = telemetry?.kpis || {};
  const alerts = telemetry?.criticalAlerts || [];
  const deptWorkload = telemetry?.departmentWorkload || [];
  const bedByType = telemetry?.bedOccupancyByType || [];
  const flowToday = telemetry?.patientFlowToday || {};
  const otData = telemetry?.operationTheatres || { theatres: [] };

  // Derive live campus pin readouts from real MongoDB telemetry
  const icuRows = bedByType.filter((b) =>
    ['ICU', 'CCU'].includes(b.bedType)
  );
  const icuTotal = icuRows.reduce((s, r) => s + r.total, 0);
  const icuOcc = icuRows.reduce((s, r) => s + r.occupied, 0);
  const icuPct = icuTotal ? Math.round((icuOcc / icuTotal) * 100) : 0;

  const emerDept = deptWorkload.find((d) => d.code === 'EMER');
  const emerPct = emerDept?.totalBeds
    ? Math.round((emerDept.occupiedBeds / emerDept.totalBeds) * 100)
    : flowToday.waiting
    ? Math.min(100, flowToday.waiting * 15)
    : 0;

  const otPct = otData.total
    ? Math.round(((otData.inSurgery || 0) / otData.total) * 100)
    : 0;

  const opdTotalActive =
    (flowToday.waiting || 0) + (flowToday.inConsultation || 0);

  return (
    <div className="space-y-6">
      {loading && !telemetry ? (
        <LoadingState
          theme="admin"
          label="Synchronizing live hospital telemetry..."
        />
      ) : error ? (
        <ErrorState theme="admin" message={error} onRetry={loadCommandCenter} />
      ) : (
        <>
          {/* Campus Aerial Visualization with Floating Live Pins matching reference */}
          <div className="relative overflow-hidden rounded-3xl border border-cmd-border bg-cmd-panel shadow-card-dark">
            <div className="relative h-72 sm:h-80 lg:h-96 w-full">
              <img
                src="/images/hospital-aerial-command.jpg"
                alt="MediSphere campus aerial telemetry"
                className="h-full w-full object-cover opacity-85"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0E2424] via-[#0E2424]/25 to-[#0E2424]/60" />

              {/* Top Right Timestamp & Refresh */}
              <div className="absolute right-4 top-4 flex items-center gap-2">
                <span className="rounded-full border border-cmd-border bg-[#0E2424]/85 px-3 py-1 font-mono text-[11px] text-cmd-muted backdrop-blur-md">
                  {telemetry?.date}
                </span>
                <button
                  type="button"
                  onClick={loadCommandCenter}
                  aria-label="Refresh telemetry"
                  className="rounded-full border border-cmd-border bg-[#0E2424]/85 p-1.5 text-cmd-mint backdrop-blur-md hover:bg-cmd-panel"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Floating Live Campus Zone Pins */}
              <div className="absolute inset-x-4 bottom-5 top-12 pointer-events-none">
                <div className="grid h-full grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 items-center">
                  <button
                    type="button"
                    onClick={() => navigate('/admin/patient-flow')}
                    className="pointer-events-auto self-start rounded-2xl border border-red-400/40 bg-[#0E2424]/85 px-3.5 py-2.5 text-left backdrop-blur-md transition hover:border-red-400"
                  >
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-red-300">
                      <span className="h-2 w-2 rounded-full bg-red-400" />
                      Emergency
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-white">
                      {emerPct}% load
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/admin/beds')}
                    className="pointer-events-auto self-center rounded-2xl border border-amber-400/40 bg-[#0E2424]/85 px-3.5 py-2.5 text-left backdrop-blur-md transition hover:border-amber-400"
                  >
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-300">
                      <span className="h-2 w-2 rounded-full bg-amber-400" />
                      ICU / CCU
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-white">
                      {icuPct}% ({icuOcc}/{icuTotal})
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/admin/patient-flow')}
                    className="pointer-events-auto self-end rounded-2xl border border-emerald-400/40 bg-[#0E2424]/85 px-3.5 py-2.5 text-left backdrop-blur-md transition hover:border-emerald-400"
                  >
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-300">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" />
                      OPD Queue
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-white">
                      {opdTotalActive} active
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/admin/beds')}
                    className="pointer-events-auto self-center rounded-2xl border border-cmd-mint/40 bg-[#0E2424]/85 px-3.5 py-2.5 text-left backdrop-blur-md transition hover:border-cmd-mint"
                  >
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-cmd-mint">
                      <span className="h-2 w-2 rounded-full bg-cmd-mint" />
                      Medical Wards
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-white">
                      {kpis.occupancyRatePercent ?? 0}% occupied
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate('/admin/theatres')}
                    className="pointer-events-auto self-start rounded-2xl border border-sky-400/40 bg-[#0E2424]/85 px-3.5 py-2.5 text-left backdrop-blur-md transition hover:border-sky-400"
                  >
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold text-sky-300">
                      <span className="h-2 w-2 rounded-full bg-sky-400" />
                      Surgical Block
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-white">
                      {otPct}% ({otData.inSurgery || 0}/{otData.total || 0} OT)
                    </p>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 5 Bottom Command KPI Cards matching reference */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card theme="admin" padding="p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-300">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-cmd-text">
                    {kpis.todaysAppointments ?? 0}
                  </p>
                  <p className="text-xs text-cmd-muted">Today&apos;s Appointments</p>
                  <p className="mt-1 text-[11px] text-emerald-300">
                    {kpis.completedAppointmentsToday ?? 0} completed
                  </p>
                </div>
              </div>
            </Card>

            <Card theme="admin" padding="p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cmd-mint/15 text-cmd-mint">
                  <BedDouble className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <p className="font-mono text-2xl font-bold text-cmd-text">
                    {kpis.occupiedBeds ?? 0} / {kpis.totalBeds ?? 0}
                  </p>
                  <p className="text-xs text-cmd-muted">Beds Occupied</p>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-cmd-bg">
                    <div
                      className="h-full rounded-full bg-cmd-mint transition-all"
                      style={{
                        width: `${Math.min(100, kpis.occupancyRatePercent || 0)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </Card>

            <Card theme="admin" padding="p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-cmd-text">
                    {kpis.activeStaff ?? 0}
                  </p>
                  <p className="text-xs text-cmd-muted">Active Staff</p>
                  <p className="mt-1 text-[11px] text-cmd-mint">
                    {kpis.onShiftToday ?? 0} on shift today
                  </p>
                </div>
              </div>
            </Card>

            <Card theme="admin" padding="p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-mono text-2xl font-bold text-cmd-text">
                    {kpis.averageWaitingTimeMinutes ?? 0} min
                  </p>
                  <p className="text-xs text-cmd-muted">Avg. Waiting Time</p>
                  <p className="mt-1 text-[11px] text-cmd-muted">
                    {kpis.availableBeds ?? 0} beds available
                  </p>
                </div>
              </div>
            </Card>

            <Card theme="admin" padding="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/15 text-red-300">
                    <AlertTriangle className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-cmd-text">
                      {alerts.length}
                    </p>
                    <p className="text-xs text-cmd-muted">Critical Alerts</p>
                  </div>
                </div>
                <Button
                  theme="admin"
                  size="sm"
                  variant="outline"
                  onClick={() => navigate('/admin/analytics')}
                >
                  View
                </Button>
              </div>
            </Card>
          </div>

          {/* Analytics Chart + Alerts + OTs */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card theme="admin" className="lg:col-span-7">
              <CardHeader className="flex items-center justify-between">
                <div>
                  <CardTitle theme="admin">
                    Department Workload &amp; Bed Capacity
                  </CardTitle>
                  <CardDescription theme="admin">
                    Live MongoDB capacity and outpatient load by department.
                  </CardDescription>
                </div>
                <Activity className="h-5 w-5 text-cmd-mint" />
              </CardHeader>
              <CardContent>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={deptWorkload}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#254C4B" />
                      <XAxis dataKey="code" stroke="#9AB5AF" fontSize={12} />
                      <YAxis
                        stroke="#9AB5AF"
                        fontSize={12}
                        allowDecimals={false}
                      />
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
                        dataKey="occupiedBeds"
                        name="Occupied Beds"
                        fill="#F59E0B"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="availableBeds"
                        name="Available Beds"
                        fill="#88C9B5"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        dataKey="appointmentsToday"
                        name="Today's Appts"
                        fill="#38BDF8"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card theme="admin" className="lg:col-span-5">
              <CardHeader className="flex items-center justify-between">
                <div>
                  <CardTitle theme="admin">Operation Theatres &amp; Alerts</CardTitle>
                  <CardDescription theme="admin">
                    {otData.available ?? 0} available • {otData.inSurgery ?? 0}{' '}
                    in surgery
                  </CardDescription>
                </div>
                <Button
                  theme="admin"
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/admin/theatres')}
                >
                  <BriefcaseMedical className="h-4 w-4" />
                  OTs
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                {(otData.theatres || []).map((ot) => (
                  <div
                    key={ot._id}
                    className="flex items-center justify-between rounded-xl border border-cmd-border bg-cmd-bg/60 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-cmd-mint">
                        {ot.theatreCode}
                      </span>
                      <span className="ml-2 text-cmd-text">{ot.name}</span>
                    </div>
                    <Badge
                      theme="admin"
                      variant={
                        ot.status === 'AVAILABLE'
                          ? 'success'
                          : ot.status === 'IN_SURGERY'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {ot.status.replace('_', ' ')}
                    </Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
