import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, PlayCircle, UserX } from 'lucide-react';
import {
  fetchAppointments,
  updateAppointmentStatus,
} from '../../services/appointmentsService';
import { AppointmentStatusBadge } from '../../components/appointments/AppointmentStatusBadge';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
} from '../../components/ui';

export function DoctorAppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [updatingId, setUpdatingId] = useState(null);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAppointments({
        page,
        limit: 12,
        date: dateFilter || undefined,
        status: statusFilter || undefined,
        search: search || undefined,
      });
      setAppointments(res.data || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [page, dateFilter, statusFilter, search]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleStatusChange = async (id, nextStatus) => {
    setUpdatingId(id);
    setError(null);
    try {
      await updateAppointmentStatus(id, { status: nextStatus });
      loadAppointments();
    } catch (err) {
      setError(err.message || 'Unable to update appointment status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const columns = [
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
          <p className="font-medium text-ink">
            {row.patient?.user?.fullName || 'Patient'}
          </p>
          <p className="font-mono text-xs text-ink-muted">
            {row.patient?.mrn} • {row.patient?.bloodGroup || 'UNKNOWN'}
          </p>
        </div>
      ),
    },
    {
      key: 'scheduledDate',
      label: 'Slot',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-medium">{row.scheduledDate}</p>
          <p className="font-mono text-xs text-ink-muted">
            {row.startTime} – {row.endTime}
          </p>
        </div>
      ),
    },
    {
      key: 'reasonForVisit',
      label: 'Reason',
      render: (row) => (
        <span className="text-xs text-ink-muted">
          {row.reasonForVisit || 'General consultation'}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <AppointmentStatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      label: 'Consultation Flow',
      render: (row) => {
        const busy = updatingId === row._id;
        return (
          <div className="flex flex-wrap gap-1.5">
            {['CONFIRMED', 'CHECKED_IN', 'WAITING'].includes(row.status) && (
              <Button
                size="sm"
                variant="secondary"
                loading={busy}
                onClick={() =>
                  handleStatusChange(row._id, 'IN_CONSULTATION')
                }
              >
                <PlayCircle className="h-3.5 w-3.5" />
                Start
              </Button>
            )}
            {['CONFIRMED', 'CHECKED_IN', 'WAITING', 'IN_CONSULTATION'].includes(
              row.status
            ) && (
              <Button
                size="sm"
                variant="primary"
                loading={busy}
                onClick={() => handleStatusChange(row._id, 'COMPLETED')}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Complete
              </Button>
            )}
            {['CONFIRMED', 'CHECKED_IN', 'WAITING'].includes(row.status) && (
              <Button
                size="sm"
                variant="outline"
                loading={busy}
                onClick={() => handleStatusChange(row._id, 'NO_SHOW')}
              >
                <UserX className="h-3.5 w-3.5" />
                No-Show
              </Button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Card theme="patient">
      <CardHeader>
        <Badge theme="patient" variant="default">
          <CalendarDays className="h-3.5 w-3.5" />
          Doctor Consultation Calendar
        </Badge>
        <CardTitle theme="patient" className="mt-2 text-2xl">
          Assigned Appointments
        </CardTitle>
        <CardDescription theme="patient">
          Inspect scheduled patients, start consultations, and mark visits
          completed.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable
          theme="patient"
          keyField="_id"
          columns={columns}
          data={appointments}
          loading={loading}
          error={error}
          onRetry={loadAppointments}
          emptyTitle="No appointments scheduled"
          emptyDescription="Booked appointments assigned to you will appear here."
          searchValue={search}
          onSearchChange={(v) => {
            setPage(1);
            setSearch(v);
          }}
          searchPlaceholder="Search Ref # (APT-...)"
          page={meta.page}
          totalPages={meta.totalPages}
          totalItems={meta.total}
          onPageChange={setPage}
          filterSlot={
            <div className="flex flex-wrap gap-2">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setPage(1);
                  setDateFilter(e.target.value);
                }}
                aria-label="Filter by date"
                className="rounded-xl border border-sage-border bg-white px-3 py-2 text-xs text-ink"
              />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setPage(1);
                  setStatusFilter(e.target.value);
                }}
                aria-label="Filter by status"
                className="rounded-xl border border-sage-border bg-white px-3 py-2 text-xs text-ink"
              >
                <option value="">All Statuses</option>
                {[
                  'CONFIRMED',
                  'CHECKED_IN',
                  'WAITING',
                  'IN_CONSULTATION',
                  'COMPLETED',
                  'CANCELLED',
                  'NO_SHOW',
                ].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          }
        />
      </CardContent>
    </Card>
  );
}
