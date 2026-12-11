import React, { useCallback, useEffect, useState } from 'react';
import { BriefcaseMedical, CalendarPlus, Plus } from 'lucide-react';
import {
  createOperationTheatre,
  fetchOperationTheatres,
  scheduleSurgery,
  updateOperationTheatreStatus,
} from '../../services/operationsService';
import {
  fetchDepartmentsList,
  fetchDoctors,
  searchPatients,
} from '../../services/appointmentsService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  Select,
} from '../../components/ui';

export function AdminTheatresPage() {
  const [theatres, setTheatres] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Add OT Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [theatreCode, setTheatreCode] = useState('');
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [floor, setFloor] = useState('');

  // Schedule Surgery Modal
  const [surgeryOt, setSurgeryOt] = useState(null);
  const [procedureName, setProcedureName] = useState('');
  const [surgeonId, setSurgeonId] = useState('');
  const [patientId, setPatientId] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('11:00');
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [otRes, dRes, docRes, patRes] = await Promise.all([
        fetchOperationTheatres(),
        fetchDepartmentsList(),
        fetchDoctors({ limit: 50 }),
        searchPatients(''),
      ]);
      setTheatres(otRes.data || []);
      setDepartments(dRes.data || []);
      setDoctors(docRes.data || []);
      setPatients(patRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load operation theatres.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateOt = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await createOperationTheatre({
        theatreCode,
        name,
        departmentId: departmentId || null,
        floor,
      });
      setCreateOpen(false);
      setTheatreCode('');
      setName('');
      loadData();
    } catch (err) {
      setModalError(err.message || 'Failed to add operation theatre.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleScheduleSurgery = async (e) => {
    e.preventDefault();
    if (!surgeryOt) return;
    setModalError('');
    setSubmitting(true);
    try {
      await scheduleSurgery(surgeryOt._id, {
        procedureName,
        surgeonId,
        patientId,
        scheduledDate,
        startTime,
        endTime,
      });
      setSurgeryOt(null);
      setProcedureName('');
      loadData();
    } catch (err) {
      setModalError(err.message || 'Failed to schedule surgery.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card theme="admin">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="admin" variant="default">
              <BriefcaseMedical className="h-3.5 w-3.5" />
              Surgical Operations
            </Badge>
            <CardTitle theme="admin" className="mt-2 text-2xl">
              Operation Theatre Management
            </CardTitle>
            <CardDescription theme="admin">
              Control live OT suite readiness and schedule surgical procedures.
            </CardDescription>
          </div>
          <Button
            theme="admin"
            variant="primary"
            onClick={() => {
              setModalError('');
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add OT Suite
          </Button>
        </CardHeader>

        <CardContent>
          {loading ? (
            <LoadingState theme="admin" />
          ) : error ? (
            <ErrorState theme="admin" message={error} onRetry={loadData} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {theatres.map((ot) => (
                <div
                  key={ot._id}
                  className="rounded-2xl border border-cmd-border bg-cmd-bg/60 p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-sm font-bold text-cmd-mint">
                        {ot.theatreCode}
                      </span>
                      <h3 className="mt-1 font-display text-xl font-bold text-cmd-text">
                        {ot.name}
                      </h3>
                      <p className="text-xs text-cmd-muted">
                        {ot.department?.name || 'General Surgery'} • {ot.floor}
                      </p>
                    </div>
                    <Badge
                      theme="admin"
                      variant={
                        ot.status === 'AVAILABLE'
                          ? 'success'
                          : ot.status === 'IN_SURGERY'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {ot.status.replace('_', ' ')}
                    </Badge>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-cmd-border pt-3">
                    {['AVAILABLE', 'IN_SURGERY', 'CLEANING', 'MAINTENANCE'].map(
                      (st) => (
                        <Button
                          key={st}
                          theme="admin"
                          size="sm"
                          variant={ot.status === st ? 'primary' : 'outline'}
                          onClick={() =>
                            updateOperationTheatreStatus(ot._id, {
                              status: st,
                            }).then(loadData)
                          }
                        >
                          {st.replace('_', ' ')}
                        </Button>
                      )
                    )}
                    <Button
                      theme="admin"
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setModalError('');
                        setSurgeryOt(ot);
                      }}
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Schedule
                    </Button>
                  </div>

                  {ot.scheduledSurgeries?.length > 0 && (
                    <div className="mt-4 space-y-1.5 border-t border-cmd-border pt-3 text-xs">
                      <p className="font-semibold text-cmd-muted">
                        Scheduled Procedures ({ot.scheduledSurgeries.length})
                      </p>
                      {ot.scheduledSurgeries.slice(-3).map((s, idx) => (
                        <div
                          key={idx}
                          className="flex justify-between rounded-lg bg-cmd-panel px-2.5 py-1.5"
                        >
                          <span>{s.procedureName}</span>
                          <span className="font-mono text-cmd-mint">
                            {s.scheduledDate} {s.startTime}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        theme="admin"
        title="Add Operation Theatre Suite"
      >
        <form onSubmit={handleCreateOt} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              theme="admin"
              label="Code"
              required
              value={theatreCode}
              onChange={(e) => setTheatreCode(e.target.value)}
              placeholder="OT-5"
            />
            <Input
              theme="admin"
              label="Floor"
              value={floor}
              onChange={(e) => setFloor(e.target.value)}
              placeholder="3rd Floor"
            />
          </div>
          <Input
            theme="admin"
            label="Suite Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Cardiothoracic Suite 5"
          />
          <Select
            theme="admin"
            label="Department"
            placeholder="Optional..."
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            options={departments.map((d) => ({ value: d._id, label: d.name }))}
          />
          {modalError && <p className="text-xs text-red-300">{modalError}</p>}
          <div className="flex justify-end gap-2">
            <Button
              theme="admin"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              theme="admin"
              variant="primary"
              loading={submitting}
            >
              Create Suite
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(surgeryOt)}
        onClose={() => setSurgeryOt(null)}
        theme="admin"
        title={`Schedule Surgery — ${surgeryOt?.theatreCode || ''}`}
      >
        <form onSubmit={handleScheduleSurgery} className="space-y-4">
          <Input
            theme="admin"
            label="Procedure Name"
            required
            value={procedureName}
            onChange={(e) => setProcedureName(e.target.value)}
            placeholder="e.g. Arthroscopic Knee Repair"
          />
          <Select
            theme="admin"
            label="Lead Surgeon"
            required
            placeholder="Select surgeon..."
            value={surgeonId}
            onChange={(e) => setSurgeonId(e.target.value)}
            options={doctors.map((d) => ({
              value: d._id,
              label: d.user?.fullName,
            }))}
          />
          <Select
            theme="admin"
            label="Patient"
            required
            placeholder="Select patient..."
            value={patientId}
            onChange={(e) => setPatientId(e.target.value)}
            options={patients.map((p) => ({
              value: p._id,
              label: `${p.user?.fullName || p.walkInName} (${p.mrn})`,
            }))}
          />
          <div className="grid grid-cols-3 gap-2">
            <Input
              theme="admin"
              label="Date"
              type="date"
              required
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
            />
            <Input
              theme="admin"
              label="Start"
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            <Input
              theme="admin"
              label="End"
              type="time"
              required
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
          {modalError && <p className="text-xs text-red-300">{modalError}</p>}
          <div className="flex justify-end gap-2">
            <Button
              theme="admin"
              variant="outline"
              onClick={() => setSurgeryOt(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              theme="admin"
              variant="primary"
              loading={submitting}
            >
              Schedule Surgery
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
