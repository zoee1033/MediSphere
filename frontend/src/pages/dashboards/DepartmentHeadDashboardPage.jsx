import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  KeyRound,
  Stethoscope,
  UserCog,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchDepartmentStaffDirectory } from '../../services/departmentStaffService';
import { PermissionsCard } from '../../components/auth/PermissionsCard';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  StatCard,
} from '../../components/ui';

export function DepartmentHeadDashboardPage() {
  const { user, profile, permissions } = useAuth();
  const navigate = useNavigate();

  const [department, setDepartment] = useState(profile?.department || null);
  const [stats, setStats] = useState(null);
  const [staffRows, setStaffRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDepartmentStaffDirectory({
        search: search || undefined,
      });
      setDepartment(res.data?.department || profile?.department || null);
      setStats(res.data?.stats || null);
      setStaffRows(res.data?.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load department staff overview.');
    } finally {
      setLoading(false);
    }
  }, [search, profile?.department]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const columns = [
    { key: 'fullName', label: 'Staff Member' },
    {
      key: 'employeeId',
      label: 'Employee ID',
      render: (row) => (
        <span className="font-mono text-xs text-cmd-mint">
          {row.employeeId || '—'}
        </span>
      ),
    },
    {
      key: 'role',
      label: 'Role',
      render: (row) => (
        <Badge theme="admin" variant={row.role === 'doctor' ? 'info' : 'default'}>
          {row.role}
        </Badge>
      ),
    },
    {
      key: 'specialtyOrWard',
      label: 'Specialty / Ward',
      render: (row) =>
        row.role === 'doctor'
          ? row.specialization || '—'
          : row.assignedWard || row.designation || '—',
    },
    {
      key: 'onboardingStatus',
      label: 'Onboarding',
      render: (row) => (
        <Badge
          theme="admin"
          variant={row.onboardingStatus === 'PENDING' ? 'warning' : 'success'}
        >
          {row.onboardingStatus === 'PENDING' ? 'Pending Setup' : 'Completed'}
        </Badge>
      ),
    },
    {
      key: 'isActive',
      label: 'Account Status',
      render: (row) => (
        <Badge theme="admin" variant={row.isActive ? 'success' : 'danger'}>
          {row.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
  ];

  const activeDept = department || profile?.department;

  return (
    <div className="space-y-6">
      <Card theme="admin">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <Badge theme="admin" variant="default">
              <Building2 className="h-3.5 w-3.5" />
              My Department • {activeDept?.code || 'HOD'}
            </Badge>
            <h2 className="mt-3 font-display text-3xl font-bold text-cmd-text">
              {user?.fullName} — {activeDept?.name || 'Unassigned Department'}
            </h2>
            <p className="mt-1 text-sm text-cmd-muted">
              {profile?.designation || 'Head of Department'} •{' '}
              {activeDept?.floor || 'Location pending'} • Employee ID:{' '}
              <span className="font-mono text-cmd-mint">
                {profile?.employeeId || '—'}
              </span>
            </p>
            {activeDept?.description && (
              <p className="mt-1 text-xs text-cmd-muted">{activeDept.description}</p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              theme="admin"
              variant="primary"
              onClick={() => navigate('/department-head/doctors')}
            >
              <UserPlus className="h-4 w-4" />
              Add Doctor
            </Button>
            <Button
              theme="admin"
              variant="secondary"
              onClick={() => navigate('/department-head/nurses')}
            >
              <UserPlus className="h-4 w-4" />
              Add Nurse
            </Button>
            <Button
              theme="admin"
              variant="outline"
              onClick={() => navigate('/department-head/credentials')}
            >
              <KeyRound className="h-4 w-4" />
              Credentials
            </Button>
            <Button
              theme="admin"
              variant="outline"
              onClick={() => navigate('/profile')}
            >
              <UserCog className="h-4 w-4" />
              Profile
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          theme="admin"
          label="Total Doctors"
          value={loading ? '...' : stats?.totalDoctors ?? 0}
          subtext={`${stats?.availableDoctors ?? 0} open for booking`}
          icon={Stethoscope}
        />
        <StatCard
          theme="admin"
          label="Total Nurses"
          value={loading ? '...' : stats?.totalNurses ?? 0}
          subtext={`${stats?.nursesOnRoster ?? 0} scheduled today`}
          icon={Users}
        />
        <StatCard
          theme="admin"
          label="Active Staff"
          value={loading ? '...' : stats?.activeStaff ?? 0}
          subtext="Enabled logins in department"
          icon={CheckCircle2}
        />
        <StatCard
          theme="admin"
          label="Inactive Staff"
          value={loading ? '...' : stats?.inactiveStaff ?? 0}
          subtext="Suspended / deactivated accounts"
          icon={UserX}
        />
        <StatCard
          theme="admin"
          label="Pending Onboarding"
          value={loading ? '...' : stats?.pendingOnboarding ?? 0}
          subtext="Awaiting first-login password change"
          icon={KeyRound}
        />
      </div>

      <Card theme="admin">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle theme="admin">
              {activeDept?.name || 'Department'} Doctors &amp; Nurses
            </CardTitle>
            <CardDescription theme="admin">
              Scoped strictly to your assigned department from MongoDB.
            </CardDescription>
          </div>
          <Button
            theme="admin"
            variant="outline"
            size="sm"
            onClick={() => navigate('/department-head/directory')}
          >
            Open Full Directory
          </Button>
        </CardHeader>
        <CardContent>
          <DataTable
            theme="admin"
            keyField="_id"
            columns={columns}
            data={staffRows}
            loading={loading}
            error={error}
            onRetry={loadDirectory}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Filter department doctors and nurses..."
          />
        </CardContent>
      </Card>

      <PermissionsCard permissions={permissions} theme="admin" />
    </div>
  );
}
