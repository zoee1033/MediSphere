import React, { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Plus, XCircle, AlertCircle } from 'lucide-react';
import {
  cancelAppointment,
  createAppointment,
  fetchAppointments,
  fetchDoctors,
  fetchDoctorSlots,
  searchPatients,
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
  ConfirmDialog,
  DataTable,
  Input,
  LoadingState,
  Modal,
  Select,
} from '../../components/ui';

function getTodayDateStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
}

export function ReceptionistAppointmentsPage() {
  const [appointments, setAppointments] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // Booking Modal State
  const [bookOpen, setBookOpen] = useState(false);
  const [patients, setPatients] = useState([]);
  const [patientQuery, setPatientQuery] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [bookingDate, setBookingDate] = useState(getTodayDateStr());
  const [slotsData, setSlotsData] = useState(null);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState('');

  // Cancel confirm
  const [cancelTarget, setCancelTarget] = useState(null);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAppointments({
        page,
        limit: 12,
        search: search || undefined,
      });
      setAppointments(res.data || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Unable to load hospital appointments.');
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const loadBookingOptions = useCallback(async () => {
    try {
      const [patRes, docRes] = await Promise.all([
        searchPatients(patientQuery),
        fetchDoctors({ availableOnly: 'true', limit: 50 }),
      ]);
      setPatients(patRes.data || []);
      setDoctors(docRes.data || []);
    } catch {
      // Errors handled on submit
    }
  }, [patientQuery]);

  useEffect(() => {
    if (bookOpen) {
      loadBookingOptions();
    }
  }, [bookOpen, loadBookingOptions]);

  const loadSlots = useCallback(async (doctorId, dateStr) => {
    if (!doctorId || !dateStr) return;
    setSlotsLoading(true);
    setSelectedSlot('');
    setBookError('');
    try {
      const res = await fetchDoctorSlots(doctorId, dateStr);
      setSlotsData(res.data);
    } catch (err) {
      setBookError(err.message || 'Unable to load doctor slots.');
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  const handleBookSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPatientId || !selectedDoctorId || !selectedSlot) {
      setBookError('Select patient, doctor, and an available time slot.');
      return;
    }
    setSubmitting(true);
    setBookError('');
    try {
      await createAppointment({
        patientId: selectedPatientId,
        doctorId: selectedDoctorId,
        scheduledDate: bookingDate,
        startTime: selectedSlot,
        reasonForVisit: reason,
        bookingType: 'RECEPTION',
      });
      setBookOpen(false);
      setSelectedSlot('');
      setReason('');
      loadAppointments();
    } catch (err) {
      setBookError(err.message || 'Failed to create appointment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async () => {
    if (!cancelTarget) return;
    try {
      await cancelAppointment(cancelTarget._id, {
        reason: 'Cancelled by Front Desk',
      });
      setCancelTarget(null);
      loadAppointments();
    } catch (err) {
      setError(err.message);
      setCancelTarget(null);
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
          <p className="font-mono text-xs text-ink-muted">{row.patient?.mrn}</p>
        </div>
      ),
    },
    {
      key: 'doctor',
      label: 'Doctor',
      render: (row) => (
        <div>
          <p className="text-sm text-ink">{row.doctor?.user?.fullName}</p>
          <p className="text-xs text-ink-muted">{row.department?.name}</p>
        </div>
      ),
    },
    {
      key: 'scheduledDate',
      label: 'Date & Time',
      render: (row) => (
        <span className="font-mono text-xs">
          {row.scheduledDate} @ {row.startTime}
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
      label: 'Desk Actions',
      render: (row) =>
        ['PENDING', 'CONFIRMED'].includes(row.status) ? (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setCancelTarget(row)}
          >
            <XCircle className="h-3.5 w-3.5 text-red-700" />
            Cancel
          </Button>
        ) : (
          <span className="text-xs text-ink-subtle">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="patient">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="patient" variant="default">
              <CalendarDays className="h-3.5 w-3.5" />
              Front Desk Scheduling
            </Badge>
            <CardTitle theme="patient" className="mt-2 text-2xl">
              Hospital Appointment Desk
            </CardTitle>
            <CardDescription theme="patient">
              Book appointments on behalf of registered or walk-in patients and
              manage desk cancellations.
            </CardDescription>
          </div>
          <Button
            variant="primary"
            onClick={() => {
              setBookError('');
              setBookOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Book for Patient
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
            searchValue={search}
            onSearchChange={(v) => {
              setPage(1);
              setSearch(v);
            }}
            searchPlaceholder="Search appointment reference #..."
            page={meta.page}
            totalPages={meta.totalPages}
            totalItems={meta.total}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      <Modal
        isOpen={bookOpen}
        onClose={() => setBookOpen(false)}
        theme="patient"
        maxWidth="max-w-xl"
        title="Book Appointment for Patient"
        description="Receptionist booking creates a confirmed outpatient slot."
      >
        <form onSubmit={handleBookSubmit} className="space-y-4">
          <Input
            label="Filter Patients (Name, Email, MRN)"
            value={patientQuery}
            onChange={(e) => setPatientQuery(e.target.value)}
            placeholder="Type to search patients..."
          />
          <Select
            label="Select Patient"
            required
            placeholder="Choose registered patient..."
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            options={patients.map((p) => ({
              value: p._id,
              label: `${p.user?.fullName || 'Patient'} (${p.mrn})`,
            }))}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Select Doctor"
              required
              placeholder="Choose doctor..."
              value={selectedDoctorId}
              onChange={(e) => {
                const docId = e.target.value;
                setSelectedDoctorId(docId);
                loadSlots(docId, bookingDate);
              }}
              options={doctors.map((d) => ({
                value: d._id,
                label: `${d.user?.fullName} — ${d.department?.name || d.specialization}`,
              }))}
            />
            <Input
              label="Date"
              type="date"
              min={getTodayDateStr()}
              value={bookingDate}
              onChange={(e) => {
                const d = e.target.value;
                setBookingDate(d);
                loadSlots(selectedDoctorId, d);
              }}
              required
            />
          </div>

          {selectedDoctorId && (
            <div>
              <p className="mb-2 text-sm font-medium text-ink">
                Available Slots
              </p>
              {slotsLoading ? (
                <LoadingState theme="patient" label="Loading slots..." />
              ) : !slotsData?.slots?.length ? (
                <p className="rounded-xl border border-dashed border-sage-border p-3 text-xs text-ink-muted">
                  No open slots on this date.
                </p>
              ) : (
                <div className="grid max-h-44 grid-cols-4 gap-2 overflow-y-auto">
                  {slotsData.slots.map((slot) => (
                    <button
                      key={slot.startTime}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setSelectedSlot(slot.startTime)}
                      className={`rounded-xl border px-2 py-2 font-mono text-xs ${
                        !slot.available
                          ? 'bg-cream-warm/60 text-ink-subtle line-through opacity-60'
                          : selectedSlot === slot.startTime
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
          )}

          <Input
            label="Reason for Visit"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Walk-in chest checkup"
          />

          {bookError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{bookError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setBookOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              disabled={!selectedPatientId || !selectedDoctorId || !selectedSlot}
            >
              Confirm Booking
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancel}
        variant="danger"
        title="Cancel Patient Appointment?"
        message={`Cancel appointment ${cancelTarget?.appointmentNumber} for ${cancelTarget?.patient?.user?.fullName}?`}
        confirmLabel="Confirm Cancel"
      />
    </div>
  );
}
