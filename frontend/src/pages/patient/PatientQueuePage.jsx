import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  QrCode,
  RefreshCw,
  Ticket,
} from 'lucide-react';
import { fetchQueueSnapshot } from '../../services/queueService';
import { fetchAppointments } from '../../services/appointmentsService';
import { getSocket } from '../../services/socketService';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/ui';

function formatStageTimestamp(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildJourneyModel(activeToken, appointment) {
  const apt = activeToken?.appointment || appointment || null;
  const isEmergency =
    activeToken?.lane === 'EMERGENCY' || Boolean(activeToken?.emergencyCase);
  const isWalkIn =
    !isEmergency &&
    (activeToken?.lane === 'WALK_IN' || apt?.bookingType === 'WALK_IN');

  if (isEmergency) {
    const ec = activeToken?.emergencyCase;
    const status = activeToken?.status || 'WAITING';
    const triageArrival = ec?.arrivalTime || activeToken?.checkedInAt || activeToken?.createdAt;
    const startedAt = activeToken?.consultationStartedAt;
    const completedAt = activeToken?.completedAt;

    const steps = [
      {
        id: 'EMG_REGISTERED',
        label: 'Emergency Registered & Triaged',
        done: Boolean(ec || activeToken),
        current: false,
        timestamp: triageArrival,
        detail: ec?.caseNumber
          ? `${ec.caseNumber} (${ec.triageLevel?.replace('_', ' ')})`
          : 'Priority emergency triage recorded',
      },
      {
        id: 'EMG_TOKEN',
        label: 'Priority Emergency Token Assigned',
        done: Boolean(activeToken?.tokenNumber),
        current: false,
        timestamp: activeToken?.createdAt || activeToken?.checkedInAt,
        detail: activeToken?.tokenNumber
          ? `Priority token ${activeToken.tokenNumber}`
          : null,
      },
      {
        id: 'EMG_TRIAGE_WAIT',
        label: 'Emergency Assessment Bay',
        done: Boolean(
          activeToken?.calledAt ||
            ['CALLED', 'IN_CONSULTATION', 'COMPLETED'].includes(status)
        ),
        current: status === 'WAITING' || status === 'CALLED',
        timestamp: activeToken?.calledAt,
        detail:
          status === 'CALLED'
            ? 'Emergency bay ready — immediate evaluation'
            : status === 'WAITING'
            ? `${activeToken?.positionAhead ?? 0} priority case(s) ahead`
            : 'Priority triage queue cleared',
      },
      {
        id: 'EMG_CONSULTATION',
        label: 'Emergency Treatment Started',
        done: Boolean(startedAt || status === 'COMPLETED'),
        current: status === 'IN_CONSULTATION',
        timestamp: startedAt,
        detail: startedAt ? 'Clinician attending patient' : 'Pending clinician evaluation',
      },
      {
        id: 'EMG_COMPLETED',
        label: 'Emergency Episode Completed',
        done: Boolean(completedAt || status === 'COMPLETED'),
        current: false,
        timestamp: completedAt,
        detail: completedAt ? 'Visit stabilized / concluded' : 'Awaiting completion',
      },
    ];

    return {
      journeyType: 'EMERGENCY',
      journeyLabel: 'Emergency Triage Journey',
      steps,
    };
  }

  if (isWalkIn) {
    const tokenStatus = activeToken?.status || null;
    const aptStatus = apt?.status || null;
    const regAt = apt?.createdAt || activeToken?.checkedInAt || activeToken?.createdAt;
    const checkedInAt = apt?.checkedInAt || activeToken?.checkedInAt;
    const startedAt = apt?.consultationStartedAt || activeToken?.consultationStartedAt;
    const completedAt = apt?.completedAt || activeToken?.completedAt;
    const isInConsultation =
      tokenStatus === 'IN_CONSULTATION' || aptStatus === 'IN_CONSULTATION';
    const isCompleted =
      tokenStatus === 'COMPLETED' || aptStatus === 'COMPLETED' || Boolean(completedAt);

    const steps = [
      {
        id: 'WALKIN_REGISTERED',
        label: 'Walk-In Registered',
        done: Boolean(regAt),
        current: false,
        timestamp: regAt,
        detail: apt?.appointmentNumber
          ? `Walk-in ref ${apt.appointmentNumber}`
          : 'Registered at reception desk',
      },
      {
        id: 'CHECKED_IN',
        label: 'Checked In at Reception',
        done: Boolean(checkedInAt),
        current: Boolean(apt && !checkedInAt && !activeToken),
        timestamp: checkedInAt,
        detail: checkedInAt ? 'Reception check-in recorded' : 'Awaiting reception check-in',
      },
      {
        id: 'TOKEN_GENERATED',
        label: 'Queue Token Generated',
        done: Boolean(activeToken?.tokenNumber),
        current: false,
        timestamp: activeToken?.createdAt || activeToken?.checkedInAt,
        detail: activeToken?.tokenNumber
          ? `Token ${activeToken.tokenNumber} issued`
          : 'Token issued upon check-in',
      },
      {
        id: 'WAITING',
        label: 'Waiting in OPD Queue',
        done: Boolean(
          activeToken?.calledAt ||
            ['CALLED', 'IN_CONSULTATION', 'COMPLETED'].includes(tokenStatus) ||
            isCompleted
        ),
        current: tokenStatus === 'WAITING' || tokenStatus === 'CALLED',
        timestamp: activeToken?.calledAt,
        detail:
          tokenStatus === 'CALLED'
            ? 'You are being called — proceed to clinic room'
            : tokenStatus === 'WAITING'
            ? `${activeToken?.positionAhead ?? 0} patient(s) ahead • Est. ~${activeToken?.estimatedWaitMinutes ?? 0} min`
            : activeToken
            ? 'Called into consultation room'
            : 'Starts after token assignment',
      },
      {
        id: 'CONSULTATION_STARTED',
        label: 'Consultation Started',
        done: Boolean(startedAt || isCompleted),
        current: isInConsultation && !isCompleted,
        timestamp: startedAt,
        detail: startedAt ? 'With attending doctor' : 'Waiting for doctor',
      },
      {
        id: 'CONSULTATION_COMPLETED',
        label: 'Consultation Completed',
        done: isCompleted,
        current: false,
        timestamp: completedAt,
        detail: isCompleted ? 'Summary & prescriptions finalized' : 'Pending completion',
      },
    ];

    return {
      journeyType: 'WALK_IN',
      journeyLabel: 'Walk-In Visit Journey',
      steps,
    };
  }

  // Standard 8-stage Booked Outpatient Appointment Journey
  const tokenStatus = activeToken?.status || null;
  const aptStatus = apt?.status || null;
  const bookedDone = Boolean(apt?.createdAt || apt?._id);
  const qrGeneratedDone = Boolean(apt?.qrGeneratedAt);
  const qrVerifiedDone = Boolean(apt?.qrVerifiedAt);
  const checkedInAt = apt?.checkedInAt || activeToken?.checkedInAt || null;
  const checkedInDone = Boolean(checkedInAt);
  const tokenDone = Boolean(activeToken?.tokenNumber);
  const isWaitingActive = tokenStatus === 'WAITING' || tokenStatus === 'CALLED';
  const waitingDone = Boolean(
    activeToken?.calledAt ||
      ['CALLED', 'IN_CONSULTATION', 'COMPLETED'].includes(tokenStatus) ||
      aptStatus === 'IN_CONSULTATION' ||
      aptStatus === 'COMPLETED'
  );
  const startedAt = apt?.consultationStartedAt || activeToken?.consultationStartedAt || null;
  const startedDone = Boolean(
    startedAt || tokenStatus === 'COMPLETED' || aptStatus === 'COMPLETED'
  );
  const isInConsultation =
    (tokenStatus === 'IN_CONSULTATION' || aptStatus === 'IN_CONSULTATION') &&
    aptStatus !== 'COMPLETED' &&
    tokenStatus !== 'COMPLETED';
  const completedAt = apt?.completedAt || activeToken?.completedAt || null;
  const completedDone = Boolean(
    completedAt || tokenStatus === 'COMPLETED' || aptStatus === 'COMPLETED'
  );

  const steps = [
    {
      id: 'BOOKED',
      label: 'Appointment Booked',
      done: bookedDone,
      current: false,
      timestamp: apt?.createdAt,
      detail: apt?.appointmentNumber
        ? `Ref ${apt.appointmentNumber} • ${apt.scheduledDate} ${apt.startTime}`
        : null,
    },
    {
      id: 'QR_GENERATED',
      label: 'QR Code Generated',
      done: qrGeneratedDone,
      current: bookedDone && !qrGeneratedDone && !checkedInDone,
      timestamp: apt?.qrGeneratedAt,
      detail: qrGeneratedDone
        ? 'Check-in QR pass active'
        : 'Open Appointment Pass to generate QR',
    },
    {
      id: 'VERIFIED',
      label: 'Appointment Verified',
      done: qrVerifiedDone,
      current: qrGeneratedDone && !qrVerifiedDone && !checkedInDone,
      timestamp: apt?.qrVerifiedAt,
      detail: qrVerifiedDone
        ? 'QR pass verified by reception'
        : checkedInDone
        ? 'Verified directly at reception desk'
        : 'Present QR pass at reception on arrival',
    },
    {
      id: 'CHECKED_IN',
      label: 'Checked In',
      done: checkedInDone,
      current: qrVerifiedDone && !checkedInDone,
      timestamp: checkedInAt,
      detail: checkedInDone ? 'Arrival confirmed' : 'Awaiting hospital arrival check-in',
    },
    {
      id: 'TOKEN_GENERATED',
      label: 'Queue Token Generated',
      done: tokenDone,
      current: checkedInDone && !tokenDone && !completedDone,
      timestamp: activeToken?.createdAt || activeToken?.checkedInAt,
      detail: tokenDone
        ? `Token ${activeToken.tokenNumber} assigned`
        : 'Generated automatically on check-in',
    },
    {
      id: 'WAITING',
      label: 'Waiting',
      done: waitingDone,
      current: isWaitingActive,
      timestamp: activeToken?.calledAt || null,
      detail:
        tokenStatus === 'CALLED'
          ? 'Called — please proceed to consultation room'
          : tokenStatus === 'WAITING'
          ? `${activeToken?.positionAhead ?? 0} patient(s) ahead • Est. ~${activeToken?.estimatedWaitMinutes ?? 0} min`
          : waitingDone
          ? 'Queue turn reached'
          : 'Live position updates once checked in',
    },
    {
      id: 'CONSULTATION_STARTED',
      label: 'Consultation Started',
      done: startedDone,
      current: isInConsultation,
      timestamp: startedAt,
      detail: startedDone
        ? 'Doctor consultation in progress or started'
        : 'Starts when doctor calls your token',
    },
    {
      id: 'CONSULTATION_COMPLETED',
      label: 'Consultation Completed',
      done: completedDone,
      current: false,
      timestamp: completedAt,
      detail: completedDone
        ? 'Visit completed — records & billing updated'
        : 'Final stage after clinical review',
    },
  ];

  return {
    journeyType: 'BOOKED',
    journeyLabel: 'Appointment Journey Timeline',
    steps,
  };
}

export function PatientQueuePage() {
  const navigate = useNavigate();
  const [tokens, setTokens] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [selectedAptId, setSelectedAptId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [qRes, aptRes] = await Promise.all([
        fetchQueueSnapshot(),
        fetchAppointments({ limit: 10 }),
      ]);
      const fetchedTokens = qRes.data?.tokens || [];
      const fetchedApts = (aptRes.data || []).filter(
        (a) => a.status !== 'CANCELLED' && a.status !== 'NO_SHOW'
      );
      setTokens(fetchedTokens);
      setAppointments(fetchedApts);
      setSelectedAptId((prev) => {
        if (prev && fetchedApts.some((a) => a._id === prev)) return prev;
        if (fetchedTokens[0]?.appointment?._id) {
          return fetchedTokens[0].appointment._id;
        }
        return fetchedApts[0]?._id || '';
      });
    } catch (err) {
      setError(err.message || 'Unable to load live queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
    const socket = getSocket();
    const refresh = () => loadQueue();
    socket.on('queue:updated', refresh);
    socket.on('appointment:updated', refresh);
    return () => {
      socket.off('queue:updated', refresh);
      socket.off('appointment:updated', refresh);
    };
  }, [loadQueue]);

  const selectedAppointment = useMemo(
    () => appointments.find((a) => a._id === selectedAptId) || appointments[0] || null,
    [appointments, selectedAptId]
  );

  const activeToken = useMemo(() => {
    if (!tokens.length) return null;
    if (selectedAppointment) {
      const matched = tokens.find(
        (t) => t.appointment?._id === selectedAppointment._id
      );
      if (matched) return matched;
    }
    return tokens[0];
  }, [tokens, selectedAppointment]);

  const journey = useMemo(
    () => buildJourneyModel(activeToken, selectedAppointment),
    [activeToken, selectedAppointment]
  );

  const completedCount = journey.steps.filter((s) => s.done).length;
  const nextStep =
    journey.steps.find((s) => s.current) ||
    journey.steps.find((s) => !s.done) ||
    null;

  const ringPercent =
    journey.steps.length > 0
      ? Math.max(
          10,
          Math.round((completedCount / journey.steps.length) * 100)
        )
      : 10;

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (ringPercent / 100) * circumference;

  const activeContextApt = activeToken?.appointment || selectedAppointment;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-forest-dark sm:text-4xl">
            Your Visit Flow
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Real-time appointment journey and queue tracking at every step.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {appointments.length > 1 && (
            <select
              value={selectedAptId}
              onChange={(e) => setSelectedAptId(e.target.value)}
              aria-label="Select appointment visit"
              className="rounded-xl border border-sage-border bg-white px-3 py-2 text-xs font-medium text-forest-dark outline-none focus:border-forest"
            >
              {appointments.map((apt) => (
                <option key={apt._id} value={apt._id}>
                  {apt.appointmentNumber} • {apt.scheduledDate} {apt.startTime} (
                  {apt.status.replace('_', ' ')})
                </option>
              ))}
            </select>
          )}
          <Button variant="outline" size="sm" onClick={loadQueue}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <LoadingState theme="patient" label="Loading live visit flow..." />
      ) : error ? (
        <ErrorState theme="patient" message={error} onRetry={loadQueue} />
      ) : !activeToken && !selectedAppointment ? (
        <EmptyState
          theme="patient"
          icon={Ticket}
          title="No active visit in queue today"
          description="Book an appointment or check in at Reception to track your live queue token here."
          actionLabel="View My Appointments"
          onAction={() => navigate('/patient/appointments')}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Vertical Patient Journey Timeline */}
          <Card theme="patient" className="lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-bold text-forest-dark">
                  {journey.journeyLabel}
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {activeToken
                    ? `${activeToken.doctor?.user?.fullName || 'Attending Clinician'} • ${activeToken.department?.name}`
                    : `${activeContextApt?.doctor?.user?.fullName || 'Doctor'} • ${activeContextApt?.department?.name || ''} • ${activeContextApt?.scheduledDate} @ ${activeContextApt?.startTime}`}
                </p>
              </div>
              <Badge
                theme="patient"
                variant={
                  journey.journeyType === 'EMERGENCY'
                    ? 'danger'
                    : journey.journeyType === 'WALK_IN'
                    ? 'warning'
                    : 'info'
                }
              >
                {journey.journeyType === 'EMERGENCY'
                  ? 'Emergency Triage'
                  : journey.journeyType === 'WALK_IN'
                  ? 'Walk-In'
                  : 'Scheduled OPD'}
              </Badge>
            </div>

            {nextStep && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sage-border bg-cream-soft/80 px-4 py-3 text-xs">
                <span className="flex items-center gap-2 font-medium text-forest-dark">
                  {journey.journeyType === 'EMERGENCY' ? (
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                  ) : (
                    <ArrowRight className="h-4 w-4 text-forest" />
                  )}
                  Next step: <strong>{nextStep.label}</strong>
                </span>
                <span className="text-ink-muted">
                  {completedCount} of {journey.steps.length} completed
                </span>
              </div>
            )}

            <ol className="mt-6 space-y-5">
              {journey.steps.map((step, idx) => {
                const isDone = step.done;
                const isCurrent = step.current && !isDone;
                const ts = formatStageTimestamp(step.timestamp);

                return (
                  <li key={step.id} className="relative flex items-start gap-4">
                    {idx < journey.steps.length - 1 && (
                      <span
                        className={`absolute left-3.5 top-8 h-full w-0.5 ${
                          isDone ? 'bg-forest' : 'bg-sage-border'
                        }`}
                        aria-hidden="true"
                      />
                    )}
                    <div
                      className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                        isDone
                          ? 'border-forest bg-forest text-white'
                          : isCurrent
                          ? 'border-amber-500 bg-amber-50 text-amber-700'
                          : 'border-sage-border bg-white text-ink-subtle'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <span className="h-2 w-2 rounded-full bg-current" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p
                          className={`text-sm font-semibold ${
                            isDone || isCurrent
                              ? 'text-forest-dark'
                              : 'text-ink-muted'
                          }`}
                        >
                          {idx + 1}. {step.label}
                        </p>
                        {ts ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sage/60 px-2 py-0.5 text-[11px] font-medium text-forest-dark">
                            <Clock className="h-3 w-3" />
                            {ts}
                          </span>
                        ) : isCurrent ? (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                            In Progress
                          </span>
                        ) : isDone ? (
                          <span className="rounded-full bg-sage/60 px-2 py-0.5 text-[11px] font-medium text-forest-dark">
                            Recorded
                          </span>
                        ) : (
                          <span className="text-[11px] text-ink-subtle">Pending</span>
                        )}
                      </div>
                      {step.detail && (
                        <p className="mt-0.5 text-xs text-ink-muted">{step.detail}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>

          {/* Right Live Queue Circular Gauge */}
          <Card
            theme="patient"
            className="flex flex-col items-center justify-center bg-cream-soft/80 text-center lg:col-span-5"
          >
            <div className="flex w-full items-center justify-between">
              <h2 className="font-display text-xl font-bold text-forest-dark">
                Live Queue
              </h2>
              <Badge
                theme="patient"
                variant={
                  activeToken?.status === 'CALLED'
                    ? 'info'
                    : activeToken?.status === 'WAITING'
                    ? 'warning'
                    : activeToken?.status === 'COMPLETED'
                    ? 'success'
                    : 'default'
                }
              >
                {activeToken
                  ? activeToken.status.replace('_', ' ')
                  : activeContextApt?.status?.replace('_', ' ') || 'Awaiting Check-In'}
              </Badge>
            </div>

            <div className="relative my-6 flex items-center justify-center">
              <svg className="h-44 w-44 -rotate-90" viewBox="0 0 160 160">
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  stroke="#DDE6DD"
                  strokeWidth="12"
                  fill="none"
                />
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  stroke="#174B3C"
                  strokeWidth="12"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="font-mono text-2xl font-bold text-forest-dark">
                  {activeToken?.tokenNumber || activeContextApt?.appointmentNumber}
                </span>
                <span className="mt-1 text-[11px] font-medium text-ink-muted">
                  {activeToken ? 'Your Token' : 'Booked Ref'}
                </span>
              </div>
            </div>

            <div className="grid w-full max-w-xs grid-cols-2 gap-3">
              <div className="rounded-2xl border border-sage-border bg-white p-3.5">
                <p className="font-mono text-2xl font-bold text-forest-dark">
                  {activeToken ? activeToken.positionAhead ?? 0 : '—'}
                </p>
                <p className="text-[11px] font-medium text-ink-muted">
                  Patients Ahead
                </p>
              </div>
              <div className="rounded-2xl border border-sage-border bg-white p-3.5">
                <p className="font-mono text-2xl font-bold text-forest-dark">
                  {activeToken
                    ? `${activeToken.estimatedWaitMinutes ?? 0}m`
                    : '—'}
                </p>
                <p className="text-[11px] font-medium text-ink-muted">
                  Est. Wait
                </p>
              </div>
            </div>

            <p className="mt-4 max-w-xs text-xs leading-relaxed text-ink-muted">
              {activeToken?.status === 'CALLED'
                ? 'Please proceed to your doctor’s consultation room now.'
                : activeToken?.status === 'IN_CONSULTATION'
                ? 'Your consultation is currently underway.'
                : activeToken?.status === 'COMPLETED'
                ? 'Your visit is complete. Check Prescriptions, Documents, and Billing for summaries.'
                : activeToken
                ? 'You’ll be notified when it’s your turn. Please be seated comfortably.'
                : 'Open your QR Appointment Pass at Reception when you arrive to check in and receive your live queue token.'}
            </p>

            {!activeToken && activeContextApt?.bookingType !== 'WALK_IN' && (
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => navigate('/patient/appointments')}
              >
                <QrCode className="h-3.5 w-3.5" />
                View Appointment QR Pass
              </Button>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
