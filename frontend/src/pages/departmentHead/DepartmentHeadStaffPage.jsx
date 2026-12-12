import React, { useCallback, useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { fetchDepartmentStaffDirectory } from '../../services/departmentStaffService';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
} from '../../components/ui';

export function DepartmentHeadStaffPage() {
  const [department, setDepartment] = useState(null);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDepartmentStaffDirectory();
      setDepartment(res.data?.department || null);
      setStaff(res.data?.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load department staff availability.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const columns = [
    { key: 'fullName', label: 'Clinician / Nurse' },
    {
      key: 'employeeId',
      label: 'Employee ID',
      render: (r) => (
        <span className="font-mono text-xs text-cmd-mint">{r.employeeId}</span>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      render: (r) => (
        <Badge theme="admin" variant={r.role === 'doctor' ? 'info' : 'default'}>
          {r.role}
        </Badge>
      ),
    },
    {
      key: 'availability',
      label: 'Clinical / Shift Availability',
      render: (r) => {
        if (!r.isActive) {
          return (
            <Badge theme="admin" variant="danger">
              Account Inactive
            </Badge>
          );
        }
        if (r.activeShift) {
          return (
            <Badge theme="admin" variant="success">
              {r.activeShift.shiftType} ({r.activeShift.startTime}–{r.activeShift.endTime})
            </Badge>
          );
        }
        if (r.role === 'doctor') {
          return (
            <Badge
              theme="admin"
              variant={r.isAvailableForBooking ? 'success' : 'warning'}
            >
              {r.isAvailableForBooking
                ? `Booking Open (${r.workingDaysCount || 6}d/wk)`
                : 'Booking Paused'}
            </Badge>
          );
        }
        return (
          <Badge theme="admin" variant="neutral">
            Prefers {r.shiftPreference || 'ROTATIONAL'}
          </Badge>
        );
      },
    },
  ];

  return (
    <Card theme="admin">
      <CardHeader>
        <Badge theme="admin" variant="default">
          <Users className="h-3.5 w-3.5" />
          {department ? `${department.name} Coverage` : 'Clinical Coverage'}
        </Badge>
        <CardTitle theme="admin" className="mt-2 text-2xl">
          Doctor &amp; Nurse Availability
        </CardTitle>
        <CardDescription theme="admin">
          Live shift and booking availability strictly for{' '}
          {department?.name || 'your department'}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable
          theme="admin"
          keyField="_id"
          columns={columns}
          data={staff}
          loading={loading}
          error={error}
          onRetry={loadStaff}
        />
      </CardContent>
    </Card>
  );
}
