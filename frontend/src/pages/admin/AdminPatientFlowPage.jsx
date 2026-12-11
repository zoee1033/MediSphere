import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  CheckCircle2,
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
import { fetchQueueSnapshot } from '../../services/queueService';
import { getSocket } from '../../services/socketService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  StatCard,
} from '../../components/ui';

export function AdminPatientFlowPage() {
  const [snapshot, setSnapshot] = useState({ tokens: [], summary: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadFlow = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchQueueSnapshot();
      setSnapshot(res.data || { tokens: [], summary: null });
    } catch (err) {
      setError(err.message || 'Unable to load live patient flow.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFlow();
    const socket = getSocket();
    const onQueueUpdate = () => loadFlow();
    socket.on('queue:updated', onQueueUpdate);
    return () => socket.off('queue:updated', onQueueUpdate);
  }, [loadFlow]);

  const summary = snapshot.summary || {};
  const byDepartment = summary.byDepartment || [];

  const columns = [
    {
      key: 'tokenNumber',
      label: 'Token',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-cmd-mint">
          {row.tokenNumber}
        </span>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (row) => (
        <span>{row.patient?.user?.fullName || row.patient?.walkInName}</span>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      render: (row) => <span>{row.department?.name}</span>,
    },
    {
      key: 'doctor',
      label: 'Doctor',
      render: (row) => <span>{row.doctor?.user?.fullName}</span>,
    },
    {
      key: 'priority',
      label: 'Priority',
      render: (row) => (
        <Badge
          theme="admin"
          variant={row.priority === 'URGENT' ? 'danger' : 'neutral'}
        >
          {row.priority}
        </Badge>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge
          theme="admin"
          variant={
            row.status === 'COMPLETED'
              ? 'success'
              : row.status === 'WAITING'
              ? 'warning'
              : 'info'
          }
        >
          {row.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="admin">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge theme="admin" variant="default">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Real-Time Outpatient Flow
            </Badge>
            <h2 className="mt-2 font-display text-3xl font-bold text-cmd-text">
              Patient Flow &amp; Queue Telemetry
            </h2>
            <p className="mt-1 text-sm text-cmd-muted">
              Live MongoDB queue counts updated over Socket.IO for{' '}
              <span className="font-mono text-cmd-mint">
                {snapshot.queueDate || 'today'}
              </span>
              .
            </p>
          </div>
          <Button theme="admin" variant="outline" onClick={loadFlow}>
            <RefreshCw className="h-4 w-4" />
            Refresh Flow
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          theme="admin"
          label="Waiting Queue"
          value={loading ? '...' : summary.waitingCount ?? 0}
          subtext="Patients awaiting call"
          icon={Users}
        />
        <StatCard
          theme="admin"
          label="In Consultation"
          value={loading ? '...' : summary.inConsultationCount ?? 0}
          subtext="Active doctor visits"
          icon={Activity}
        />
        <StatCard
          theme="admin"
          label="Completed Today"
          value={loading ? '...' : summary.completedCount ?? 0}
          subtext="Finished outpatient visits"
          icon={CheckCircle2}
        />
        <StatCard
          theme="admin"
          label="Avg Wait Time"
          value={loading ? '...' : `${summary.averageWaitMinutes ?? 0}m`}
          subtext="Computed across active queue"
          icon={Clock}
        />
      </div>

      <Card theme="admin">
        <CardHeader>
          <CardTitle theme="admin">Department Throughput Breakdown</CardTitle>
          <CardDescription theme="admin">
            Live queue volume across clinical departments today.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {byDepartment.length === 0 ? (
            <p className="py-8 text-center text-sm text-cmd-muted">
              No queue tokens issued today yet. Check in an appointment or
              register a walk-in to observe live throughput.
            </p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byDepartment}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#2A5250" />
                  <XAxis dataKey="department" stroke="#9DB8B2" fontSize={12} />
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
                  <Bar dataKey="waiting" name="Waiting" fill="#EAB308" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="inConsultation" name="In Consult" fill="#88C9B5" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completed" name="Completed" fill="#34D399" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card theme="admin">
        <CardHeader>
          <CardTitle theme="admin">Today’s Hospital Queue Stream</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            theme="admin"
            keyField="_id"
            columns={columns}
            data={snapshot.tokens || []}
            loading={loading}
            error={error}
            onRetry={loadFlow}
            emptyTitle="No tokens issued today"
            emptyDescription="Outpatient queue tokens will appear here live."
          />
        </CardContent>
      </Card>
    </div>
  );
}
