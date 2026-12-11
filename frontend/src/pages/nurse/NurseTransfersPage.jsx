import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, AlertCircle } from 'lucide-react';
import {
  fetchAdmissions,
  fetchBeds,
  transferAdmission,
} from '../../services/operationsService';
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

export function NurseTransfersPage() {
  const [admissions, setAdmissions] = useState([]);
  const [availableBeds, setAvailableBeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [transferTarget, setTransferTarget] = useState(null);
  const [targetBedId, setTargetBedId] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [admRes, bedRes] = await Promise.all([
        fetchAdmissions({ status: 'ADMITTED' }),
        fetchBeds({ status: 'AVAILABLE' }),
      ]);
      setAdmissions(admRes.data || []);
      setAvailableBeds(bedRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load inpatient admissions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTransfer = async (e) => {
    e.preventDefault();
    if (!transferTarget || !targetBedId) return;
    setSubmitting(true);
    setModalError('');
    try {
      await transferAdmission(transferTarget._id, { targetBedId, reason });
      setTransferTarget(null);
      setTargetBedId('');
      setReason('');
      loadData();
    } catch (err) {
      setModalError(err.message || 'Transfer failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      key: 'admissionNumber',
      label: 'Admission #',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-forest-dark">
          {row.admissionNumber}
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
      key: 'bed',
      label: 'Current Bed & Ward',
      render: (row) => (
        <div>
          <p className="font-mono text-xs font-semibold text-forest">
            {row.bed?.bedNumber}
          </p>
          <p className="text-xs text-ink-muted">{row.wardName}</p>
        </div>
      ),
    },
    {
      key: 'admittingDoctor',
      label: 'Attending Doctor',
      render: (row) => (
        <span className="text-xs">{row.admittingDoctor?.user?.fullName}</span>
      ),
    },
    {
      key: 'actions',
      label: 'Transfer',
      render: (row) => (
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            setModalError('');
            setTargetBedId('');
            setReason('');
            setTransferTarget(row);
          }}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          Transfer Bed
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="patient">
        <CardHeader>
          <Badge theme="patient" variant="default">
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Inpatient Movement
          </Badge>
          <CardTitle theme="patient" className="mt-2 text-2xl">
            Patient Transfer Workflow
          </CardTitle>
          <CardDescription theme="patient">
            Atomically transfer admitted patients to available beds and mark the
            vacated bed for cleaning.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <DataTable
            theme="patient"
            keyField="_id"
            columns={columns}
            data={admissions}
            loading={loading}
            error={error}
            onRetry={loadData}
            emptyTitle="No active inpatient admissions"
            emptyDescription="Admitted patients appear here for bed transfers."
          />
        </CardContent>
      </Card>

      <Modal
        isOpen={Boolean(transferTarget)}
        onClose={() => setTransferTarget(null)}
        theme="patient"
        title={`Transfer ${
          transferTarget?.patient?.user?.fullName ||
          transferTarget?.patient?.walkInName ||
          ''
        }`}
        description={`Current bed: ${transferTarget?.bed?.bedNumber} (${transferTarget?.wardName})`}
      >
        <form onSubmit={handleTransfer} className="space-y-4">
          <Select
            label="Target Available Bed"
            required
            placeholder="Select destination bed..."
            value={targetBedId}
            onChange={(e) => setTargetBedId(e.target.value)}
            options={availableBeds.map((b) => ({
              value: b._id,
              label: `${b.bedNumber} — ${b.wardName} (${b.bedType})`,
            }))}
          />
          <Input
            label="Transfer Reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Step-down telemetry transition"
          />
          {modalError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => setTransferTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              disabled={!targetBedId}
            >
              Confirm Transfer
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
