import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  MapPin,
  Search,
  Stethoscope,
} from 'lucide-react';
import {
  cacheQrToken,
  createAppointment,
  fetchDepartmentsList,
  fetchDoctors,
  fetchDoctorSlots,
} from '../../services/appointmentsService';
import { AppointmentQrPass } from '../../components/appointments/AppointmentQrPass';
import { formatINR } from '../../utils/currency';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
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

function getDoctorInitials(name = '') {
  return name
    .replace(/^Dr\.\s*/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('');
}

export function PatientDoctorsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [doctors, setDoctors] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [slotsByDoctor, setSlotsByDoctor] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [departmentId, setDepartmentId] = useState('');
  const [selectedDate, setSelectedDate] = useState(getTodayDateStr());

  // Booking modal
  const [bookingModal, setBookingModal] = useState(null); // { doctor, startTime }
  const [reasonForVisit, setReasonForVisit] = useState('');
  const [bookingSubmitting, setBookingSubmitting] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(null);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q !== null) setSearch(q);
  }, [searchParams]);

  const loadDoctorsAndSlots = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDoctors({
        search: search || undefined,
        departmentId: departmentId || undefined,
        limit: 24,
      });
      const list = res.data || [];
      setDoctors(list);

      // Load live available slots for the selected date for inline slot chips
      const slotEntries = await Promise.all(
        list.map(async (doc) => {
          try {
            const sRes = await fetchDoctorSlots(doc._id, selectedDate);
            return [doc._id, sRes.data?.slots || []];
          } catch {
            return [doc._id, []];
          }
        })
      );
      setSlotsByDoctor(Object.fromEntries(slotEntries));
    } catch (err) {
      setError(err.message || 'Unable to load doctors.');
    } finally {
      setLoading(false);
    }
  }, [search, departmentId, selectedDate]);

  useEffect(() => {
    loadDoctorsAndSlots();
  }, [loadDoctorsAndSlots]);

  useEffect(() => {
    fetchDepartmentsList()
      .then((res) => setDepartments(res.data || []))
      .catch(() => {});
  }, []);

  const openBookConfirm = (doctor, startTime = '') => {
    const openSlots = (slotsByDoctor[doctor._id] || []).filter(
      (s) => s.available
    );
    const picked = startTime || openSlots[0]?.startTime || '';
    setBookingModal({ doctor, startTime: picked, openSlots });
    setReasonForVisit('');
    setBookingError('');
    setBookingSuccess(null);
  };

  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!bookingModal?.doctor || !bookingModal?.startTime) {
      setBookingError('Select an available time slot.');
      return;
    }
    setBookingSubmitting(true);
    setBookingError('');
    try {
      const res = await createAppointment({
        doctorId: bookingModal.doctor._id,
        scheduledDate: selectedDate,
        startTime: bookingModal.startTime,
        reasonForVisit,
      });
      if (res.data?._id && res.data?.qrCheckInToken) {
        cacheQrToken(res.data._id, res.data.qrCheckInToken);
      }
      setBookingSuccess(res.data);
      loadDoctorsAndSlots();
    } catch (err) {
      setBookingError(err.message || 'Unable to complete booking.');
      if (err.status === 409) {
        loadDoctorsAndSlots();
      }
    } finally {
      setBookingSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Search + Date */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-forest-dark sm:text-4xl">
            Find Your Doctor
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Expert care, just a few clicks away.
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by doctor name or specialty..."
              aria-label="Search doctor or specialty"
              className="w-full rounded-full border border-sage-border bg-white py-2 pl-10 pr-4 text-xs text-ink focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
            />
          </div>
          <input
            type="date"
            min={getTodayDateStr()}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label="Select appointment date"
            className="rounded-full border border-sage-border bg-white px-4 py-2 font-mono text-xs text-forest-dark focus:border-forest focus:outline-none"
          />
        </div>
      </div>

      {/* Horizontal Department Pills matching reference */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setDepartmentId('')}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            departmentId === ''
              ? 'bg-forest text-white shadow-sm'
              : 'border border-sage-border bg-white text-ink-muted hover:border-forest/50 hover:text-forest-dark'
          }`}
        >
          All
        </button>
        {departments.map((dept) => (
          <button
            key={dept._id}
            type="button"
            onClick={() => setDepartmentId(dept._id)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              departmentId === dept._id
                ? 'bg-forest text-white shadow-sm'
                : 'border border-sage-border bg-white text-ink-muted hover:border-forest/50 hover:text-forest-dark'
            }`}
          >
            {dept.name}
          </button>
        ))}
      </div>

      {/* Horizontal Doctor Row Cards matching reference */}
      {loading ? (
        <LoadingState theme="patient" label="Loading specialists & live slots..." />
      ) : error ? (
        <ErrorState
          theme="patient"
          message={error}
          onRetry={loadDoctorsAndSlots}
        />
      ) : doctors.length === 0 ? (
        <EmptyState
          theme="patient"
          icon={Stethoscope}
          title="No matching specialists found"
          description="Try another department pill or clear your search query."
          actionLabel="Show All Doctors"
          onAction={() => {
            setSearch('');
            setDepartmentId('');
          }}
        />
      ) : (
        <div className="space-y-3.5">
          {doctors.map((doc) => {
            const openSlots = (slotsByDoctor[doc._id] || []).filter(
              (s) => s.available
            );
            const previewSlots = openSlots.slice(0, 4);

            return (
              <Card
                key={doc._id}
                theme="patient"
                padding="p-4 sm:p-5"
                className="transition hover:border-forest/40"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  {/* Left Doctor Info */}
                  <div className="flex items-center gap-4">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sage text-base font-bold text-forest-dark">
                      {getDoctorInitials(doc.user?.fullName)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-xl font-bold text-forest-dark">
                          {doc.user?.fullName}
                        </h3>
                        <Badge theme="patient" variant="default">
                          {doc.department?.name || 'General'}
                        </Badge>
                      </div>
                      <p className="text-xs font-medium text-forest">
                        {doc.specialization}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                        <span>{doc.yearsOfExperience || 0}+ yrs exp</span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-forest" />
                          {doc.roomNumber || 'OPD Clinic'}
                        </span>
                        <span className="font-mono font-semibold text-forest-dark">
                          {formatINR(doc.consultationFee ?? 0)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Right Inline Live Slots + Book CTA */}
                  <div className="flex flex-wrap items-center gap-2">
                    {!doc.isAvailableForBooking ? (
                      <Badge theme="patient" variant="neutral">
                        Bookings Paused
                      </Badge>
                    ) : previewSlots.length === 0 ? (
                      <span className="rounded-xl bg-cream-soft px-3 py-2 text-xs text-ink-muted">
                        No open slots on {selectedDate}
                      </span>
                    ) : (
                      previewSlots.map((slot) => (
                        <button
                          key={slot.startTime}
                          type="button"
                          onClick={() => openBookConfirm(doc, slot.startTime)}
                          className="rounded-xl border border-sage-border bg-cream-soft/70 px-3 py-2 font-mono text-xs font-semibold text-forest-dark transition hover:border-forest hover:bg-sage/60"
                        >
                          {slot.startTime}
                        </button>
                      ))
                    )}

                    <Button
                      variant="primary"
                      size="sm"
                      disabled={
                        !doc.isAvailableForBooking || openSlots.length === 0
                      }
                      onClick={() => openBookConfirm(doc)}
                      className="px-5"
                    >
                      Book
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Confirm Booking Modal */}
      <Modal
        isOpen={Boolean(bookingModal)}
        onClose={() => setBookingModal(null)}
        theme="patient"
        maxWidth="max-w-xl"
        title={
          bookingModal
            ? `Book with ${bookingModal.doctor.user?.fullName}`
            : 'Book Appointment'
        }
        description={`${bookingModal?.doctor?.specialization || ''} • ${selectedDate}`}
      >
        {bookingSuccess ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                Appointment Confirmed!
              </div>
              <p className="mt-1 text-xs">
                Present this secure QR check-in pass at the Reception desk when
                you arrive.
              </p>
            </div>

            <AppointmentQrPass
              appointment={bookingSuccess}
              qrToken={bookingSuccess.qrCheckInToken}
            />

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setBookingModal(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => navigate('/patient/appointments')}
              >
                View My Appointments
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirmBooking} className="space-y-4">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Select Time Slot ({selectedDate})
              </p>
              <div className="grid max-h-48 grid-cols-4 gap-2 overflow-y-auto">
                {(bookingModal?.openSlots || []).map((slot) => (
                  <button
                    key={slot.startTime}
                    type="button"
                    onClick={() =>
                      setBookingModal((prev) => ({
                        ...prev,
                        startTime: slot.startTime,
                      }))
                    }
                    className={`rounded-xl border px-2 py-2 font-mono text-xs font-semibold ${
                      bookingModal?.startTime === slot.startTime
                        ? 'border-forest bg-forest text-white'
                        : 'border-sage-border bg-white text-forest-dark hover:border-forest'
                    }`}
                  >
                    {slot.startTime}
                  </button>
                ))}
              </div>
            </div>

            <Input
              label="Reason for Visit (Optional)"
              placeholder="e.g. Routine consultation"
              value={reasonForVisit}
              onChange={(e) => setReasonForVisit(e.target.value)}
            />

            {bookingError && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{bookingError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setBookingModal(null)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                loading={bookingSubmitting}
                disabled={!bookingModal?.startTime}
              >
                Confirm Appointment
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
