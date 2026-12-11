import React, { useCallback, useEffect, useState } from 'react';
import { BedDouble, RefreshCw } from 'lucide-react';
import { fetchBeds, updateBedStatus } from '../../services/operationsService';
import { getSocket } from '../../services/socketService';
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

const BED_BADGE_MAP = {
  AVAILABLE: 'success',
  OCCUPIED: 'info',
  CLEANING: 'warning',
  MAINTENANCE: 'danger',
  RESERVED: 'neutral',
};

export function NurseBedsPage() {
  const [beds, setBeds] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const loadBeds = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBeds(
        statusFilter ? { status: statusFilter } : {}
      );
      setBeds(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load ward beds.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadBeds();
    const socket = getSocket();
    const refresh = () => loadBeds();
    socket.on('operations:updated', refresh);
    return () => socket.off('operations:updated', refresh);
  }, [loadBeds]);

  const handleStatusChange = async (bedId, nextStatus) => {
    setBusyId(bedId);
    setError(null);
    try {
      await updateBedStatus(bedId, { status: nextStatus });
      loadBeds();
    } catch (err) {
      setError(err.message || 'Unable to update bed status.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card theme="patient">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="patient" variant="default">
              <BedDouble className="h-3.5 w-3.5" />
              Ward &amp; Bed Readiness
            </Badge>
            <CardTitle theme="patient" className="mt-2 text-2xl">
              Hospital Wards &amp; Bed Status
            </CardTitle>
            <CardDescription theme="patient">
              Monitor occupied beds, mark cleaned beds ready for admission, or
              flag maintenance.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter beds by status"
              className="rounded-xl border border-sage-border bg-white px-3 py-2 text-xs text-ink"
            >
              <option value="">All Statuses</option>
              {['AVAILABLE', 'OCCUPIED', 'CLEANING', 'MAINTENANCE'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <Button variant="outline" size="sm" onClick={loadBeds}>
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          {loading ? (
            <LoadingState theme="patient" label="Loading ward beds..." />
          ) : error ? (
            <ErrorState theme="patient" message={error} onRetry={loadBeds} />
          ) : beds.length === 0 ? (
            <EmptyState
              theme="patient"
              icon={BedDouble}
              title="No matching beds"
              description="Adjust your bed status filter to inspect other wards."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {beds.map((bed) => {
                const patientName =
                  bed.currentAdmission?.patient?.user?.fullName ||
                  bed.currentAdmission?.patient?.walkInName;
                return (
                  <div
                    key={bed._id}
                    className="flex flex-col justify-between rounded-2xl border border-sage-border bg-cream-soft/60 p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono text-sm font-bold text-forest-dark">
                            {bed.bedNumber}
                          </span>
                          <p className="text-xs font-medium text-forest">
                            {bed.wardName}
                          </p>
                        </div>
                        <Badge
                          theme="patient"
                          variant={BED_BADGE_MAP[bed.status] || 'neutral'}
                        >
                          {bed.status}
                        </Badge>
                      </div>

                      <p className="mt-2 text-xs text-ink-muted">
                        {bed.department?.name} • {bed.bedType} • {bed.floor}
                      </p>

                      {bed.status === 'OCCUPIED' && bed.currentAdmission && (
                        <div className="mt-3 rounded-xl border border-sage bg-white p-3 text-xs">
                          <p className="font-semibold text-forest-dark">
                            {patientName} ({bed.currentAdmission.patient?.mrn})
                          </p>
                          <p className="mt-0.5 text-ink-muted">
                            {bed.currentAdmission.reasonForAdmission}
                          </p>
                        </div>
                      )}
                    </div>

                    {bed.status !== 'OCCUPIED' && (
                      <div className="mt-4 flex flex-wrap gap-1.5 border-t border-sage pt-3">
                        {bed.status !== 'AVAILABLE' && (
                          <Button
                            size="sm"
                            variant="primary"
                            loading={busyId === bed._id}
                            onClick={() =>
                              handleStatusChange(bed._id, 'AVAILABLE')
                            }
                          >
                            Mark Available
                          </Button>
                        )}
                        {bed.status !== 'CLEANING' && (
                          <Button
                            size="sm"
                            variant="outline"
                            loading={busyId === bed._id}
                            onClick={() =>
                              handleStatusChange(bed._id, 'CLEANING')
                            }
                          >
                            Cleaning
                          </Button>
                        )}
                        {bed.status !== 'MAINTENANCE' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            loading={busyId === bed._id}
                            onClick={() =>
                              handleStatusChange(bed._id, 'MAINTENANCE')
                            }
                          >
                            Maintenance
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
