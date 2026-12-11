import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  Clock,
  CreditCard,
  FlaskConical,
  MapPin,
  Pill,
  QrCode,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchAppointments,
  getCachedQrToken,
  issueAppointmentQrPass,
} from '../../services/appointmentsService';
import {
  fetchBillingRecords,
  fetchLabReports,
  fetchPrescriptions,
} from '../../services/clinicalService';
import { AppointmentQrPass } from '../../components/appointments/AppointmentQrPass';
import { formatINR } from '../../utils/currency';
import { Badge, Button, Card, Modal } from '../../components/ui';

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  return 'Good Evening';
}

function formatDayMonth(dateStr) {
  if (!dateStr) return { day: '--', month: '---' };
  const d = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return { day: '--', month: '---' };
  return {
    day: String(d.getDate()).padStart(2, '0'),
    month: d.toLocaleString('en-US', { month: 'short' }).toUpperCase(),
  };
}

export function PatientDashboardPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [upcomingCount, setUpcomingCount] = useState(0);
  const [nextAppointment, setNextAppointment] = useState(null);
  const [labsCount, setLabsCount] = useState(0);
  const [rxCount, setRxCount] = useState(0);
  const [pendingBalance, setPendingBalance] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);
  const [qrToken, setQrToken] = useState('');
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState('');

  const handleOpenUpcomingQr = async () => {
    if (!nextAppointment) return;
    setQrOpen(true);
    setQrError('');
    const cached = getCachedQrToken(nextAppointment._id);
    if (cached) {
      setQrToken(cached);
      return;
    }
    setQrToken('');
    setQrLoading(true);
    try {
      const res = await issueAppointmentQrPass(nextAppointment._id);
      setQrToken(res.data?.qrCheckInToken || '');
    } catch (err) {
      setQrError(err.message || 'Unable to load QR pass.');
    } finally {
      setQrLoading(false);
    }
  };

  useEffect(() => {
    Promise.all([
      fetchAppointments({ timeframe: 'upcoming', limit: 5 }).catch(() => ({
        data: [],
        meta: { total: 0 },
      })),
      fetchLabReports().catch(() => ({ data: [] })),
      fetchPrescriptions().catch(() => ({ data: [] })),
      fetchBillingRecords().catch(() => ({ data: { summary: { totalPending: 0 } } })),
    ]).then(([aptRes, labRes, rxRes, billRes]) => {
      setUpcomingCount(aptRes.meta?.total ?? (aptRes.data || []).length);
      setNextAppointment((aptRes.data || [])[0] || null);
      setLabsCount((labRes.data || []).length);
      setRxCount(
        (rxRes.data || []).filter((r) => r.status === 'ACTIVE').length
      );
      setPendingBalance(billRes.data?.summary?.totalPending ?? 0);
      setLoaded(true);
    });
  }, []);

  const firstName = (user?.fullName || 'Patient').split(' ')[0];
  const dateTile = formatDayMonth(nextAppointment?.scheduledDate);

  const quickCards = [
    {
      label: 'My Appointments',
      sub: loaded ? `${upcomingCount} upcoming` : '...',
      icon: CalendarDays,
      bg: 'bg-emerald-50 text-forest',
      to: '/patient/appointments',
    },
    {
      label: 'Lab Reports',
      sub: loaded ? `${labsCount} total` : '...',
      icon: FlaskConical,
      bg: 'bg-sky-50 text-sky-700',
      to: '/patient/labs',
    },
    {
      label: 'Prescriptions',
      sub: loaded ? `${rxCount} active` : '...',
      icon: Pill,
      bg: 'bg-amber-50 text-amber-700',
      to: '/patient/prescriptions',
    },
    {
      label: 'Payments',
      sub: loaded ? `${formatINR(pendingBalance)} pending` : '...',
      icon: CreditCard,
      bg: 'bg-rose-50 text-rose-700',
      to: '/patient/billing',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-forest-dark sm:text-4xl">
            {getGreeting()}, {firstName}!
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Your health journey, our commitment.
            {profile?.mrn ? ` • MRN ${profile.mrn}` : ''}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate('/patient/queue')}
        >
          <Clock className="h-3.5 w-3.5" />
          Live Queue Tracker
        </Button>
      </div>

      {/* Editorial Hero Banner + Companion Quote Card matching reference */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="relative overflow-hidden rounded-3xl border border-sage-border/80 bg-white shadow-card lg:col-span-9">
          <div className="grid items-center sm:grid-cols-12">
            <div className="relative z-10 space-y-4 p-6 sm:col-span-7 sm:p-8">
              <h2 className="font-display text-3xl font-bold leading-tight text-forest-dark sm:text-4xl">
                Small Steps
                <br />
                Brighter Tomorrows
              </h2>
              <p className="max-w-md text-xs leading-relaxed text-ink-muted sm:text-sm">
                Book appointments, track your health, and take control — all in
                one calm, unified portal.
              </p>
              <Button
                variant="primary"
                size="md"
                onClick={() => navigate('/patient/doctors')}
              >
                Book Appointment
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="relative h-48 sm:col-span-5 sm:h-full min-h-[210px]">
              <img
                src="/images/wellness-sunrise.jpg"
                alt="Sunrise wellness journey"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-white via-white/25 to-transparent sm:block hidden" />
            </div>
          </div>
        </div>

        <Card
          theme="patient"
          className="flex flex-col items-center justify-center bg-cream-soft text-center lg:col-span-3"
        >
          <p className="font-display text-2xl font-medium italic leading-snug text-forest-dark">
            &ldquo;Good Health Brings Brighter Days&rdquo;
          </p>
          <span className="mt-3 text-[11px] font-medium uppercase tracking-widest text-ink-subtle">
            MediSphere Care
          </span>
        </Card>
      </div>

      {/* 4 Live Summary Pill Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {quickCards.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.to)}
              className="flex items-center gap-3.5 rounded-2xl border border-sage-border/80 bg-white p-4 text-left shadow-card transition hover:-translate-y-0.5 hover:border-forest/40"
            >
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.bg}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-forest-dark">
                  {item.label}
                </p>
                <p className="text-xs text-ink-muted">{item.sub}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Upcoming Appointment + Today's Inspiration */}
      <div className="grid gap-5 lg:grid-cols-12">
        <Card theme="patient" className="lg:col-span-8">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-bold text-forest-dark">
              Upcoming Appointment
            </h3>
            <button
              type="button"
              onClick={() => navigate('/patient/appointments')}
              className="text-xs font-semibold text-forest hover:underline"
            >
              View All
            </button>
          </div>

          {nextAppointment ? (
            <div className="mt-4 flex flex-col justify-between gap-4 rounded-2xl border border-sage bg-cream-soft/70 p-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-forest text-white">
                  <span className="font-mono text-xl font-bold leading-none">
                    {dateTile.day}
                  </span>
                  <span className="mt-1 text-[10px] font-semibold tracking-wider opacity-85">
                    {dateTile.month}
                  </span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-forest-dark">
                      {nextAppointment.doctor?.user?.fullName}
                    </p>
                    <Badge theme="patient" variant="info">
                      {nextAppointment.department?.name}
                    </Badge>
                  </div>
                  <p className="mt-1 flex items-center gap-3 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-forest" />
                      {nextAppointment.startTime}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-forest" />
                      {nextAppointment.doctor?.roomNumber
                        ? `Room ${nextAppointment.doctor.roomNumber}`
                        : nextAppointment.department?.floor || 'Main OPD'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {['PENDING', 'CONFIRMED'].includes(nextAppointment.status) && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={handleOpenUpcomingQr}
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    QR Pass
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => navigate('/patient/appointments')}
                >
                  Manage / Reschedule
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-2xl border border-dashed border-sage-border bg-cream-soft/60 p-5 sm:flex-row sm:items-center">
              <div>
                <p className="text-sm font-medium text-forest-dark">
                  No upcoming appointments scheduled
                </p>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Browse specialists by department to book your next visit.
                </p>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate('/patient/doctors')}
              >
                Find a Doctor
              </Button>
            </div>
          )}
        </Card>

        <Card
          theme="patient"
          className="flex flex-col justify-center bg-gradient-to-br from-cream-soft to-sage/40 lg:col-span-4"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-forest">
            Today&apos;s Inspiration
          </p>
          <p className="mt-3 font-display text-2xl font-medium italic leading-snug text-forest-dark">
            &ldquo;A healthier you builds a happier tomorrow.&rdquo;
          </p>
          <p className="mt-3 text-xs text-ink-muted">
            Blood Group: <strong>{profile?.bloodGroup || 'UNKNOWN'}</strong>
          </p>
        </Card>
      </div>

      <Modal
        isOpen={qrOpen}
        onClose={() => setQrOpen(false)}
        theme="patient"
        maxWidth="max-w-xl"
        title={`Check-In QR Pass — ${nextAppointment?.appointmentNumber || ''}`}
        description="Show this QR code at the Reception desk for fast check-in."
      >
        <div className="space-y-4">
          <AppointmentQrPass
            appointment={nextAppointment}
            qrToken={qrToken}
            loading={qrLoading}
            error={qrError}
            onRetry={handleOpenUpcomingQr}
          />
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setQrOpen(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
