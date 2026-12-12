import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, Power, RefreshCw, ShieldAlert } from 'lucide-react';
import {
  fetchDepartmentStaffDirectory,
  resetDepartmentStaffCredentials,
  updateDepartmentStaffStatus,
} from '../../services/departmentStaffService';
import { CredentialConfirmationModal } from '../../components/departmentHead/CredentialConfirmationModal';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  DataTable,
} from '../../components/ui';

export function DepartmentHeadCredentialsPage() {
  const [department, setDepartment] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [onboardingFilter, setOnboardingFilter] = useState('');

  const [resetTarget, setResetTarget] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [issuedCredentials, setIssuedCredentials] = useState(null);

  const loadCredentials = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDepartmentStaffDirectory({
        search: search || undefined,
        onboardingStatus: onboardingFilter || undefined,
      });
      setDepartment(res.data?.department || null);
      setRows(res.data?.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load staff credentials.');
    } finally {
      setLoading(false);
    }
  }, [search, onboardingFilter]);

  useEffect(() => {
    loadCredentials();
  }, [loadCredentials]);

  const handleConfirmReset = async () => {
    if (!resetTarget) return;
    setActionLoading(true);
    try {
      const res = await resetDepartmentStaffCredentials(resetTarget._id);
      setResetTarget(null);
      setIssuedCredentials(res.data?.initialCredentials || null);
      loadCredentials();
    } catch (err) {
      setError(err.message || 'Unable to reset credentials.');
      setResetTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmStatus = async () => {
    if (!statusTarget) return;
    setActionLoading(true);
    try {
      await updateDepartmentStaffStatus(statusTarget._id, {
        isActive: !statusTarget.isActive,
        reason: 'Status updated from Staff Credentials',
      });
      setStatusTarget(null);
      loadCredentials();
    } catch (err) {
      setError(err.message || 'Unable to update staff status.');
      setStatusTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const columns = [
    { key: 'fullName', label: 'Staff Member' },
    {
      key: 'role',
      label: 'Role',
      render: (r) => (
        <Badge theme="admin" variant={r.role === 'doctor' ? 'info' : 'default'}>
          {r.role}
        </Badge>
      ),
    },
    { key: 'email', label: 'Login Email' },
    {
      key: 'onboardingStatus',
      label: 'Onboarding Status',
      render: (r) => (
        <div className="flex flex-col gap-0.5">
          <Badge
            theme="admin"
            variant={
              r.isCredentialExpired
                ? 'danger'
                : r.onboardingStatus === 'PENDING'
                ? 'warning'
                : 'success'
            }
          >
            {r.isCredentialExpired
              ? 'Temp Credential Expired'
              : r.onboardingStatus === 'PENDING'
              ? 'Pending First Login'
              : 'Completed'}
          </Badge>
          {r.mustChangePassword && r.tempCredentialExpiresAt && (
            <span className="text-[10px] text-cmd-muted">
              Exp: {new Date(r.tempCredentialExpiresAt).toLocaleDateString('en-IN')}
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'isActive',
      label: 'Account Status',
      render: (r) => (
        <Badge theme="admin" variant={r.isActive ? 'success' : 'danger'}>
          {r.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Credential Controls',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            theme="admin"
            size="sm"
            variant="outline"
            onClick={() => setResetTarget(r)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {r.onboardingStatus === 'PENDING'
              ? 'Reissue Setup Key'
              : 'Reset Credentials'}
          </Button>
          <Button
            theme="admin"
            size="sm"
            variant={r.isActive ? 'outline' : 'secondary'}
            onClick={() => setStatusTarget(r)}
          >
            <Power className="h-3.5 w-3.5" />
            {r.isActive ? 'Deactivate' : 'Reactivate'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="admin">
        <CardHeader>
          <Badge theme="admin" variant="default">
            <KeyRound className="h-3.5 w-3.5" />
            {department ? `${department.name} (${department.code})` : 'Credential Security'}
          </Badge>
          <CardTitle theme="admin" className="mt-2 text-2xl">
            Staff Credentials Management
          </CardTitle>
          <CardDescription theme="admin">
            Monitor onboarding progress, reissue expired setup keys, or reset
            access securely. Existing passwords are never stored or viewable.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-cmd-border bg-cmd-bg/60 p-3 text-xs text-cmd-muted">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-cmd-mint" />
            <span>
              Passwords are protected with one-way bcrypt hashing. Issuing a new
              temporary credential immediately invalidates prior credentials and
              enforces a password change upon next login.
            </span>
          </div>

          <DataTable
            theme="admin"
            keyField="_id"
            columns={columns}
            data={rows}
            loading={loading}
            error={error}
            onRetry={loadCredentials}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search staff member or email..."
            filterSlot={
              <select
                value={onboardingFilter}
                onChange={(e) => setOnboardingFilter(e.target.value)}
                aria-label="Filter by onboarding status"
                className="rounded-xl border border-cmd-border bg-cmd-bg px-3 py-2 text-xs text-cmd-text focus:border-cmd-mint focus:outline-none"
              >
                <option value="">All Onboarding States</option>
                <option value="PENDING">Pending Setup</option>
                <option value="COMPLETED">Completed</option>
              </select>
            }
          />
        </CardContent>
      </Card>

      <CredentialConfirmationModal
        isOpen={Boolean(issuedCredentials)}
        onClose={() => setIssuedCredentials(null)}
        credentials={issuedCredentials}
        mode="reset"
      />

      <ConfirmDialog
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        onConfirm={handleConfirmReset}
        theme="admin"
        loading={actionLoading}
        title="Reset Staff Login Credentials?"
        message={`Generate a new one-time temporary password for ${resetTarget?.fullName} (${resetTarget?.email})? Any previous password will stop working immediately.`}
        confirmLabel="Issue New Temporary Password"
      />

      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleConfirmStatus}
        theme="admin"
        loading={actionLoading}
        variant={statusTarget?.isActive ? 'danger' : 'primary'}
        title={
          statusTarget?.isActive
            ? 'Deactivate Staff Account?'
            : 'Reactivate Staff Account?'
        }
        message={`Confirm ${
          statusTarget?.isActive ? 'deactivating' : 'reactivating'
        } ${statusTarget?.fullName} (${statusTarget?.email}).`}
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Reactivate'}
      />
    </div>
  );
}
