import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Siren, Ticket, UserPlus } from 'lucide-react';
import {
  fetchDepartmentsList,
  fetchDoctors,
  searchPatients,
} from '../../services/appointmentsService';
import {
  registerEmergencyCase,
  registerWalkIn,
} from '../../services/queueService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '../../components/ui';

export function ReceptionistWalkInPage() {
  const navigate = useNavigate();

  const [mode, setMode] = useState('new'); // 'new' | 'existing' | 'emergency'
  const [patients, setPatients] = useState([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [patientId, setPatientId] = useState('');

  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [gender, setGender] = useState('prefer_not_to_say');
  const [bloodGroup, setBloodGroup] = useState('UNKNOWN');

  const [departments, setDepartments] = useState([]);
  const [departmentId, setDepartmentId] = useState('');
  const [triageLevel, setTriageLevel] = useState('P2_EMERGENCY');
  const [bloodPressure, setBloodPressure] = useState('');
  const [spo2Percent, setSpo2Percent] = useState('');
  const [emergencyCreated, setEmergencyCreated] = useState(null);

  const [doctors, setDoctors] = useState([]);
  const [doctorId, setDoctorId] = useState('');
  const [priority, setPriority] = useState('NORMAL');
  const [reasonForVisit, setReasonForVisit] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [issuedToken, setIssuedToken] = useState(null);

  useEffect(() => {
    fetchDoctors({ availableOnly: 'true', limit: 50 })
      .then((res) => setDoctors(res.data || []))
      .catch(() => {});
    fetchDepartmentsList()
      .then((res) => {
        const list = res.data || [];
        setDepartments(list);
        const emer = list.find((d) => d.code === 'EMER');
        if (emer) setDepartmentId(emer._id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (mode === 'existing') {
      searchPatients(patientSearch)
        .then((res) => setPatients(res.data || []))
        .catch(() => {});
    }
  }, [mode, patientSearch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIssuedToken(null);
    setEmergencyCreated(null);

    if (mode === 'emergency') {
      if (!patientId && walkInName.trim().length < 2) {
        setError('Enter emergency patient name or select a registered patient.');
        return;
      }
      if (reasonForVisit.trim().length < 2) {
        setError('Chief complaint is required for emergency triage.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await registerEmergencyCase({
          ...(patientId
            ? { patientId }
            : {
                walkInName: walkInName.trim(),
                walkInPhone: walkInPhone.trim(),
                gender,
                bloodGroup,
              }),
          departmentId: departmentId || undefined,
          assignedDoctorId: doctorId || undefined,
          triageLevel,
          chiefComplaint: reasonForVisit.trim(),
          vitals: {
            bloodPressure,
            spo2Percent: spo2Percent ? Number(spo2Percent) : null,
          },
        });
        setEmergencyCreated(res.data);
        setWalkInName('');
        setWalkInPhone('');
        setReasonForVisit('');
        setBloodPressure('');
        setSpo2Percent('');
      } catch (err) {
        setError(err.message || 'Unable to register emergency triage case.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!doctorId) {
      setError('Please select an attending doctor.');
      return;
    }
    if (mode === 'existing' && !patientId) {
      setError('Please select a registered patient.');
      return;
    }
    if (mode === 'new' && walkInName.trim().length < 2) {
      setError('Enter the walk-in patient’s full name.');
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        mode === 'existing'
          ? { patientId, doctorId, priority, reasonForVisit }
          : {
              walkInName: walkInName.trim(),
              walkInPhone: walkInPhone.trim(),
              gender,
              bloodGroup,
              doctorId,
              priority,
              reasonForVisit,
            };

      const res = await registerWalkIn(payload);
      setIssuedToken(res.data);
      setWalkInName('');
      setWalkInPhone('');
      setReasonForVisit('');
    } catch (err) {
      setError(err.message || 'Unable to register walk-in patient.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card theme="patient" className="max-w-3xl">
        <CardHeader>
          <Badge theme="patient" variant="default">
            <UserPlus className="h-3.5 w-3.5" />
            Walk-In Triage &amp; Intake
          </Badge>
          <CardTitle theme="patient" className="mt-2 text-2xl">
            Register Walk-In Patient &amp; Issue Queue Token
          </CardTitle>
          <CardDescription theme="patient">
            Immediately creates a walk-in outpatient visit and places the
            patient in the doctor’s live queue.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div className="mb-5 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={mode === 'new' ? 'primary' : 'outline'}
              onClick={() => setMode('new')}
            >
              New Walk-In Guest
            </Button>
            <Button
              size="sm"
              variant={mode === 'existing' ? 'primary' : 'outline'}
              onClick={() => setMode('existing')}
            >
              Existing Patient (MRN)
            </Button>
            <Button
              size="sm"
              variant={mode === 'emergency' ? 'danger' : 'outline'}
              onClick={() => setMode('emergency')}
            >
              <Siren className="h-3.5 w-3.5" />
              Emergency Triage Lane
            </Button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'existing' ? (
              <>
                <Input
                  label="Search Existing Patient"
                  placeholder="Name, email, or MRN..."
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                />
                <Select
                  label="Select Patient"
                  required
                  placeholder="Choose patient..."
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  options={patients.map((p) => ({
                    value: p._id,
                    label: `${p.user?.fullName || p.walkInName} (${p.mrn})`,
                  }))}
                />
              </>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  label="Patient Full Name"
                  required
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="e.g. Tariq Mahmood"
                />
                <Input
                  label="Phone Number"
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  placeholder="+1-555-0188"
                />
                <Select
                  label="Gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  options={[
                    { value: 'prefer_not_to_say', label: 'Prefer not to say' },
                    { value: 'female', label: 'Female' },
                    { value: 'male', label: 'Male' },
                    { value: 'other', label: 'Other' },
                  ]}
                />
                <Select
                  label="Blood Group"
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  options={[
                    'UNKNOWN',
                    'A+',
                    'A-',
                    'B+',
                    'B-',
                    'AB+',
                    'AB-',
                    'O+',
                    'O-',
                  ].map((b) => ({ value: b, label: b }))}
                />
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Select
                label={
                  mode === 'emergency'
                    ? 'Assign Attending Doctor (Optional)'
                    : 'Assign Attending Doctor'
                }
                required={mode !== 'emergency'}
                placeholder="Select specialist..."
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                options={doctors.map((d) => ({
                  value: d._id,
                  label: `${d.user?.fullName} — ${d.department?.name || d.specialization}`,
                }))}
              />
              {mode === 'emergency' ? (
                <Select
                  label="Emergency Triage Priority"
                  value={triageLevel}
                  onChange={(e) => setTriageLevel(e.target.value)}
                  options={[
                    { value: 'P1_RESUSCITATION', label: 'P1 — Resuscitation (Immediate)' },
                    { value: 'P2_EMERGENCY', label: 'P2 — Emergency (Urgent)' },
                    { value: 'P3_URGENT', label: 'P3 — Urgent Stabilization' },
                  ]}
                />
              ) : (
                <Select
                  label="Triage Priority"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  options={[
                    { value: 'NORMAL', label: 'NORMAL — Standard Queue' },
                    { value: 'URGENT', label: 'URGENT — Priority Queue' },
                  ]}
                />
              )}
            </div>

            {mode === 'emergency' && (
              <div className="grid gap-3 rounded-2xl border border-red-200 bg-red-50/50 p-4 sm:grid-cols-3">
                <Select
                  label="Emergency Department"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  options={departments.map((d) => ({
                    value: d._id,
                    label: `${d.name} (${d.code})`,
                  }))}
                />
                <Input
                  label="Initial BP (Optional)"
                  placeholder="e.g. 90/60"
                  value={bloodPressure}
                  onChange={(e) => setBloodPressure(e.target.value)}
                />
                <Input
                  label="SpO2 % (Optional)"
                  type="number"
                  min="0"
                  max="100"
                  placeholder="94"
                  value={spo2Percent}
                  onChange={(e) => setSpo2Percent(e.target.value)}
                />
              </div>
            )}

            <Input
              label="Chief Complaint / Reason for Visit"
              value={reasonForVisit}
              onChange={(e) => setReasonForVisit(e.target.value)}
              placeholder="e.g. Persistent chest tightness"
            />

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              <Button
                type="submit"
                variant={mode === 'emergency' ? 'danger' : 'primary'}
                loading={submitting}
              >
                {mode === 'emergency' ? (
                  <>
                    <Siren className="h-4 w-4" />
                    Register Emergency Case
                  </>
                ) : (
                  <>
                    <Ticket className="h-4 w-4" />
                    Register &amp; Generate Queue Token
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                onClick={() => navigate('/receptionist/checkin')}
              >
                Open Live Queue Board
              </Button>
            </div>
          </form>

          {emergencyCreated && (
            <div className="mt-6 rounded-2xl border border-red-300 bg-red-50 p-5 text-sm text-red-950">
              <div className="flex items-center gap-2 font-semibold">
                <Siren className="h-5 w-5 text-red-700" />
                Emergency Case Registered in Priority Triage Lane
              </div>
              <p className="mt-2">
                Case #:{' '}
                <span className="font-mono font-bold">
                  {emergencyCreated.caseNumber}
                </span>{' '}
                • Priority Token:{' '}
                <span className="font-mono font-bold">
                  {emergencyCreated.queueToken?.tokenNumber}
                </span>{' '}
                • Triage: <strong>{emergencyCreated.triageLevel}</strong>
              </p>
            </div>
          )}

          {issuedToken && (
            <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-5 w-5 text-emerald-700" />
                Walk-In Registered &amp; Token Issued
              </div>
              <p className="mt-2">
                Queue Token:{' '}
                <span className="font-mono text-lg font-bold">
                  {issuedToken.tokenNumber}
                </span>{' '}
                • MRN:{' '}
                <span className="font-mono">{issuedToken.patient?.mrn}</span>
              </p>
              <p className="mt-1">
                Doctor: {issuedToken.doctor?.user?.fullName} • Estimated Wait: ~
                {issuedToken.estimatedWaitMinutes} min
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
