import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, FlaskConical, Plus, ClipboardCheck } from 'lucide-react';
import {
  fetchAuthorizedPatients,
  fetchLabReports,
  orderLabReport,
  reviewLabReport,
  updateLabResults,
} from '../../services/clinicalService';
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

export function DoctorLabsPage() {
  const [reports, setReports] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Order Modal
  const [orderOpen, setOrderOpen] = useState(false);
  const [patientId, setPatientId] = useState('');
  const [testName, setTestName] = useState('');
  const [testCategory, setTestCategory] = useState('BIOCHEMISTRY');
  const [priority, setPriority] = useState('ROUTINE');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  // Results Modal
  const [resultTarget, setResultTarget] = useState(null);
  const [paramName, setParamName] = useState('');
  const [paramVal, setParamVal] = useState('');
  const [paramUnit, setParamUnit] = useState('');
  const [paramRef, setParamRef] = useState('');
  const [paramFlag, setParamFlag] = useState('NORMAL');
  const [resultSummary, setResultSummary] = useState('');

  // Review Modal
  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewNotes, setReviewNotes] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [labsRes, patRes] = await Promise.all([
        fetchLabReports(),
        fetchAuthorizedPatients(),
      ]);
      setReports(labsRes.data || []);
      setPatients(patRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load lab reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await orderLabReport({ patientId, testName, testCategory, priority });
      setOrderOpen(false);
      setTestName('');
      loadData();
    } catch (err) {
      setModalError(err.message || 'Unable to order lab test.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveResults = async (e) => {
    e.preventDefault();
    if (!resultTarget) return;
    setModalError('');
    setSubmitting(true);
    try {
      await updateLabResults(resultTarget._id, {
        status: 'RESULTS_READY',
        summary: resultSummary,
        results: [
          {
            parameter: paramName || resultTarget.testName,
            value: paramVal,
            unit: paramUnit,
            referenceRange: paramRef,
            flag: paramFlag,
          },
        ],
      });
      setResultTarget(null);
      setParamName('');
      setParamVal('');
      setResultSummary('');
      loadData();
    } catch (err) {
      setModalError(err.message || 'Unable to save lab results.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setModalError('');
    setSubmitting(true);
    try {
      await reviewLabReport(reviewTarget._id, {
        doctorReviewNotes: reviewNotes,
      });
      setReviewTarget(null);
      setReviewNotes('');
      loadData();
    } catch (err) {
      setModalError(err.message || 'Unable to mark lab reviewed.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'reportNumber',
      label: 'Lab #',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-forest-dark">
          {row.reportNumber}
        </span>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (row) => (
        <div>
          <p className="font-medium">
            {row.patient?.user?.fullName || row.patient?.walkInName}
          </p>
          <p className="font-mono text-xs text-ink-muted">{row.patient?.mrn}</p>
        </div>
      ),
    },
    {
      key: 'testName',
      label: 'Diagnostic Test',
      render: (row) => (
        <div>
          <p className="font-medium">{row.testName}</p>
          <p className="text-xs text-ink-muted">{row.testCategory}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge
          theme="patient"
          variant={
            row.status === 'REVIEWED'
              ? 'success'
              : row.status === 'RESULTS_READY'
              ? 'info'
              : 'warning'
          }
        >
          {row.status.replace('_', ' ')}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Workflow',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          {['ORDERED', 'SAMPLE_COLLECTED'].includes(row.status) && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setModalError('');
                setResultTarget(row);
              }}
            >
              Enter Results
            </Button>
          )}
          {row.status === 'RESULTS_READY' && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setModalError('');
                setReviewTarget(row);
              }}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              Review
            </Button>
          )}
          {row.status === 'REVIEWED' && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Reviewed
            </span>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="patient">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="patient" variant="default">
              <FlaskConical className="h-3.5 w-3.5" />
              Diagnostics &amp; Lab Review
            </Badge>
            <CardTitle theme="patient" className="mt-2 text-2xl">
              Laboratory Orders &amp; Physician Sign-Off
            </CardTitle>
            <CardDescription theme="patient">
              Order diagnostic tests for authorized patients, enter findings,
              and complete clinical sign-off.
            </CardDescription>
          </div>
          <Button
            variant="primary"
            onClick={() => {
              setModalError('');
              setOrderOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Order Lab Test
          </Button>
        </CardHeader>

        <CardContent>
          <DataTable
            theme="patient"
            keyField="_id"
            columns={columns}
            data={reports}
            loading={loading}
            error={error}
            onRetry={loadData}
            emptyTitle="No lab orders yet"
            emptyDescription="Order a diagnostic lab test for any patient under your care."
          />
        </CardContent>
      </Card>

      <Modal
        isOpen={orderOpen}
        onClose={() => setOrderOpen(false)}
        theme="patient"
        title="Order Diagnostic Lab Test"
      >
        <form onSubmit={handleOrderSubmit} className="space-y-4">
          <Select
            label="Authorized Patient"
            required
            placeholder="Select patient..."
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            options={patients.map((p) => ({
              value: p._id,
              label: `${p.user?.fullName || p.walkInName} (${p.mrn})`,
            }))}
          />
          <Input
            label="Test Name"
            required
            value={testName}
            onChange={(e) => setTestName(e.target.value)}
            placeholder="e.g. Complete Blood Count (CBC)"
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Category"
              value={testCategory}
              onChange={(e) => setTestCategory(e.target.value)}
              options={[
                'HEMATOLOGY',
                'BIOCHEMISTRY',
                'IMAGING',
                'MICROBIOLOGY',
                'CARDIOLOGY',
                'OTHER',
              ].map((c) => ({ value: c, label: c }))}
            />
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              options={[
                { value: 'ROUTINE', label: 'Routine' },
                { value: 'URGENT', label: 'Urgent' },
              ]}
            />
          </div>
          {modalError && <p className="text-xs text-red-700">{modalError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOrderOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Submit Order
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(resultTarget)}
        onClose={() => setResultTarget(null)}
        theme="patient"
        title={`Enter Results — ${resultTarget?.reportNumber || ''}`}
      >
        <form onSubmit={handleSaveResults} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Parameter"
              value={paramName}
              onChange={(e) => setParamName(e.target.value)}
              placeholder={resultTarget?.testName || 'Analyte'}
            />
            <Input
              label="Measured Value"
              required
              value={paramVal}
              onChange={(e) => setParamVal(e.target.value)}
              placeholder="e.g. 13.8"
            />
            <Input
              label="Unit"
              value={paramUnit}
              onChange={(e) => setParamUnit(e.target.value)}
              placeholder="g/dL"
            />
            <Input
              label="Reference Range"
              value={paramRef}
              onChange={(e) => setParamRef(e.target.value)}
              placeholder="12.0 - 15.5"
            />
          </div>
          <Select
            label="Flag"
            value={paramFlag}
            onChange={(e) => setParamFlag(e.target.value)}
            options={['NORMAL', 'HIGH', 'LOW', 'CRITICAL'].map((f) => ({
              value: f,
              label: f,
            }))}
          />
          <Input
            label="Summary"
            value={resultSummary}
            onChange={(e) => setResultSummary(e.target.value)}
            placeholder="Lab technician summary..."
          />
          {modalError && <p className="text-xs text-red-700">{modalError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setResultTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Publish Results
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        theme="patient"
        title={`Physician Review — ${reviewTarget?.reportNumber || ''}`}
      >
        <form onSubmit={handleReviewSubmit} className="space-y-4">
          <Input
            label="Physician Review Notes"
            required
            value={reviewNotes}
            onChange={(e) => setReviewNotes(e.target.value)}
            placeholder="Clinical interpretation & patient guidance..."
          />
          {modalError && <p className="text-xs text-red-700">{modalError}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setReviewTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Sign &amp; Mark Reviewed
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
