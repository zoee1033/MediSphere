import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileUp,
  Info,
  Search,
} from 'lucide-react';
import { fetchDoctors } from '../../services/appointmentsService';
import {
  DOCUMENT_TYPE_OPTIONS,
  fetchPatientDocuments,
  fetchPatientEncounterContext,
  openAuthorizedDocumentFile,
  searchPatientsForDocuments,
  uploadPatientDocument,
} from '../../services/documentsService';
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
  Select,
} from '../../components/ui';

export function NurseDocumentsPage() {
  const [patientSearch, setPatientSearch] = useState('');
  const [patients, setPatients] = useState([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [context, setContext] = useState({ appointments: [], consultations: [] });
  const [doctors, setDoctors] = useState([]);

  const [doctorId, setDoctorId] = useState('');
  const [encounterKey, setEncounterKey] = useState(''); // "apt:<id>" or "con:<id>"
  const [documentType, setDocumentType] = useState('LAB_REPORT');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [file, setFile] = useState(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState(null);

  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [docsError, setDocsError] = useState(null);

  const loadDocuments = useCallback(async () => {
    setLoadingDocs(true);
    setDocsError(null);
    try {
      const res = await fetchPatientDocuments(
        selectedPatientId ? { patientId: selectedPatientId } : {}
      );
      setDocuments(res.data || []);
    } catch (err) {
      setDocsError(err.message || 'Unable to load patient documents.');
    } finally {
      setLoadingDocs(false);
    }
  }, [selectedPatientId]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  useEffect(() => {
    fetchDoctors({ limit: 50 })
      .then((res) => setDoctors(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    searchPatientsForDocuments(patientSearch)
      .then((res) => setPatients(res.data || []))
      .catch(() => {});
  }, [patientSearch]);

  useEffect(() => {
    if (!selectedPatientId) {
      setContext({ appointments: [], consultations: [] });
      setEncounterKey('');
      return;
    }
    fetchPatientEncounterContext(selectedPatientId)
      .then((res) => {
        setContext({
          appointments: res.data?.appointments || [],
          consultations: res.data?.consultations || [],
        });
      })
      .catch(() => setContext({ appointments: [], consultations: [] }));
  }, [selectedPatientId]);

  const handleEncounterChange = (val) => {
    setEncounterKey(val);
    if (!val) return;
    const [kind, id] = val.split(':');
    if (kind === 'apt') {
      const apt = context.appointments.find((a) => a._id === id);
      if (apt?.doctor?._id) setDoctorId(apt.doctor._id);
    } else if (kind === 'con') {
      const con = context.consultations.find((c) => c._id === id);
      if (con?.doctor?._id) setDoctorId(con.doctor._id);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setUploadSuccess(null);

    if (!selectedPatientId) {
      setFormError('Select a registered patient first.');
      return;
    }
    if (!file) {
      setFormError('Select a PDF, JPG, or PNG file to upload.');
      return;
    }

    const formData = new FormData();
    formData.append('patientId', selectedPatientId);
    if (doctorId) formData.append('doctorId', doctorId);
    if (encounterKey.startsWith('apt:')) {
      formData.append('appointmentId', encounterKey.slice(4));
    } else if (encounterKey.startsWith('con:')) {
      formData.append('consultationId', encounterKey.slice(4));
    }
    formData.append('documentType', documentType);
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    formData.append('file', file);

    setSubmitting(true);
    try {
      const res = await uploadPatientDocument(formData);
      setUploadSuccess(res.data);
      setTitle('');
      setDescription('');
      setFile(null);
      const fileInput = document.getElementById('nurse-doc-file-input');
      if (fileInput) fileInput.value = '';
      loadDocuments();
    } catch (err) {
      setFormError(err.message || 'Document upload failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const encounterOptions = [
    ...context.appointments.map((a) => ({
      value: `apt:${a._id}`,
      label: `Appt ${a.appointmentNumber} — ${a.scheduledDate} (${
        a.doctor?.user?.fullName || 'Doctor'
      })`,
    })),
    ...context.consultations.map((c) => ({
      value: `con:${c._id}`,
      label: `Consult ${c.consultationNumber} — ${c.diagnosis} (${
        c.doctor?.user?.fullName || 'Doctor'
      })`,
    })),
  ];

  const columns = [
    {
      key: 'documentNumber',
      label: 'Doc #',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-forest-dark">
          {row.documentNumber}
        </span>
      ),
    },
    {
      key: 'title',
      label: 'Document',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">{row.title}</p>
          <p className="text-xs text-ink-muted">
            {row.documentType.replace('_', ' ')} • {row.originalFileName}
          </p>
        </div>
      ),
    },
    {
      key: 'patient',
      label: 'Patient & Doctor',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-ink">
            {row.patient?.user?.fullName || row.patient?.walkInName} (
            {row.patient?.mrn})
          </p>
          <p className="text-ink-muted">
            {row.doctor?.user?.fullName || 'Unassigned Doctor'}
          </p>
        </div>
      ),
    },
    {
      key: 'clinicalApprovalStatus',
      label: 'Source & Approval',
      render: (row) => (
        <div className="flex flex-col gap-1">
          <Badge
            theme="patient"
            variant={
              row.clinicalApprovalStatus === 'DOCTOR_VERIFIED'
                ? 'success'
                : 'warning'
            }
          >
            {row.clinicalApprovalStatus === 'DOCTOR_VERIFIED'
              ? 'Physician Verified'
              : 'Nurse-Uploaded • Unverified'}
          </Badge>
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Access',
      render: (row) => (
        <div className="flex gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              openAuthorizedDocumentFile(row._id, row.originalFileName, false)
            }
          >
            <Eye className="h-3.5 w-3.5" />
            View
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              openAuthorizedDocumentFile(row._id, row.originalFileName, true)
            }
          >
            <Download className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="patient">
        <CardHeader>
          <Badge theme="patient" variant="default">
            <FileUp className="h-3.5 w-3.5" />
            Nursing Clinical Records Intake
          </Badge>
          <CardTitle theme="patient" className="mt-2 text-2xl">
            Patient Documents
          </CardTitle>
          <CardDescription theme="patient">
            Securely upload scanned prescriptions, diagnostic labs, X-rays,
            imaging, and discharge summaries into private patient storage.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  1. Search &amp; Select Patient
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                  <input
                    type="search"
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    placeholder="Filter by patient name, MRN, or email..."
                    className="w-full rounded-xl border border-sage-border bg-white py-2 pl-9 pr-3 text-sm text-ink focus:border-forest focus:outline-none"
                  />
                </div>
                <Select
                  label="Registered Patient"
                  required
                  placeholder="Select patient..."
                  value={selectedPatientId}
                  onChange={(e) => setSelectedPatientId(e.target.value)}
                  options={patients.map((p) => ({
                    value: p._id,
                    label: `${p.user?.fullName || p.walkInName} (${p.mrn})`,
                  }))}
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  2. Associate Encounter &amp; Doctor
                </label>
                <Select
                  label="Relevant Appointment / Consultation (Optional)"
                  placeholder={
                    selectedPatientId
                      ? encounterOptions.length
                        ? 'Link encounter...'
                        : 'No encounters found for patient'
                      : 'Select patient first...'
                  }
                  value={encounterKey}
                  onChange={(e) => handleEncounterChange(e.target.value)}
                  options={encounterOptions}
                />
                <Select
                  label="Associated Doctor"
                  placeholder="Select doctor (optional)..."
                  value={doctorId}
                  onChange={(e) => setDoctorId(e.target.value)}
                  options={doctors.map((d) => ({
                    value: d._id,
                    label: `${d.user?.fullName} — ${d.department?.name || d.specialization}`,
                  }))}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Select
                label="Document Type"
                required
                value={documentType}
                onChange={(e) => setDocumentType(e.target.value)}
                options={DOCUMENT_TYPE_OPTIONS}
              />
              <Input
                label="Document Title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Chest PA X-Ray Report"
              />
              <div>
                <label
                  htmlFor="nurse-doc-file-input"
                  className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted"
                >
                  File (PDF, JPG, PNG • Max 10 MB)
                </label>
                <input
                  id="nurse-doc-file-input"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="block w-full rounded-xl border border-sage-border bg-white px-3 py-2 text-xs text-ink file:mr-3 file:rounded-lg file:border-0 file:bg-sage file:px-3 file:py-1.5 file:font-semibold file:text-forest-dark"
                  required
                />
              </div>
            </div>

            <Input
              label="Clinical Notes / Description (Optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summary of attached record or ward intake notes..."
            />

            {documentType === 'PRESCRIPTION' && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Uploaded prescription files are stored separately from
                  doctor-authored electronic prescriptions and marked{' '}
                  <strong>Nurse-Uploaded • Pending Physician Verification</strong>
                  .
                </span>
              </div>
            )}

            {formError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {uploadSuccess && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                  Uploaded {uploadSuccess.documentNumber}: {uploadSuccess.title}
                </div>
                <p className="mt-1">
                  Stored privately ({uploadSuccess.mimeType},{' '}
                  {Math.ceil((uploadSuccess.sizeBytes || 0) / 1024)} KB) for{' '}
                  {uploadSuccess.patient?.user?.fullName ||
                    uploadSuccess.patient?.walkInName}
                  .
                </p>
              </div>
            )}

            <Button type="submit" variant="primary" loading={submitting}>
              <FileUp className="h-4 w-4" />
              Upload Patient Document
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card theme="patient">
        <CardHeader>
          <CardTitle theme="patient">
            Uploaded Documents Archive ({documents.length})
          </CardTitle>
          <CardDescription theme="patient">
            {selectedPatientId
              ? 'Filtered to the currently selected patient.'
              : 'Showing recent nurse-uploaded documents across registered patients.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            theme="patient"
            keyField="_id"
            columns={columns}
            data={documents}
            loading={loadingDocs}
            error={docsError}
            onRetry={loadDocuments}
            emptyTitle="No uploaded documents yet"
            emptyDescription="Use the upload form above to attach PDFs, lab scans, or imaging reports."
          />
        </CardContent>
      </Card>
    </div>
  );
}
