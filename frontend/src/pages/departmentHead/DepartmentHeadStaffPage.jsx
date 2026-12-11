import React, { useCallback, useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { fetchUsers } from '../../services/usersService';
import { fetchShifts } from '../../services/operationsService';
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
  const [staff, setStaff] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, sRes] = await Promise.all([
        fetchUsers({ limit: 100 }),
        fetchShifts(),
      ]);
      setStaff(
        (uRes.data || []).filter((u) =>
          ['doctor', 'nurse', 'receptionist'].includes(u.role)
        )
      );
      setShifts(sRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load staff availability.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const activeShiftUserIds = new Set(
    shifts
      .filter((s) => ['ACTIVE', 'SCHEDULED'].includes(s.status))
      .map((s) => String(s.staffUser?._id || s.staffUser))
  );

  const columns = [
    { key: 'fullName', label: 'Clinician / Staff' },
    { key: 'email', label: 'Email' },
    {
      key: 'role',
      label: 'Role',
      render: (r) => (
        <Badge theme="admin" variant="info">
          {r.role}
        </Badge>
      ),
    },
    {
      key: 'onShift',
      label: 'Shift Availability',
      render: (r) => (
        <Badge
          theme="admin"
          variant={activeShiftUserIds.has(String(r._id)) ? 'success' : 'neutral'}
        >
          {activeShiftUserIds.has(String(r._id))
            ? 'Scheduled / Active'
            : 'Off Roster'}
        </Badge>
      ),
    },
  ];

  return (
    <Card theme="admin">
      <CardHeader>
        <Badge theme="admin" variant="default">
          <Users className="h-3.5 w-3.5" />
          Clinical Coverage
        </Badge>
        <CardTitle theme="admin" className="mt-2 text-2xl">
          Doctor &amp; Nurse Availability
        </CardTitle>
        <CardDescription theme="admin">
          Live clinician roster status cross-referenced with active shift
          assignments.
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
