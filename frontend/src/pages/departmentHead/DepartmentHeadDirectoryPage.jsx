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

export function DepartmentHeadDirectoryPage() {
  const [department, setDepartment] = useState(null);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDepartmentStaffDirectory({
        search: search || undefined,
        role: roleFilter || undefined,
        isActive: statusFilter === '' ? undefined : statusFilter,
      });
      setDepartment(res.data?.department || null);
      setStaff(res.data?.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load department staff directory.');
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const columns = [
    { key: 'fullName', label: 'Full Name' },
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
      key: 'registrationNumber',
      label: 'Reg. Number',
      render: (r) => (
        <span className="font-mono text-xs">{r.registrationNumber || '—'}</span>
      ),
    },
    {
      key: 'qualifications',
      label: 'Qualifications',
      render: (r) => (
        <span className="text-xs text-cmd-muted">
          {(r.qualifications || []).join(', ') || '—'}
        </span>
      ),
    },
    {
      key: 'details',
      label: 'Specialty / Ward',
      render: (r) =>
        r.role === 'doctor'
          ? `${r.specialization || '—'} (${r.roomNumber || 'OPD'})`
          : `${r.assignedWard || r.designation || 'Ward'} • ${r.shiftPreference}`,
    },
    { key: 'phone', label: 'Phone' },
    {
      key: 'isActive',
      label: 'Status',
      render: (r) => (
        <Badge theme="admin" variant={r.isActive ? 'success' : 'danger'}>
          {r.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
  ];

  return (
    <Card theme="admin">
      <CardHeader>
        <Badge theme="admin" variant="default">
          <Users className="h-3.5 w-3.5" />
          {department ? `${department.name} (${department.code})` : 'Department Directory'}
        </Badge>
        <CardTitle theme="admin" className="mt-2 text-2xl">
          Department Staff Directory
        </CardTitle>
        <CardDescription theme="admin">
          Complete roster of doctors and nurses assigned to{' '}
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
          onRetry={loadDirectory}
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search name, Employee ID, registration #, ward..."
          filterSlot={
            <div className="flex flex-wrap gap-2">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label="Filter by role"
                className="rounded-xl border border-cmd-border bg-cmd-bg px-3 py-2 text-xs text-cmd-text focus:border-cmd-mint focus:outline-none"
              >
                <option value="">Doctors &amp; Nurses</option>
                <option value="doctor">Doctors Only</option>
                <option value="nurse">Nurses Only</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="rounded-xl border border-cmd-border bg-cmd-bg px-3 py-2 text-xs text-cmd-text focus:border-cmd-mint focus:outline-none"
              >
                <option value="">All Statuses</option>
                <option value="true">Active</option>
                <option value="false">Inactive</option>
              </select>
            </div>
          }
        />
      </CardContent>
    </Card>
  );
}
