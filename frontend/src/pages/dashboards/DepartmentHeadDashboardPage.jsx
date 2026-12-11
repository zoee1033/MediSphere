import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Users, UserCog, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchUsers } from '../../services/usersService';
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

  const [staffRows, setStaffRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchUsers({ limit: 50, search: search || undefined });
      setStaffRows(
        (res.data || []).filter((u) =>
          ['doctor', 'nurse', 'receptionist', 'department_head'].includes(
            u.role
          )
        )
      );
    } catch (err) {
      setError(err.message || 'Unable to load hospital staff directory.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const columns = [
    { key: 'fullName', label: 'Staff Member' },
    { key: 'email', label: 'Email' },
    {
      key: 'role',
      label: 'Role',
      render: (row) => (
        <Badge theme="admin" variant="info">
          {row.role}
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

  return (
    <div className="space-y-6">
      <Card theme="admin">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Badge theme="admin" variant="default">
              Department Head Operations
            </Badge>
            <h2 className="mt-3 font-display text-3xl font-bold text-cmd-text">
              {user?.fullName} — {profile?.department?.name || 'Department Lead'}
            </h2>
            <p className="mt-1 text-sm text-cmd-muted">
              {profile?.designation || 'Chief of Department'} • Employee ID:{' '}
              <span className="font-mono text-cmd-mint">
                {profile?.employeeId || '—'}
              </span>
            </p>
          </div>
          <Button
            theme="admin"
            variant="outline"
            onClick={() => navigate('/profile')}
          >
            <UserCog className="h-4 w-4" />
            Profile &amp; Security
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          theme="admin"
          label="Assigned Department"
          value={profile?.department?.name || 'Unassigned'}
          subtext={profile?.department?.floor || 'Department location'}
          icon={Building2}
        />
        <StatCard
          theme="admin"
          label="Directory Staff Count"
          value={loading ? '...' : staffRows.length}
          subtext="Live count from MongoDB User collection"
          icon={Users}
        />
        <StatCard
          theme="admin"
          label="RBAC Permissions"
          value={permissions.length}
          subtext="Verified department-lead scopes"
          icon={ShieldCheck}
        />
      </div>

      <Card theme="admin">
        <CardHeader>
          <CardTitle theme="admin">Clinical &amp; Front-Desk Directory</CardTitle>
          <CardDescription theme="admin">
            Live clinical personnel overview fetched from MongoDB.
          </CardDescription>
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
            searchPlaceholder="Filter clinical staff..."
          />
        </CardContent>
      </Card>

      <PermissionsCard permissions={permissions} theme="admin" />
    </div>
  );
}
