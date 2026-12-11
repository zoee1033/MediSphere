import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CalendarDays,
  CalendarClock,
  Plus,
  QrCode,
  XCircle,
} from 'lucide-react';
import {
  cacheQrToken,
  cancelAppointment,
  fetchAppointments,
  fetchDoctorSlots,
  getCachedQrToken,
  issueAppointmentQrPass,
  rescheduleAppointment,
} from '../../services/appointmentsService';
import { AppointmentStatusBadge } from '../../components/appointments/AppointmentStatusBadge';
import { AppointmentQrPass } from '../../components/appointments/AppointmentQrPass';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Input,
  LoadingState,
  Modal,
} from '../../components/ui';

function getTodayDateStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
}

export function PatientAppointmentsPage() {
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [timeframe, setTimeframe] = useState('all');
  const [page, setPage] = useState(1);

  // Reschedule modal
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState(getTodayDateStr());
  const [newSlotsData, setNewSlotsData] = useState(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [newSlot, setNewSlot] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionSubmitting, setActionSubmitting] = useState(false);

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  // QR Pass modal
  const [qrTarget, setQrTarget] = useState(null);
  const [qrToken, setQrToken] = useState('');
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState('');

  const openQrModal = async (apt) => {
    setQrTarget(apt);
    setQrError('');
    const cached = getCachedQrToken(apt._id);
    if (cached) {
      setQrToken(cached);
      return;
    }
    setQrToken('');
    setQrLoading(true);
    try {
      const res = await issueAppointmentQrPass(apt._id);
      setQrToken(res.data?.qrCheckInToken || '');
    } catch (err) {
      setQrError(err.message || 'Unable to retrieve QR check-in pass.');
    } finally {
      setQrLoading(false);
    }
  };

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAppointments({
        page,
        limit: 10,
        timeframe,
        search: search || undefined,
      });
      setAppointments(res.data || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Unable to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [page, timeframe, search]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const loadRescheduleSlots = useCallback(async (doctorId, dateStr) => {
    if (!doctorId || !dateStr) return;
    setSlotsLoading(true);
    setNewSlot('');
    setActionError('');
    try {
      const res = await fetchDoctorSlots(doctorId, dateStr);
      setNewSlotsData(res.data);
    } catch (err) {
      setActionError(err.message || 'Failed to load slots.');
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  const openRescheduleModal = (apt) => {
    const initialDate = apt.scheduledDate >= getTodayDateStr()
      ? apt.scheduledDate
      : getTodayDateStr();
    setRescheduleTarget(apt);
    setNewDate(initialDate);
    setNewSlot('');
    setRescheduleReason('');
    setActionError('');
    loadRescheduleSlots(apt.doctor?._id, initialDate);
  };

  const handleConfirmReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget || !newSlot) return;
    setActionSubmitting(true);
    setActionError('');
    try {
      const res = await rescheduleAppointment(rescheduleTarget._id, {
        scheduledDate: newDate,
        startTime: newSlot,
        reason: rescheduleReason,
      });
      if (res.data?._id && res.data?.qrCheckInToken) {
        cacheQrToken(res.data._id, res.data.qrCheckInToken);
      }
      setRescheduleTarget(null);
      loadAppointments();
    } catch (err) {
      setActionError(err.message || 'Unable to reschedule appointment.');
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setActionSubmitting(true);
    setActionError('');
    try {
      await cancelAppointment(cancelTarget._id, {
        reason: cancelReason,
      });
      setCancelTarget(null);
      setCancelReason('');
      loadAppointments();
    } catch (err) {
      setActionError(err.message || 'Unable to cancel appointment.');
    } finally {
      setActionSubmitting(false);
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
      key: 'doctor',
      label: 'Specialist',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">
            {row.doctor?.user?.fullName || 'Doctor'}
          </p>
          <p className="text-xs text-ink-muted">
            {row.department?.name} • {row.doctor?.specialization}
          </p>
        </div>
      ),
    },
    {
      key: 'scheduledDate',
      label: 'Date & Time',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-medium text-ink">
            {row.scheduledDate}
          </p>
          <p className="font-mono text-xs text-ink-muted">
            {row.startTime} – {row.endTime}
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
      label: 'Manage',
      render: (row) => {
        const canModify = ['PENDING', 'CONFIRMED'].includes(row.status);
        const canShowQr = canModify && row.scheduledDate >= getTodayDateStr();
        if (!canModify) {
          return <span className="text-xs text-ink-subtle">—</span>;
        }
        return (
          <div className="flex flex-wrap gap-2">
            {canShowQr && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => openQrModal(row)}
              >
                <QrCode className="h-3.5 w-3.5" />
                QR Pass
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => openRescheduleModal(row)}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Reschedule
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setActionError('');
                setCancelReason('');
                setCancelTarget(row);
              }}
            >
              <XCircle className="h-3.5 w-3.5 text-red-700" />
              Cancel
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="patient">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="patient" variant="default">
              <CalendarDays className="h-3.5 w-3.5" />
              Outpatient Visits
            </Badge>
            <CardTitle theme="patient" className="mt-2 text-2xl">
              My Appointments &amp; History
            </CardTitle>
            <CardDescription theme="patient">
              Manage upcoming bookings, reschedule open slots, or review past
              consultations.
            </CardDescription>
          </div>
          <Button
            variant="primary"
            onClick={() => navigate('/patient/doctors')}
          >
            <Plus className="h-4 w-4" />
            Book Appointment
          </Button>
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
            emptyTitle="No appointments found"
            emptyDescription="Book an appointment with a specialist to see it scheduled here."
            searchValue={search}
            onSearchChange={(val) => {
              setPage(1);
              setSearch(val);
            }}
            searchPlaceholder="Search by reference # (APT-...)"
            page={meta.page}
            totalPages={meta.totalPages}
            totalItems={meta.total}
            onPageChange={setPage}
            filterSlot={
              <div className="flex gap-1.5">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'upcoming', label: 'Upcoming' },
                  { id: 'past', label: 'History' },
                ].map((tab) => (
                  <Button
                    key={tab.id}
                    size="sm"
                    variant={timeframe === tab.id ? 'primary' : 'outline'}
                    onClick={() => {
                      setPage(1);
                      setTimeframe(tab.id);
                    }}
                  >
                    {tab.label}
                  </Button>
                ))}
              </div>
            }
          />
        </CardContent>
      </Card>

      {/* Reschedule Modal */}
      <Modal
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        theme="patient"
        maxWidth="max-w-xl"
        title={`Reschedule ${rescheduleTarget?.appointmentNumber || ''}`}
        description={`Current slot: ${rescheduleTarget?.scheduledDate} at ${rescheduleTarget?.startTime}`}
      >
        <form onSubmit={handleConfirmReschedule} className="space-y-4">
          <Input
            label="New Date"
            type="date"
            min={getTodayDateStr()}
            value={newDate}
            onChange={(e) => {
              const d = e.target.value;
              setNewDate(d);
              loadRescheduleSlots(rescheduleTarget?.doctor?._id, d);
            }}
            required
          />

          <div>
            <p className="mb-2 text-sm font-medium text-ink">
              Available Time Slots
            </p>
            {slotsLoading ? (
              <LoadingState theme="patient" label="Loading slots..." />
            ) : !newSlotsData?.slots?.length ? (
              <p className="rounded-xl border border-dashed border-sage-border p-4 text-center text-xs text-ink-muted">
                No slots available on this date.
              </p>
            ) : (
              <div className="grid max-h-48 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
                {newSlotsData.slots.map((slot) => (
                  <button
                    key={slot.startTime}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => setNewSlot(slot.startTime)}
                    className={`rounded-xl border px-2.5 py-2 font-mono text-xs font-medium ${
                      !slot.available
                        ? 'cursor-not-allowed bg-cream-warm/60 text-ink-subtle line-through opacity-60'
                        : newSlot === slot.startTime
                        ? 'border-forest bg-forest text-white'
                        : 'border-sage-border bg-white text-forest-dark hover:border-forest'
                    }`}
                  >
                    {slot.startTime}
                  </button>
                ))}
              </div>
            )}
          </div>

          <Input
            label="Reason (Optional)"
            value={rescheduleReason}
            onChange={(e) => setRescheduleReason(e.target.value)}
            placeholder="e.g. Schedule conflict"
          />

          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setRescheduleTarget(null)}
            >
              Close
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={actionSubmitting}
              disabled={!newSlot}
            >
              Confirm Reschedule
            </Button>
          </div>
        </form>
      </Modal>

      {/* Cancel Modal */}
      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        theme="patient"
        title={`Cancel ${cancelTarget?.appointmentNumber || ''}?`}
        description="Cancelling releases this time slot for other patients."
      >
        <form onSubmit={handleConfirmCancel} className="space-y-4">
          <Input
            label="Cancellation Reason (Optional)"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g. Unable to attend"
          />

          {actionError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>
              Keep Appointment
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={actionSubmitting}
            >
              Cancel Appointment
            </Button>
          </div>
        </form>
      </Modal>

      {/* QR Pass Modal */}
      <Modal
        isOpen={Boolean(qrTarget)}
        onClose={() => setQrTarget(null)}
        theme="patient"
        maxWidth="max-w-xl"
        title={`Check-In QR Pass — ${qrTarget?.appointmentNumber || ''}`}
        description="Present this single-use QR pass at Reception on your appointment date."
      >
        <div className="space-y-4">
          <AppointmentQrPass
            appointment={qrTarget}
            qrToken={qrToken}
            loading={qrLoading}
            error={qrError}
            onRetry={() => openQrModal(qrTarget)}
          />
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setQrTarget(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
