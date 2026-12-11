import React, { useCallback, useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Siren,
  SkipForward,
  Ticket,
  UserCheck,
} from 'lucide-react';
import { fetchAppointments } from '../../services/appointmentsService';
import {
  checkInAppointment,
  fetchEmergencyCases,
  fetchQueueSnapshot,
  updateQueueTokenStatus,
} from '../../services/queueService';
import { getSocket } from '../../services/socketService';
import { AppointmentStatusBadge } from '../../components/appointments/AppointmentStatusBadge';
import { QrCheckInScanner } from '../../components/receptionist/QrCheckInScanner';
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

function getTodayDateStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
}

export function ReceptionistCheckInPage() {
  const [appointments, setAppointments] = useState([]);
  const [queueData, setQueueData] = useState({ tokens: [], summary: null });
  const [emergencyCases, setEmergencyCases] = useState([]);
  const [manualSearch, setManualSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [issuedBanner, setIssuedBanner] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const today = getTodayDateStr();
      const [aptRes, qRes, emgRes] = await Promise.all([
        fetchAppointments({ date: today, limit: 50 }),
        fetchQueueSnapshot({ date: today }),
        fetchEmergencyCases().catch(() => ({ data: [] })),
      ]);
      const checkInCandidates = (aptRes.data || []).filter((a) =>
        ['PENDING', 'CONFIRMED'].includes(a.status)
      );
      setAppointments(checkInCandidates);
      setQueueData(qRes.data || { tokens: [], summary: null });
      setEmergencyCases(
        (emgRes.data || []).filter((c) => !['DISCHARGED'].includes(c.status))
      );
    } catch (err) {
      setError(err.message || 'Unable to load front desk queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
    const socket = getSocket();
    const refresh = () => loadData();
    socket.on('queue:updated', refresh);
    socket.on('appointment:created', refresh);
    socket.on('appointment:updated', refresh);
    socket.on('emergency:registered', refresh);
    return () => {
      socket.off('queue:updated', refresh);
      socket.off('appointment:created', refresh);
      socket.off('appointment:updated', refresh);
      socket.off('emergency:registered', refresh);
    };
  }, [loadData]);

  const handleCheckIn = async (appointmentId, priority = 'NORMAL') => {
    setBusyId(appointmentId);
    setError(null);
    try {
      const res = await checkInAppointment(appointmentId, { priority });
      setIssuedBanner(res.data);
      loadData();
    } catch (err) {
      setError(err.message || 'Check-in failed.');
    } finally {
      setBusyId(null);
    }
  };

  const handleTokenTransition = async (tokenId, status) => {
    setBusyId(tokenId);
    setError(null);
    try {
      await updateQueueTokenStatus(tokenId, { status });
      loadData();
    } catch (err) {
      setError(err.message || 'Failed to update queue token.');
    } finally {
      setBusyId(null);
    }
  };

  const checkInColumns = [
    {
      key: 'appointmentNumber',
      label: 'Ref #',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-forest-dark">
          {row.appointmentNumber}
        </span>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{row.patient?.user?.fullName}</p>
          <p className="font-mono text-xs text-ink-muted">{row.patient?.mrn}</p>
        </div>
      ),
    },
    {
      key: 'doctor',
      label: 'Doctor & Slot',
      render: (row) => (
        <div>
          <p className="text-sm text-ink">{row.doctor?.user?.fullName}</p>
          <p className="font-mono text-xs text-ink-muted">
            {row.startTime} • {row.department?.name}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <AppointmentStatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Check-In',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="primary"
            loading={busyId === row._id}
            onClick={() => handleCheckIn(row._id, 'NORMAL')}
          >
            <UserCheck className="h-3.5 w-3.5" />
            Check In
          </Button>
          <Button
            size="sm"
            variant="outline"
            loading={busyId === row._id}
            onClick={() => handleCheckIn(row._id, 'URGENT')}
          >
            Urgent Token
          </Button>
        </div>
      ),
    },
  ];

  const queueColumns = [
    {
      key: 'tokenNumber',
      label: 'Token',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-bold text-forest-dark">
            {row.tokenNumber}
          </span>
          {row.lane === 'EMERGENCY' && (
            <Badge theme="patient" variant="danger">
              EMERGENCY
            </Badge>
          )}
          {row.priority === 'URGENT' && row.lane !== 'EMERGENCY' && (
            <Badge theme="patient" variant="danger">
              URGENT
            </Badge>
          )}
        </div>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">
            {row.patient?.user?.fullName || row.patient?.walkInName}
          </p>
          <p className="font-mono text-xs text-ink-muted">{row.patient?.mrn}</p>
        </div>
      ),
    },
    {
      key: 'doctor',
      label: 'Doctor',
      render: (row) => (
        <div>
          <p className="text-sm">{row.doctor?.user?.fullName}</p>
          <p className="text-xs text-ink-muted">{row.department?.name}</p>
        </div>
      ),
    },
    {
      key: 'estimatedWaitMinutes',
      label: 'Est. Wait',
      render: (row) => (
        <span className="font-mono text-xs">
          {row.status === 'WAITING' ? `${row.estimatedWaitMinutes}m` : '—'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Queue Status',
      render: (row) => (
        <Badge
          theme="patient"
          variant={
            row.status === 'CALLED'
              ? 'info'
              : row.status === 'WAITING'
              ? 'warning'
              : row.status === 'COMPLETED'
              ? 'success'
              : 'neutral'
          }
        >
          {row.status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Queue Controls',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {row.status === 'WAITING' && (
            <Button
              size="sm"
              variant="primary"
              loading={busyId === row._id}
              onClick={() => handleTokenTransition(row._id, 'CALLED')}
            >
              <BellRing className="h-3.5 w-3.5" />
              Call
            </Button>
          )}
          {['WAITING', 'CALLED'].includes(row.status) && (
            <Button
              size="sm"
              variant="outline"
              loading={busyId === row._id}
              onClick={() => handleTokenTransition(row._id, 'SKIPPED')}
            >
              <SkipForward className="h-3.5 w-3.5" />
              Skip
            </Button>
          )}
        </div>
      ),
    },
  ];

  const summary = queueData.summary || {};
  const filteredAppointments = appointments.filter((a) => {
    const q = manualSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      (a.appointmentNumber || '').toLowerCase().includes(q) ||
      (a.patient?.user?.fullName || '').toLowerCase().includes(q) ||
      (a.patient?.mrn || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <QrCheckInScanner
        onCheckedIn={(token) => {
          setIssuedBanner(token);
          loadData();
        }}
      />

      {emergencyCases.length > 0 && (
        <Card theme="patient" className="border-red-300 bg-red-50/70">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-red-900">
              <Siren className="h-4 w-4 text-red-700" />
              Active Emergency Triage Lane ({emergencyCases.length})
            </div>
            <div className="flex flex-wrap gap-2">
              {emergencyCases.slice(0, 4).map((c) => (
                <Badge key={c._id} theme="patient" variant="danger">
                  {c.caseNumber} • {c.triageLevel} •{' '}
                  {c.patient?.user?.fullName || c.patient?.walkInName}
                </Badge>
              ))}
            </div>
          </div>
        </Card>
      )}
      {issuedBanner && (
        <Card theme="patient" className="border-emerald-300 bg-emerald-50/80">
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-emerald-900">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              <span>
                Issued Token{' '}
                <strong className="font-mono">{issuedBanner.tokenNumber}</strong>{' '}
                for{' '}
                <strong>
                  {issuedBanner.patient?.user?.fullName ||
                    issuedBanner.patient?.walkInName}
                </strong>{' '}
                (Est. wait ~{issuedBanner.estimatedWaitMinutes} min)
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setIssuedBanner(null)}
            >
              Dismiss
            </Button>
          </div>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          theme="patient"
          label="Awaiting Check-In"
          value={appointments.length}
          subtext="Today's confirmed bookings"
          icon={UserCheck}
        />
        <StatCard
          theme="patient"
          label="Waiting in Queue"
          value={summary.waitingCount ?? 0}
          subtext={`Avg wait: ${summary.averageWaitMinutes ?? 0} min`}
          icon={Clock}
        />
        <StatCard
          theme="patient"
          label="In Consultation"
          value={summary.inConsultationCount ?? 0}
          subtext="Active clinic visits"
          icon={Ticket}
        />
        <StatCard
          theme="patient"
          label="Completed Today"
          value={summary.completedCount ?? 0}
          subtext="Finished tokens today"
          icon={CheckCircle2}
        />
      </div>

      <Card theme="patient">
        <CardHeader>
          <CardTitle theme="patient">
            Manual Check-In Fallback (Today’s Appointments)
          </CardTitle>
          <CardDescription theme="patient">
            Search by patient name, MRN, or appointment reference if a QR code is
            unavailable.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            theme="patient"
            keyField="_id"
            columns={checkInColumns}
            data={filteredAppointments}
            loading={loading}
            error={error}
            onRetry={loadData}
            searchValue={manualSearch}
            onSearchChange={setManualSearch}
            searchPlaceholder="Search appointment ref, patient name, or MRN..."
            emptyTitle="No pending arrivals"
            emptyDescription="All scheduled appointments for today have already been checked in or completed."
          />
        </CardContent>
      </Card>

      <Card theme="patient">
        <CardHeader>
          <CardTitle theme="patient">Live Waiting Room Board</CardTitle>
          <CardDescription theme="patient">
            Real-time queue tokens ordered by priority and sequence.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            theme="patient"
            keyField="_id"
            columns={queueColumns}
            data={queueData.tokens || []}
            loading={loading}
            error={error}
            onRetry={loadData}
            emptyTitle="Queue is empty"
            emptyDescription="Tokens appear here immediately after check-in or walk-in intake."
          />
        </CardContent>
      </Card>
    </div>
  );
}
