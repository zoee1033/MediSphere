import React, { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  AlertCircle,
  Camera,
  CameraOff,
  CheckCircle2,
  QrCode,
  Search,
  Upload,
  UserCheck,
} from 'lucide-react';
import { confirmQrCheckIn, validateQrCheckIn } from '../../services/queueService';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select } from '../ui';

export function QrCheckInScanner({ onCheckedIn }) {
  const scannerRegionId = useId().replace(/:/g, '_');
  const html5QrRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [validating, setValidating] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [verifiedData, setVerifiedData] = useState(null);
  const [scannedToken, setScannedToken] = useState('');
  const [priority, setPriority] = useState('NORMAL');
  const [confirming, setConfirming] = useState(false);
  const [issuedResult, setIssuedResult] = useState(null);

  const stopCamera = async () => {
    if (html5QrRef.current) {
      try {
        if (html5QrRef.current.isScanning) {
          await html5QrRef.current.stop();
        }
        await html5QrRef.current.clear();
      } catch {
        // Ignore cleanup errors
      }
      html5QrRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => () => { stopCamera(); }, []);

  const verifyRawToken = async (rawToken) => {
    const trimmed = String(rawToken || '').trim();
    if (!trimmed) return;
    setValidating(true);
    setValidationError('');
    setVerifiedData(null);
    setIssuedResult(null);
    try {
      const res = await validateQrCheckIn(trimmed);
      setVerifiedData(res.data);
      setScannedToken(trimmed);
    } catch (err) {
      setValidationError(err.message || 'Unable to verify QR pass.');
    } finally {
      setValidating(false);
    }
  };

  const startCamera = async () => {
    setCameraError('');
    setValidationError('');
    try {
      const scanner = new Html5Qrcode(scannerRegionId);
      html5QrRef.current = scanner;
      setCameraActive(true);
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          await stopCamera();
          setManualToken(decodedText);
          verifyRawToken(decodedText);
        },
        () => {}
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err?.message ||
          'Camera unavailable or permission denied. Use manual token entry or image upload below.'
      );
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');
    setValidationError('');
    try {
      const tempScanner = new Html5Qrcode(scannerRegionId);
      const decoded = await tempScanner.scanFile(file, false);
      await tempScanner.clear();
      setManualToken(decoded);
      verifyRawToken(decoded);
    } catch {
      setValidationError('Could not decode a valid QR code from that image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleConfirmCheckIn = async () => {
    if (!scannedToken) return;
    setConfirming(true);
    setValidationError('');
    try {
      const res = await confirmQrCheckIn({ qrToken: scannedToken, priority });
      setIssuedResult(res.data);
      setVerifiedData(null);
      setManualToken('');
      setScannedToken('');
      if (onCheckedIn) onCheckedIn(res.data);
    } catch (err) {
      setValidationError(err.message || 'QR check-in confirmation failed.');
    } finally {
      setConfirming(false);
    }
  };

  return (
    <Card theme="patient">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge theme="patient" variant="default">
            <QrCode className="h-3.5 w-3.5" />
            QR Arrival Verification
          </Badge>
          <CardTitle theme="patient" className="mt-2 text-xl">
            Scan Appointment QR Pass
          </CardTitle>
          <CardDescription theme="patient">
            Scan the patient&apos;s QR code via webcam, upload a QR pass image,
            or paste the opaque check-in code below.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          {!cameraActive ? (
            <Button size="sm" variant="primary" onClick={startCamera}>
              <Camera className="h-4 w-4" />
              Open Camera Scanner
            </Button>
          ) : (
            <Button size="sm" variant="danger" onClick={stopCamera}>
              <CameraOff className="h-4 w-4" />
              Stop Camera
            </Button>
          )}
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sage-border bg-white px-3 py-1.5 text-xs font-medium text-forest-dark hover:bg-sage/40">
            <Upload className="h-3.5 w-3.5" />
            Scan QR Image
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div
          id={scannerRegionId}
          className={
            cameraActive
              ? 'mx-auto max-w-sm overflow-hidden rounded-2xl border border-forest/40 bg-black'
              : 'hidden'
          }
        />

        {cameraError && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{cameraError}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            verifyRawToken(manualToken);
          }}
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <Input
              label="QR Check-In Token (Fallback Input)"
              placeholder="MSQR1:..."
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
            />
          </div>
          <Button
            type="submit"
            variant="secondary"
            loading={validating}
            disabled={!manualToken.trim()}
          >
            <Search className="h-4 w-4" />
            Validate QR Pass
          </Button>
        </form>

        {validationError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{validationError}</span>
          </div>
        )}

        {verifiedData && (
          <div className="rounded-2xl border border-emerald-300 bg-cream-soft p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-forest-dark">
                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                Verified Appointment {verifiedData.appointmentNumber}
              </div>
              <Badge theme="patient" variant="success">
                Ready for Check-In
              </Badge>
            </div>

            <div className="grid gap-2 text-xs sm:grid-cols-2">
              <p>
                <strong>Patient:</strong>{' '}
                {verifiedData.patient?.user?.fullName || 'Patient'} (
                <span className="font-mono">{verifiedData.patient?.mrn}</span>)
              </p>
              <p>
                <strong>Doctor:</strong>{' '}
                {verifiedData.doctor?.user?.fullName} (
                {verifiedData.department?.name})
              </p>
              <p>
                <strong>Slot:</strong>{' '}
                <span className="font-mono">
                  {verifiedData.scheduledDate} • {verifiedData.startTime}–
                  {verifiedData.endTime}
                </span>
              </p>
              <p>
                <strong>Reason:</strong>{' '}
                {verifiedData.reasonForVisit || 'Outpatient consultation'}
              </p>
            </div>

            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-end sm:justify-between">
              <div className="w-full sm:w-52">
                <Select
                  label="Queue Priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  options={[
                    { value: 'NORMAL', label: 'NORMAL' },
                    { value: 'URGENT', label: 'URGENT' },
                  ]}
                />
              </div>
              <Button
                variant="primary"
                loading={confirming}
                onClick={handleConfirmCheckIn}
              >
                <UserCheck className="h-4 w-4" />
                Confirm Check-In &amp; Issue Token
              </Button>
            </div>
          </div>
        )}

        {issuedResult && (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              QR Check-In Confirmed — Token{' '}
              <span className="font-mono text-base font-bold">
                {issuedResult.tokenNumber}
              </span>
            </div>
            <p className="mt-1.5">
              Department: <strong>{issuedResult.department?.name}</strong> •
              Doctor: <strong>{issuedResult.doctor?.user?.fullName}</strong> •
              Queue Position Ahead:{' '}
              <strong>{issuedResult.positionAhead ?? 0}</strong> • Checked In:{' '}
              <span className="font-mono">
                {issuedResult.checkedInAt
                  ? new Date(issuedResult.checkedInAt).toLocaleTimeString()
                  : 'Now'}
              </span>
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
