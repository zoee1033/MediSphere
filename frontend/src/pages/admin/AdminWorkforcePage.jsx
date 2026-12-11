import React, { useCallback, useEffect, useState } from 'react';
import { Plus, Users } from 'lucide-react';
import {
  createShift,
  fetchShifts,
  updateShiftStatus,
} from '../../services/operationsService';
import { fetchUsers } from '../../services/usersService';
import { fetchDepartmentsList } from '../../services/appointmentsService';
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

function getTodayDateStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
}

export function AdminWorkforcePage() {
  const [shifts, setShifts] = useState([]);
  const [staffUsers, setStaffUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [staffUserId, setStaffUserId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [shiftDate, setShiftDate] = useState(getTodayDateStr());
  const [shiftType, setShiftType] = useState('MORNING');
  const [assignedWard, setAssignedWard] = useState('');
  const [modalError, setModalError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [shRes, uRes, dRes] = await Promise.all([
        fetchShifts(),
        fetchUsers({ limit: 100 }),
        fetchDepartmentsList(),
      ]);
      setShifts(shRes.data || []);
      setStaffUsers(
        (uRes.data || []).filter((u) => u.role !== 'patient' && u.isActive)
      );
      setDepartments(dRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load workforce shifts.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAssignShift = async (e) => {
    e.preventDefault();
    setModalError('');
    setSubmitting(true);
    try {
      await createShift({
        staffUserId,
        departmentId,
        shiftDate,
        shiftType,
        assignedWard,
      });
      setCreateOpen(false);
      setAssignedWard('');
      loadData();
    } catch (err) {
      setModalError(err.message || 'Failed to assign shift.');
    } finally {
      setSubmitting(false);
    }
  };

  // Department x Shift Type Coverage Matrix matching reference dot indicator grid
  const coverageMatrix = departments.map((dept) => {
    const deptShifts = shifts.filter(
      (s) => String(s.department?._id || s.department) === String(dept._id)
    );
    const countType = (type) =>
      deptShifts.filter(
        (s) =>
          s.shiftType === type && ['SCHEDULED', 'ACTIVE'].includes(s.status)
      ).length;

    return {
      _id: dept._id,
      name: dept.name,
      morning: countType('MORNING'),
      evening: countType('EVENING'),
      night: countType('NIGHT'),
    };
  });

  const renderStatusDot = (count) => {
    const tone =
      count >= 2
        ? 'bg-emerald-400'
        : count === 1
        ? 'bg-amber-400'
        : 'bg-red-500';
    return (
      <span
        className="inline-flex items-center gap-1.5 font-mono text-xs"
        title={`${count} assigned`}
      >
        <span className={`h-2.5 w-2.5 rounded-full ${tone}`} />
        {count}
      </span>
    );
  };

  const columns = [
    {
      key: 'shiftDate',
      label: 'Date',
      render: (row) => (
        <span className="font-mono text-xs text-cmd-mint">{row.shiftDate}</span>
      ),
    },
    {
      key: 'staffUser',
      label: 'Staff Member',
      render: (row) => (
        <div>
          <p className="font-medium">{row.staffUser?.fullName}</p>
          <p className="text-xs text-cmd-muted">{row.staffUser?.role}</p>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department & Ward',
      render: (row) => (
        <div>
          <p className="text-sm">{row.department?.name}</p>
          <p className="text-xs text-cmd-muted">{row.assignedWard || 'Main'}</p>
        </div>
      ),
    },
    {
      key: 'shiftType',
      label: 'Shift Window',
      render: (row) => (
        <span className="font-mono text-xs">
          {row.shiftType} ({row.startTime}-{row.endTime})
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge
          theme="admin"
          variant={
            row.status === 'ACTIVE'
              ? 'success'
              : row.status === 'SCHEDULED'
              ? 'info'
              : row.status === 'ABSENT'
              ? 'danger'
              : 'neutral'
          }
        >
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Controls',
      render: (row) => (
        <div className="flex gap-1.5">
          {row.status === 'SCHEDULED' && (
            <Button
              theme="admin"
              size="sm"
              variant="secondary"
              onClick={() =>
                updateShiftStatus(row._id, { status: 'ACTIVE' }).then(loadData)
              }
            >
              Start
            </Button>
          )}
          {row.status === 'ACTIVE' && (
            <Button
              theme="admin"
              size="sm"
              variant="outline"
              onClick={() =>
                updateShiftStatus(row._id, { status: 'COMPLETED' }).then(
                  loadData
                )
              }
            >
              Complete
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Department Shift Coverage Dot Matrix matching reference */}
      <Card theme="admin">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="admin" variant="default">
              <Users className="h-3.5 w-3.5" />
              Workforce Overview
            </Badge>
            <CardTitle theme="admin" className="mt-2 text-2xl">
              Staff Allocation &amp; Shift Coverage Matrix
            </CardTitle>
            <CardDescription theme="admin">
              Real-time shift coverage per department across Morning, Evening,
              and Night rotations.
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
            Assign Shift
          </Button>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-2xl border border-cmd-border bg-cmd-bg/60">
            <table className="min-w-full divide-y divide-cmd-border text-left text-xs">
              <thead className="bg-cmd-bg text-cmd-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Department</th>
                  <th className="px-4 py-3 font-semibold">Morning</th>
                  <th className="px-4 py-3 font-semibold">Evening</th>
                  <th className="px-4 py-3 font-semibold">Night</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cmd-border/60">
                {coverageMatrix.map((row) => (
                  <tr key={row._id}>
                    <td className="px-4 py-3 font-medium text-cmd-text">
                      {row.name}
                    </td>
                    <td className="px-4 py-3">{renderStatusDot(row.morning)}</td>
                    <td className="px-4 py-3">{renderStatusDot(row.evening)}</td>
                    <td className="px-4 py-3">{renderStatusDot(row.night)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-cmd-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Available (2+)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Limited (1)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              Shortage (0)
            </span>
          </div>
        </CardContent>
      </Card>

      <Card theme="admin">
        <CardHeader>
          <CardTitle theme="admin">Assigned Shift Roster</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            theme="admin"
            keyField="_id"
            columns={columns}
            data={shifts}
            loading={loading}
            error={error}
            onRetry={loadData}
          />
        </CardContent>
      </Card>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        theme="admin"
        title="Assign Clinical Shift"
      >
        <form onSubmit={handleAssignShift} className="space-y-4">
          <Select
            theme="admin"
            label="Staff Member"
            required
            placeholder="Select staff..."
            value={staffUserId}
            onChange={(e) => setStaffUserId(e.target.value)}
            options={staffUsers.map((u) => ({
              value: u._id,
              label: `${u.fullName} (${u.role})`,
            }))}
          />
          <Select
            theme="admin"
            label="Department"
            required
            placeholder="Select department..."
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            options={departments.map((d) => ({ value: d._id, label: d.name }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              theme="admin"
              label="Date"
              type="date"
              required
              value={shiftDate}
              onChange={(e) => setShiftDate(e.target.value)}
            />
            <Select
              theme="admin"
              label="Shift"
              value={shiftType}
              onChange={(e) => setShiftType(e.target.value)}
              options={[
                { value: 'MORNING', label: 'Morning (07:00-15:00)' },
                { value: 'EVENING', label: 'Evening (15:00-23:00)' },
                { value: 'NIGHT', label: 'Night (23:00-07:00)' },
              ]}
            />
          </div>
          <Input
            theme="admin"
            label="Assigned Ward / Station"
            value={assignedWard}
            onChange={(e) => setAssignedWard(e.target.value)}
            placeholder="e.g. Cardiac Step-Down Ward 3B"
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
              Save Shift
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
