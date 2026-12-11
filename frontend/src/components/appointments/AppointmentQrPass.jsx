import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CalendarDays, Clock, Download, MapPin, QrCode, ShieldCheck } from 'lucide-react';
import { AppointmentStatusBadge } from './AppointmentStatusBadge';
import { Button } from '../ui';

export function AppointmentQrPass({
  appointment,
  qrToken,
  loading = false,
  error = '',
  onRetry,
}) {
  const [dataUrl, setDataUrl] = useState('');
  const [renderErr, setRenderErr] = useState('');

  useEffect(() => {
    let active = true;
    if (!qrToken) {
      setDataUrl('');
      return undefined;
    }
    QRCode.toDataURL(qrToken, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#103C36', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) {
          setDataUrl(url);
          setRenderErr('');
        }
      })
      .catch(() => {
        if (active) setRenderErr('Unable to render QR image.');
      });
    return () => {
      active = false;
    };
  }, [qrToken]);

  const handleDownload = () => {
    if (!dataUrl || !appointment) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `MediSphere-${appointment.appointmentNumber || 'CheckIn'}-QR.png`;
    a.click();
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-sage-border bg-cream-soft/70 p-8 text-center">
        <QrCode className="h-8 w-8 animate-pulse text-forest" />
        <p className="mt-2 text-xs font-medium text-ink-muted">
          Generating secure single-use check-in QR pass...
        </p>
      </div>
    );
  }

  if (error || renderErr) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
        <p className="font-semibold">QR Pass Unavailable</p>
        <p className="mt-1">{error || renderErr}</p>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry} className="mt-3">
            Retry
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-sage-border bg-cream-soft/70 p-4 sm:p-5">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="flex shrink-0 flex-col items-center rounded-2xl border border-sage-border bg-white p-3 shadow-sm">
          {dataUrl ? (
            <img
              src={dataUrl}
              alt={`Appointment check-in QR code for ${appointment?.appointmentNumber || ''}`}
              className="h-44 w-44 rounded-lg"
            />
          ) : (
            <div className="flex h-44 w-44 items-center justify-center text-xs text-ink-subtle">
              QR pending
            </div>
          )}
          <span className="mt-2 font-mono text-[11px] font-semibold text-forest-dark">
            {appointment?.appointmentNumber}
          </span>
        </div>

        <div className="flex-1 space-y-2.5 text-left text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-display text-base font-bold text-forest-dark">
              {appointment?.doctor?.user?.fullName || 'Specialist'}
            </span>
            {appointment?.status && (
              <AppointmentStatusBadge status={appointment.status} />
            )}
          </div>

          <p className="text-ink-muted">
            {appointment?.department?.name || 'Outpatient Department'}
            {appointment?.doctor?.specialization
              ? ` • ${appointment.doctor.specialization}`
              : ''}
          </p>

          <div className="grid grid-cols-2 gap-2 rounded-xl border border-sage bg-white p-2.5">
            <div className="flex items-center gap-1.5 text-forest-dark">
              <CalendarDays className="h-3.5 w-3.5 text-forest" />
              <span className="font-mono font-semibold">
                {appointment?.scheduledDate}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-forest-dark">
              <Clock className="h-3.5 w-3.5 text-forest" />
              <span className="font-mono font-semibold">
                {appointment?.startTime}
                {appointment?.endTime ? `–${appointment.endTime}` : ''}
              </span>
            </div>
            {appointment?.doctor?.roomNumber && (
              <div className="col-span-2 flex items-center gap-1.5 text-ink-muted">
                <MapPin className="h-3.5 w-3.5 text-forest" />
                <span>Room {appointment.doctor.roomNumber}</span>
              </div>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-sage/50 p-2.5 text-[11px] text-forest-dark">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
            <span>
              Opaque single-use check-in token. Contains no personal details and
              expires after your appointment date.
            </span>
          </div>

          {dataUrl && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button size="sm" variant="outline" onClick={handleDownload}>
                <Download className="h-3.5 w-3.5" />
                Download QR Pass
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
