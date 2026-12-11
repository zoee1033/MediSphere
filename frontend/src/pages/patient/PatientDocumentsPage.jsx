import React, { useCallback, useEffect, useState } from 'react';
import { Download, Eye, FileText } from 'lucide-react';
import {
  DOCUMENT_TYPE_OPTIONS,
  fetchPatientDocuments,
  openAuthorizedDocumentFile,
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
} from '../../components/ui';

export function PatientDocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [filterType, setFilterType] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDocuments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPatientDocuments(
        filterType ? { documentType: filterType } : {}
      );
      setDocuments(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load your medical documents.');
    } finally {
      setLoading(false);
    }
  }, [filterType]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  return (
    <Card theme="patient">
      <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge theme="patient" variant="default">
            <FileText className="h-3.5 w-3.5" />
            Authorized Medical Files
          </Badge>
          <CardTitle theme="patient" className="mt-2 text-2xl">
            Patient Documents
          </CardTitle>
          <CardDescription theme="patient">
            View and download your authorized prescriptions, lab reports,
            imaging scans, and discharge summaries.
          </CardDescription>
        </div>

        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          aria-label="Filter documents by type"
          className="rounded-xl border border-sage-border bg-white px-3 py-2 text-xs text-forest-dark"
        >
          <option value="">All Document Types</option>
          {DOCUMENT_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </CardHeader>

      <CardContent>
        {loading ? (
          <LoadingState theme="patient" label="Loading your documents..." />
        ) : error ? (
          <ErrorState theme="patient" message={error} onRetry={loadDocuments} />
        ) : documents.length === 0 ? (
          <EmptyState
            theme="patient"
            icon={FileText}
            title="No uploaded documents available"
            description="Medical records, scanned lab reports, and discharge summaries uploaded by your care team will appear here."
          />
        ) : (
          <div className="space-y-3">
            {documents.map((doc) => (
              <div
                key={doc._id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-sage-border bg-cream-soft/60 p-4 sm:flex-row sm:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-forest">
                      {doc.documentNumber}
                    </span>
                    <Badge theme="patient" variant="info">
                      {doc.documentType.replace('_', ' ')}
                    </Badge>
                    <Badge
                      theme="patient"
                      variant={
                        doc.clinicalApprovalStatus === 'DOCTOR_VERIFIED'
                          ? 'success'
                          : 'warning'
                      }
                    >
                      {doc.clinicalApprovalStatus === 'DOCTOR_VERIFIED'
                        ? 'Doctor Verified'
                        : 'Staff Uploaded'}
                    </Badge>
                  </div>
                  <h3 className="font-display text-lg font-bold text-forest-dark">
                    {doc.title}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Doctor: {doc.doctor?.user?.fullName || 'Hospital Care Team'}{' '}
                    • Uploaded {new Date(doc.createdAt).toLocaleDateString()} •{' '}
                    Available ({Math.ceil((doc.sizeBytes || 0) / 1024)} KB)
                  </p>
                  {doc.description && (
                    <p className="text-xs text-ink">{doc.description}</p>
                  )}
                </div>

                <div className="flex shrink-0 gap-2">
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
                    variant="primary"
                    onClick={() =>
                      openAuthorizedDocumentFile(
                        doc._id,
                        doc.originalFileName,
                        true
                      )
                    }
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
