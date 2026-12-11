import React, { useCallback, useEffect, useState } from 'react';
import { BedDouble, LogOut, Plus, UserPlus } from 'lucide-react';
import {
  admitPatient,
  createBed,
  dischargeAdmission,
  fetchBeds,
  updateBedStatus,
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

const TILE_COLORS = {
  AVAILABLE: 'bg-emerald-600/90 border-emerald-400/50 text-white hover:bg-emerald-500',
  OCCUPIED: 'bg-sky-600/90 border-sky-400/50 text-white hover:bg-sky-500',
  RESERVED: 'bg-violet-600/90 border-violet-400/50 text-white hover:bg-violet-500',
  CLEANING: 'bg-amber-500/90 border-amber-300/50 text-slate-950 hover:bg-amber-400',
  MAINTENANCE: 'bg-red-600/90 border-red-400/50 text-white hover:bg-red-500',
};

export function AdminBedsPage() {
  const [beds, setBeds] = useState([]);
  const [selectedBed, setSelectedBed] = useState(null);
  const [wardFilter, setWardFilter] = useState('');
  const [departments, setDepartments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Add Bed Modal
  const [bedOpen, setBedOpen] = useState(false);
  const [bedNumber, setBedNumber] = useState('');
  const [wardName, setWardName] = useState('');
  const [deptId, setDeptId] = useState('');
  const [bedType, setBedType] = useState('GENERAL');

  // Admit Modal
  const [admitOpen, setAdmitOpen] = useState(false);
  const [admitPatientId, setAdmitPatientId] = useState('');
  const [admitDoctorId, setAdmitDoctorId] = useState('');
  const [admitBedId, setAdmitBedId] = useState('');
  const [admitReason, setAdmitReason] = useState('');
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bedsRes, deptRes, docRes, patRes] = await Promise.all([
        fetchBeds(),
        fetchDepartmentsList(),
        fetchDoctors({ limit: 50 }),
        searchPatients(''),
      ]);
      const list = bedsRes.data || [];
      setBeds(list);
      setSelectedBed((prev) => {
        if (prev) {
          const updated = list.find((b) => b._id === prev._id);
          if (updated) return updated;
        }
        return list.find((b) => b.status === 'OCCUPIED') || list[0] || null;
      });
      setDepartments(deptRes.data || []);
      setDoctors(docRes.data || []);
      setPatients(patRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load bed inventory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateBed = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await createBed({ bedNumber, wardName, departmentId: deptId, bedType });
      setBedOpen(false);
      setBedNumber('');
      setWardName('');
      loadAll();
    } catch (err) {
      setModalError(err.message || 'Failed to add bed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdmit = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await admitPatient({
        patientId: admitPatientId,
        doctorId: admitDoctorId,
        bedId: admitBedId,
        reasonForAdmission: admitReason,
      });
      setAdmitOpen(false);
      setAdmitReason('');
      loadAll();
    } catch (err) {
      setModalError(err.message || 'Admission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const wards = Array.from(new Set(beds.map((b) => b.wardName)));
  const visibleBeds = wardFilter
    ? beds.filter((b) => b.wardName === wardFilter)
    : beds;
  const availableBeds = beds.filter((b) => b.status === 'AVAILABLE');

  return (
    <div className="space-y-6">
      <Card theme="admin">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="admin" variant="default">
              <BedDouble className="h-3.5 w-3.5" />
              Interactive Capacity Grid
            </Badge>
            <h2 className="mt-2 font-display text-2xl font-bold text-cmd-text sm:text-3xl">
              Bed Management
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={wardFilter}
              onChange={(e) => setWardFilter(e.target.value)}
              aria-label="Filter by ward"
              className="rounded-xl border border-cmd-border bg-cmd-bg px-3 py-2 text-xs text-cmd-text"
            >
              <option value="">All Wards ({beds.length})</option>
              {wards.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
            <Button
              theme="admin"
              variant="outline"
              size="sm"
              onClick={() => {
                setModalError('');
                setAdmitOpen(true);
              }}
            >
              <UserPlus className="h-4 w-4" />
              Admit Patient
            </Button>
            <Button
              theme="admin"
              variant="primary"
              size="sm"
              onClick={() => {
                setModalError('');
                setBedOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Bed
            </Button>
          </div>
        </div>

        {/* Status Legend matching reference */}
        <div className="mt-4 flex flex-wrap gap-4 border-t border-cmd-border pt-3 text-xs text-cmd-muted">
          {[
            { label: 'Available', dot: 'bg-emerald-500' },
            { label: 'Occupied', dot: 'bg-sky-500' },
            { label: 'Reserved', dot: 'bg-violet-500' },
            { label: 'Cleaning', dot: 'bg-amber-400' },
            { label: 'Maintenance', dot: 'bg-red-500' },
          ].map((item) => (
            <span key={item.label} className="inline-flex items-center gap-1.5">
              <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
              {item.label}
            </span>
          ))}
        </div>
      </Card>

      {loading ? (
        <LoadingState theme="admin" label="Loading bed capacity grid..." />
      ) : error ? (
        <ErrorState theme="admin" message={error} onRetry={loadAll} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Color-Coded Bed Tile Grid */}
          <Card theme="admin" className="lg:col-span-8">
            <CardHeader>
              <CardTitle theme="admin">
                {wardFilter || 'Hospital Ward Matrix'}
              </CardTitle>
              <CardDescription theme="admin">
                Click any bed tile to inspect patient details or update status.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                {visibleBeds.map((bed) => {
                  const isSelected = selectedBed?._id === bed._id;
                  return (
                    <button
                      key={bed._id}
                      type="button"
                      onClick={() => setSelectedBed(bed)}
                      className={`flex flex-col items-center justify-center rounded-xl border p-3.5 text-center transition-all ${
                        TILE_COLORS[bed.status] || TILE_COLORS.AVAILABLE
                      } ${
                        isSelected
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-cmd-bg scale-[1.03]'
                          : ''
                      }`}
                    >
                      <span className="font-mono text-sm font-bold">
                        {bed.bedNumber}
                      </span>
                      <span className="mt-1 text-[10px] font-medium opacity-90">
                        {bed.bedType}
                      </span>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Right Live Bed Inspector Panel matching reference */}
          <Card theme="admin" className="lg:col-span-4">
            {selectedBed ? (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-cmd-text">
                      Bed {selectedBed.bedNumber}
                    </h3>
                    <p className="text-xs text-cmd-muted">
                      {selectedBed.wardName} • {selectedBed.bedType}
                    </p>
                  </div>
                  <Badge
                    theme="admin"
                    variant={
                      selectedBed.status === 'AVAILABLE'
                        ? 'success'
                        : selectedBed.status === 'OCCUPIED'
                        ? 'info'
                        : selectedBed.status === 'CLEANING'
                        ? 'warning'
                        : 'danger'
                    }
                  >
                    {selectedBed.status}
                  </Badge>
                </div>

                {selectedBed.status === 'OCCUPIED' &&
                selectedBed.currentAdmission ? (
                  <div className="space-y-2.5 rounded-xl border border-cmd-border bg-cmd-bg/70 p-4 text-xs">
                    <p className="text-cmd-muted">Patient</p>
                    <p className="text-base font-semibold text-cmd-text">
                      {selectedBed.currentAdmission.patient?.user?.fullName ||
                        selectedBed.currentAdmission.patient?.walkInName}
                    </p>
                    <p className="font-mono text-cmd-mint">
                      ID: {selectedBed.currentAdmission.patient?.mrn}
                    </p>
                    <p className="text-cmd-muted">
                      Admitted:{' '}
                      {new Date(
                        selectedBed.currentAdmission.admittedAt
                      ).toLocaleDateString()}
                    </p>
                    <p className="text-cmd-text">
                      {selectedBed.currentAdmission.reasonForAdmission}
                    </p>

                    <Button
                      theme="admin"
                      variant="outline"
                      size="sm"
                      className="mt-3 w-full"
                      onClick={() =>
                        dischargeAdmission(selectedBed.currentAdmission._id, {
                          dischargeNotes: 'Discharged from Bed Inspector',
                        }).then(loadAll)
                      }
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Discharge Patient
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3 rounded-xl border border-cmd-border bg-cmd-bg/60 p-4 text-xs">
                    <p className="text-cmd-muted">
                      No patient currently assigned to this bed.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {selectedBed.status === 'AVAILABLE' && (
                        <Button
                          theme="admin"
                          size="sm"
                          variant="primary"
                          onClick={() => {
                            setAdmitBedId(selectedBed._id);
                            setModalError('');
                            setAdmitOpen(true);
                          }}
                        >
                          Admit Here
                        </Button>
                      )}
                      {selectedBed.status !== 'AVAILABLE' && (
                        <Button
                          theme="admin"
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            updateBedStatus(selectedBed._id, {
                              status: 'AVAILABLE',
                            }).then(loadAll)
                          }
                        >
                          Mark Available
                        </Button>
                      )}
                      {selectedBed.status !== 'MAINTENANCE' && (
                        <Button
                          theme="admin"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            updateBedStatus(selectedBed._id, {
                              status: 'MAINTENANCE',
                            }).then(loadAll)
                          }
                        >
                          Maintenance
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-cmd-muted">Select a bed tile.</p>
            )}
          </Card>
        </div>
      )}

      {/* Modals */}
      <Modal
        isOpen={bedOpen}
        onClose={() => setBedOpen(false)}
        theme="admin"
        title="Add Hospital Bed"
      >
        <form onSubmit={handleCreateBed} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              theme="admin"
              label="Bed Number"
              required
              value={bedNumber}
              onChange={(e) => setBedNumber(e.target.value)}
              placeholder="e.g. ICU-105"
            />
            <Select
              theme="admin"
              label="Bed Type"
              value={bedType}
              onChange={(e) => setBedType(e.target.value)}
              options={[
                'GENERAL',
                'ICU',
                'CCU',
                'STEP_DOWN',
                'ISOLATION',
                'PEDIATRIC',
              ].map((t) => ({ value: t, label: t }))}
            />
          </div>
          <Input
            theme="admin"
            label="Ward Name"
            required
            value={wardName}
            onChange={(e) => setWardName(e.target.value)}
            placeholder="e.g. Surgical ICU"
          />
          <Select
            theme="admin"
            label="Department"
            required
            placeholder="Select department..."
            value={deptId}
            onChange={(e) => setDeptId(e.target.value)}
            options={departments.map((d) => ({ value: d._id, label: d.name }))}
          />
          {modalError && <p className="text-xs text-red-300">{modalError}</p>}
          <div className="flex justify-end gap-2">
            <Button
              theme="admin"
              variant="outline"
              onClick={() => setBedOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              theme="admin"
              variant="primary"
              loading={submitting}
            >
              Save Bed
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={admitOpen}
        onClose={() => setAdmitOpen(false)}
        theme="admin"
        title="Admit Inpatient"
      >
        <form onSubmit={handleAdmit} className="space-y-4">
          <Select
            theme="admin"
            label="Patient"
            required
            placeholder="Select patient..."
            value={admitPatientId}
            onChange={(e) => setAdmitPatientId(e.target.value)}
            options={patients.map((p) => ({
              value: p._id,
              label: `${p.user?.fullName || p.walkInName} (${p.mrn})`,
            }))}
          />
          <Select
            theme="admin"
            label="Admitting Doctor"
            required
            placeholder="Select doctor..."
            value={admitDoctorId}
            onChange={(e) => setAdmitDoctorId(e.target.value)}
            options={doctors.map((d) => ({
              value: d._id,
              label: d.user?.fullName,
            }))}
          />
          <Select
            theme="admin"
            label="Available Bed"
            required
            placeholder="Select available bed..."
            value={admitBedId}
            onChange={(e) => setAdmitBedId(e.target.value)}
            options={availableBeds.map((b) => ({
              value: b._id,
              label: `${b.bedNumber} — ${b.wardName} (${b.bedType})`,
            }))}
          />
          <Input
            theme="admin"
            label="Reason for Admission"
            required
            value={admitReason}
            onChange={(e) => setAdmitReason(e.target.value)}
            placeholder="e.g. Post-operative telemetry"
          />
          {modalError && <p className="text-xs text-red-300">{modalError}</p>}
          <div className="flex justify-end gap-2">
            <Button
              theme="admin"
              variant="outline"
              onClick={() => setAdmitOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              theme="admin"
              variant="primary"
              loading={submitting}
            >
              Confirm Admission
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
