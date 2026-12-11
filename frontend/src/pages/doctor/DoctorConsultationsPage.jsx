import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ClipboardPlus,
  FileText,
  Pill,
  Plus,
  Trash2,
} from 'lucide-react';
import { fetchAppointments } from '../../services/appointmentsService';
import {
  createConsultation,
  createPrescription,
  fetchConsultations,
  fetchPrescriptions,
} from '../../services/clinicalService';
import { formatINR } from '../../utils/currency';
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
  Modal,
  Select,
} from '../../components/ui';

const EMPTY_MED = {
  drugName: '',
  dosage: '',
  frequency: '',
  durationDays: 7,
  route: 'Oral',
  instructions: '',
};

export function DoctorConsultationsPage() {
  const [consultations, setConsultations] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [openAppointments, setOpenAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Consultation Modal
  const [conOpen, setConOpen] = useState(false);
  const [selectedAptId, setSelectedAptId] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [icdCode, setIcdCode] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [bloodPressure, setBloodPressure] = useState('');
  const [heartRateBpm, setHeartRateBpm] = useState('');
  const [additionalCharges, setAdditionalCharges] = useState(0);
  const [conError, setConError] = useState('');
  const [conSubmitting, setConSubmitting] = useState(false);

  // Prescription Modal
  const [rxTarget, setRxTarget] = useState(null);
  const [medications, setMedications] = useState([{ ...EMPTY_MED }]);
  const [generalInstructions, setGeneralInstructions] = useState('');
  const [rxError, setRxError] = useState('');
  const [rxSubmitting, setRxSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [conRes, rxRes, aptRes] = await Promise.all([
        fetchConsultations(),
        fetchPrescriptions(),
        fetchAppointments({ limit: 50 }),
      ]);
      setConsultations(conRes.data || []);
      setPrescriptions(rxRes.data || []);
      setOpenAppointments(
        (aptRes.data || []).filter((a) =>
          ['CONFIRMED', 'CHECKED_IN', 'WAITING', 'IN_CONSULTATION'].includes(
            a.status
          )
        )
      );
    } catch (err) {
      setError(err.message || 'Unable to load consultation records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveConsultation = async (e) => {
    e.preventDefault();
    setConError('');
    if (!selectedAptId || !chiefComplaint.trim() || !diagnosis.trim()) {
      setConError('Appointment, chief complaint, and diagnosis are required.');
      return;
    }

    setConSubmitting(true);
    try {
      await createConsultation({
        appointmentId: selectedAptId,
        chiefComplaint,
        diagnosis,
        icdCode,
        clinicalNotes,
        vitals: {
          bloodPressure,
          heartRateBpm: heartRateBpm ? Number(heartRateBpm) : null,
        },
        additionalCharges: Number(additionalCharges || 0),
        completeAppointment: true,
      });
      setConOpen(false);
      setSelectedAptId('');
      setChiefComplaint('');
      setDiagnosis('');
      setIcdCode('');
      setClinicalNotes('');
      setBloodPressure('');
      setHeartRateBpm('');
      setAdditionalCharges(0);
      loadData();
    } catch (err) {
      setConError(err.message || 'Failed to save consultation.');
    } finally {
      setConSubmitting(false);
    }
  };

  const handleSavePrescription = async (e) => {
    e.preventDefault();
    if (!rxTarget) return;
    setRxError('');
    setRxSubmitting(true);
    try {
      await createPrescription({
        consultationId: rxTarget._id,
        medications: medications.map((m) => ({
          ...m,
          durationDays: Number(m.durationDays) || 1,
        })),
        generalInstructions,
      });
      setRxTarget(null);
      setMedications([{ ...EMPTY_MED }]);
      setGeneralInstructions('');
      loadData();
    } catch (err) {
      setRxError(err.message || 'Failed to create prescription.');
    } finally {
      setRxSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'consultationNumber',
      label: 'Consultation #',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-forest-dark">
          {row.consultationNumber}
        </span>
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
      key: 'diagnosis',
      label: 'Diagnosis',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{row.diagnosis}</p>
          <p className="text-xs text-ink-muted">{row.chiefComplaint}</p>
        </div>
      ),
    },
    {
      key: 'billing',
      label: 'Invoice',
      render: (row) => (
        <div className="text-xs">
          <p className="font-mono font-semibold">
            {formatINR(row.billing?.totalAmount ?? 0)}
          </p>
          <Badge theme="patient" variant="neutral">
            {row.billing?.paymentStatus || 'PENDING'}
          </Badge>
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Prescribe',
      render: (row) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setRxError('');
            setMedications([{ ...EMPTY_MED }]);
            setGeneralInstructions('');
            setRxTarget(row);
          }}
        >
          <Pill className="h-3.5 w-3.5" />
          Issue Rx
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="patient">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="patient" variant="default">
              <FileText className="h-3.5 w-3.5" />
              Clinical Documentation
            </Badge>
            <CardTitle theme="patient" className="mt-2 text-2xl">
              Consultations &amp; Prescriptions
            </CardTitle>
            <CardDescription theme="patient">
              Record structured consultation notes (auto-completing the visit)
              and issue electronic prescriptions.
            </CardDescription>
          </div>
          <Button
            variant="primary"
            onClick={() => {
              setConError('');
              setConOpen(true);
            }}
          >
            <ClipboardPlus className="h-4 w-4" />
            Record Consultation
          </Button>
        </CardHeader>

        <CardContent>
          <DataTable
            theme="patient"
            keyField="_id"
            columns={columns}
            data={consultations}
            loading={loading}
            error={error}
            onRetry={loadData}
            emptyTitle="No consultations recorded yet"
            emptyDescription="Record a consultation from any active appointment to generate clinical notes and billing."
          />
        </CardContent>
      </Card>

      <Card theme="patient">
        <CardHeader>
          <CardTitle theme="patient">Issued Prescriptions ({prescriptions.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {prescriptions.length === 0 ? (
            <p className="text-sm text-ink-muted">
              No prescriptions issued yet.
            </p>
          ) : (
            prescriptions.map((rx) => (
              <div
                key={rx._id}
                className="rounded-xl border border-sage-border bg-cream-soft/70 p-4 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-forest-dark">
                    {rx.prescriptionNumber} •{' '}
                    {rx.patient?.user?.fullName || rx.patient?.walkInName}
                  </span>
                  <Badge theme="patient" variant="success">
                    {rx.status}
                  </Badge>
                </div>
                <ul className="mt-2 space-y-1 text-xs text-ink">
                  {rx.medications.map((m, i) => (
                    <li key={i}>
                      • <strong>{m.drugName}</strong> ({m.dosage}) — {m.frequency} for{' '}
                      {m.durationDays} days
                    </li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Record Consultation Modal */}
      <Modal
        isOpen={conOpen}
        onClose={() => setConOpen(false)}
        theme="patient"
        maxWidth="max-w-2xl"
        title="Record Clinical Consultation"
        description="Completes the selected appointment and generates the consultation record & invoice."
      >
        <form onSubmit={handleSaveConsultation} className="space-y-4">
          <Select
            label="Active Appointment"
            required
            placeholder="Select appointment..."
            value={selectedAptId}
            onChange={(e) => setSelectedAptId(e.target.value)}
            options={openAppointments.map((a) => ({
              value: a._id,
              label: `${a.appointmentNumber} — ${
                a.patient?.user?.fullName || a.patient?.walkInName
              } (${a.scheduledDate} ${a.startTime})`,
            }))}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Chief Complaint"
              required
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="e.g. Chest discomfort on exertion"
            />
            <Input
              label="Diagnosis"
              required
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              placeholder="e.g. Stable angina evaluation"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <Input
              label="BP (mmHg)"
              placeholder="120/80"
              value={bloodPressure}
              onChange={(e) => setBloodPressure(e.target.value)}
            />
            <Input
              label="HR (bpm)"
              type="number"
              placeholder="76"
              value={heartRateBpm}
              onChange={(e) => setHeartRateBpm(e.target.value)}
            />
            <Input
              label="ICD Code"
              placeholder="I20.9"
              value={icdCode}
              onChange={(e) => setIcdCode(e.target.value)}
            />
            <Input
              label="Extra Fee (₹)"
              type="number"
              min="0"
              value={additionalCharges}
              onChange={(e) => setAdditionalCharges(e.target.value)}
            />
          </div>

          <Input
            label="Clinical Notes"
            value={clinicalNotes}
            onChange={(e) => setClinicalNotes(e.target.value)}
            placeholder="Assessment and management plan..."
          />

          {conError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{conError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setConOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={conSubmitting}>
              Save &amp; Complete Visit
            </Button>
          </div>
        </form>
      </Modal>

      {/* Issue Prescription Modal */}
      <Modal
        isOpen={Boolean(rxTarget)}
        onClose={() => setRxTarget(null)}
        theme="patient"
        maxWidth="max-w-2xl"
        title={`Issue Prescription — ${rxTarget?.consultationNumber || ''}`}
        description={`Patient: ${
          rxTarget?.patient?.user?.fullName || rxTarget?.patient?.walkInName || ''
        }`}
      >
        <form onSubmit={handleSavePrescription} className="space-y-4">
          <div className="space-y-3">
            {medications.map((med, idx) => (
              <div
                key={idx}
                className="grid items-end gap-2 rounded-xl border border-sage-border bg-cream-soft p-3 sm:grid-cols-12"
              >
                <div className="sm:col-span-4">
                  <Input
                    label="Medication"
                    required
                    value={med.drugName}
                    onChange={(e) =>
                      setMedications((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, drugName: e.target.value } : item
                        )
                      )
                    }
                    placeholder="e.g. Atorvastatin"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    label="Dosage"
                    required
                    value={med.dosage}
                    onChange={(e) =>
                      setMedications((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, dosage: e.target.value } : item
                        )
                      )
                    }
                    placeholder="20mg"
                  />
                </div>
                <div className="sm:col-span-3">
                  <Input
                    label="Frequency"
                    required
                    value={med.frequency}
                    onChange={(e) =>
                      setMedications((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, frequency: e.target.value } : item
                        )
                      )
                    }
                    placeholder="Once nightly"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Input
                    label="Days"
                    type="number"
                    min="1"
                    required
                    value={med.durationDays}
                    onChange={(e) =>
                      setMedications((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, durationDays: e.target.value }
                            : item
                        )
                      )
                    }
                  />
                </div>
                <div className="sm:col-span-1">
                  {medications.length > 1 && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setMedications((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                    >
                      <Trash2 className="h-4 w-4 text-red-700" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setMedications((prev) => [...prev, { ...EMPTY_MED }])}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Medication
          </Button>

          <Input
            label="General Instructions"
            value={generalInstructions}
            onChange={(e) => setGeneralInstructions(e.target.value)}
            placeholder="Take with food; follow up in 2 weeks..."
          />

          {rxError && (
            <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {rxError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setRxTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={rxSubmitting}>
              Issue Prescription
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
