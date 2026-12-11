import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download, Eye, FileText, Search, Users } from 'lucide-react';
import {
  fetchAuthorizedPatients,
  fetchPatientHistory,
} from '../../services/clinicalService';
import {
  openAuthorizedDocumentFile,
  verifyPatientDocument,
} from '../../services/documentsService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
} from '../../components/ui';

export function DoctorPatientsPage() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [historyData, setHistoryData] = useState(null);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAuthorizedPatients(search);
      setPatients(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load authorized patients.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const openHistory = async (patientId) => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistoryError('');
    setHistoryData(null);
    try {
      const res = await fetchPatientHistory(patientId);
      setHistoryData(res.data);
    } catch (err) {
      setHistoryError(err.message || 'Unable to load patient history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card theme="patient">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="patient" variant="default">
              <Users className="h-3.5 w-3.5" />
              Care-Relationship Authorized
            </Badge>
            <CardTitle theme="patient" className="mt-2 text-2xl">
              My Patients &amp; Clinical History
            </CardTitle>
            <CardDescription theme="patient">
              Only patients with an active or past appointment/consultation
              under your care are accessible.
            </CardDescription>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or MRN..."
              aria-label="Search patients"
              className="w-full rounded-xl border border-sage-border bg-white py-2.5 pl-9 pr-3 text-sm text-ink focus:border-forest focus:outline-none"
            />
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <LoadingState theme="patient" />
          ) : error ? (
            <ErrorState theme="patient" message={error} onRetry={loadPatients} />
          ) : patients.length === 0 ? (
            <EmptyState
              theme="patient"
              icon={Users}
              title="No authorized patients yet"
              description="Patients appear here once they book an appointment or complete a consultation with you."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {patients.map((pat) => (
                <div
                  key={pat._id}
                  className="flex flex-col justify-between rounded-2xl border border-sage-border bg-cream-soft/60 p-5"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-forest">
                        {pat.mrn}
                      </span>
                      <Badge theme="patient" variant="neutral">
                        {pat.bloodGroup || 'UNKNOWN'}
                      </Badge>
                    </div>
                    <h3 className="mt-2 font-display text-xl font-bold text-forest-dark">
                      {pat.user?.fullName || pat.walkInName}
                    </h3>
                    <p className="text-xs text-ink-muted">
                      {pat.user?.email || pat.walkInPhone || 'Walk-in record'}
                    </p>
                  </div>
                  <Button
                    className="mt-4 w-full"
                    size="sm"
                    variant="secondary"
                    onClick={() => openHistory(pat._id)}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    View Authorized History
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={historyOpen}
        onClose={() => setHistoryOpen(false)}
        theme="patient"
        maxWidth="max-w-3xl"
        title={
          historyData?.patient
            ? `Clinical History — ${
                historyData.patient.user?.fullName ||
                historyData.patient.walkInName
              }`
            : 'Patient Clinical History'
        }
        description={historyData?.patient?.mrn || ''}
      >
        {historyLoading ? (
          <LoadingState theme="patient" label="Loading clinical records..." />
        ) : historyError ? (
          <ErrorState theme="patient" message={historyError} />
        ) : historyData ? (
          <div className="max-h-[65vh] space-y-5 overflow-y-auto pr-1 text-sm">
            <div>
              <h4 className="font-semibold text-forest-dark">
                Consultations ({historyData.consultations.length})
              </h4>
              {historyData.consultations.length === 0 ? (
                <p className="mt-1 text-xs text-ink-muted">
                  No consultation notes recorded yet.
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  {historyData.consultations.map((c) => (
                    <div
                      key={c._id}
                      className="rounded-xl border border-sage-border bg-cream-soft p-3"
                    >
                      <div className="flex justify-between text-xs">
                        <span className="font-mono font-semibold text-forest">
                          {c.consultationNumber}
                        </span>
                        <span className="text-ink-muted">
                          {new Date(c.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-1 font-medium text-ink">{c.diagnosis}</p>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        Complaint: {c.chiefComplaint}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-forest-dark">
                Prescriptions ({historyData.prescriptions.length})
              </h4>
              {historyData.prescriptions.length === 0 ? (
                <p className="mt-1 text-xs text-ink-muted">
                  No prescriptions issued.
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  {historyData.prescriptions.map((rx) => (
                    <div
                      key={rx._id}
                      className="rounded-xl border border-sage-border bg-white p-3 text-xs"
                    >
                      <p className="font-mono font-semibold text-forest">
                        {rx.prescriptionNumber}
                      </p>
                      <ul className="mt-1 space-y-0.5 text-ink">
                        {rx.medications.map((m, idx) => (
                          <li key={idx}>
                            • {m.drugName} — {m.dosage}, {m.frequency} (
                            {m.durationDays}d)
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-forest-dark">
                Lab Reports ({historyData.labReports.length})
              </h4>
              {historyData.labReports.length === 0 ? (
                <p className="mt-1 text-xs text-ink-muted">
                  No lab reports recorded.
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  {historyData.labReports.map((lab) => (
                    <div
                      key={lab._id}
                      className="flex items-center justify-between rounded-xl border border-sage-border bg-white p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold">{lab.testName}</p>
                        <p className="font-mono text-ink-muted">
                          {lab.reportNumber}
                        </p>
                      </div>
                      <Badge theme="patient" variant="info">
                        {lab.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="font-semibold text-forest-dark">
                Patient Documents ({(historyData.documents || []).length})
              </h4>
              {!(historyData.documents || []).length ? (
                <p className="mt-1 text-xs text-ink-muted">
                  No uploaded medical documents attached to this patient.
                </p>
              ) : (
                <div className="mt-2 space-y-2">
                  {historyData.documents.map((doc) => (
                    <div
                      key={doc._id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sage-border bg-white p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-forest-dark">
                          {doc.title}{' '}
                          <span className="font-mono text-[11px] text-ink-muted">
                            ({doc.documentNumber})
                          </span>
                        </p>
                        <p className="text-ink-muted">
                          {doc.documentType.replace('_', ' ')} • Uploaded by{' '}
                          {doc.uploadedBy?.fullName || 'Nurse'} •{' '}
                          {doc.clinicalApprovalStatus === 'DOCTOR_VERIFIED'
                            ? 'Verified'
                            : 'Pending Doctor Verification'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            openAuthorizedDocumentFile(
                              doc._id,
                              doc.originalFileName,
                              false
                            )
                          }
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            openAuthorizedDocumentFile(
                              doc._id,
                              doc.originalFileName,
                              true
                            )
                          }
                        >
                          <Download className="h-3.5 w-3.5" />
                        </Button>
                        {doc.clinicalApprovalStatus !== 'DOCTOR_VERIFIED' && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={async () => {
                              await verifyPatientDocument(doc._id);
                              openHistory(historyData.patient._id);
                            }}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verify
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
