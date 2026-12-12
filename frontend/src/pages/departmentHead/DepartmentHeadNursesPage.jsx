import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { HeartPulse, KeyRound, Plus, Power } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchDepartmentStaffDirectory,
  onboardDepartmentNurse,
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
  Input,
  Modal,
  Select,
} from '../../components/ui';

const addNurseSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required'),
  phone: z.string().trim().min(6, 'Phone number is required').max(30),
  registrationNumber: z.string().trim().max(60).optional().default(''),
  qualifications: z.string().trim().min(2, 'Qualification is required'),
  yearsOfExperience: z.coerce.number().min(0).max(70),
  designation: z.string().trim().max(120).optional().default('Registered Nurse'),
  assignedWard: z.string().trim().max(80).optional().default(''),
  shiftPreference: z.enum(['MORNING', 'EVENING', 'NIGHT', 'ROTATIONAL']),
  createInitialShift: z.boolean().optional().default(true),
});

export function DepartmentHeadNursesPage() {
  const { profile } = useAuth();
  const [department, setDepartment] = useState(profile?.department || null);
  const [nextNurseId, setNextNurseId] = useState('MS-NUR-001');
  const [nurses, setNurses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [issuedCredentials, setIssuedCredentials] = useState(null);
  const [credentialModalMode, setCredentialModalMode] = useState('onboard');

  const [resetTarget, setResetTarget] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(addNurseSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      registrationNumber: '',
      qualifications: 'B.Sc. Nursing, RN',
      yearsOfExperience: 3,
      designation: 'Registered Nurse',
      assignedWard: '',
      shiftPreference: 'MORNING',
      createInitialShift: true,
    },
  });

  const loadNurses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDepartmentStaffDirectory({
        role: 'nurse',
        search: search || undefined,
      });
      setDepartment(res.data?.department || profile?.department || null);
      if (res.data?.nextEmployeeIds?.nurse) {
        setNextNurseId(res.data.nextEmployeeIds.nurse);
      }
      setNurses(res.data?.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load department nurses.');
    } finally {
      setLoading(false);
    }
  }, [search, profile?.department]);

  useEffect(() => {
    loadNurses();
  }, [loadNurses]);

  const onCreateNurse = async (values) => {
    setSubmitError('');
    try {
      const res = await onboardDepartmentNurse({
        ...values,
        departmentId: department?._id || profile?.department?._id || undefined,
      });
      setAddOpen(false);
      reset();
      setCredentialModalMode('onboard');
      setIssuedCredentials(res.data?.initialCredentials || null);
      loadNurses();
    } catch (err) {
      setSubmitError(err.message || 'Unable to onboard nurse.');
    }
  };

  const handleConfirmReset = async () => {
    if (!resetTarget) return;
    setActionLoading(true);
    try {
      const res = await resetDepartmentStaffCredentials(resetTarget._id);
      setResetTarget(null);
      setCredentialModalMode('reset');
      setIssuedCredentials(res.data?.initialCredentials || null);
      loadNurses();
    } catch (err) {
      setError(err.message || 'Failed to reset credentials.');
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
        reason: 'Updated by Department Head',
      });
      setStatusTarget(null);
      loadNurses();
    } catch (err) {
      setError(err.message || 'Failed to update nurse status.');
      setStatusTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const assignedDeptLabel = department
    ? `${department.name} (${department.code})`
    : 'No Department Assigned';

  const columns = [
    { key: 'fullName', label: 'Nurse Name' },
    {
      key: 'employeeId',
      label: 'Employee ID',
      render: (r) => (
        <span className="font-mono text-xs text-cmd-mint">{r.employeeId}</span>
      ),
    },
    {
      key: 'registrationNumber',
      label: 'Nursing Reg #',
      render: (r) => (
        <span className="font-mono text-xs">{r.registrationNumber || '—'}</span>
      ),
    },
    {
      key: 'assignedWard',
      label: 'Ward / Shift',
      render: (r) => (
        <span className="text-xs">
          {r.assignedWard || 'General'} • {r.shiftPreference}
        </span>
      ),
    },
    {
      key: 'onboardingStatus',
      label: 'Onboarding',
      render: (r) => (
        <Badge
          theme="admin"
          variant={r.onboardingStatus === 'PENDING' ? 'warning' : 'success'}
        >
          {r.onboardingStatus === 'PENDING' ? 'Pending Setup' : 'Completed'}
        </Badge>
      ),
    },
    {
      key: 'isActive',
      label: 'Status',
      render: (r) => (
        <Badge theme="admin" variant={r.isActive ? 'success' : 'danger'}>
          {r.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex flex-wrap gap-1.5">
          <Button
            theme="admin"
            size="sm"
            variant="outline"
            onClick={() => setResetTarget(r)}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Reset Key
          </Button>
          <Button
            theme="admin"
            size="sm"
            variant={r.isActive ? 'outline' : 'secondary'}
            onClick={() => setStatusTarget(r)}
          >
            <Power className="h-3.5 w-3.5" />
            {r.isActive ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="admin">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="admin" variant="default">
              <HeartPulse className="h-3.5 w-3.5" />
              {assignedDeptLabel}
            </Badge>
            <CardTitle theme="admin" className="mt-2 text-2xl">
              Manage Department Nurses
            </CardTitle>
            <CardDescription theme="admin">
              Onboard nurses into {department?.name || 'your department'}, assign
              wards and shift preferences, and issue temporary credentials.
            </CardDescription>
          </div>
          <Button
            theme="admin"
            variant="primary"
            disabled={!department}
            onClick={() => {
              setSubmitError('');
              setAddOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Nurse
          </Button>
        </CardHeader>

        <CardContent>
          <DataTable
            theme="admin"
            keyField="_id"
            columns={columns}
            data={nurses}
            loading={loading}
            error={error}
            onRetry={loadNurses}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search nurse name, Employee ID, ward, registration #..."
          />
        </CardContent>
      </Card>

      <Modal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        theme="admin"
        title="Onboard Department Nurse"
        description={`Creates a Nurse account, ward profile, and one-time login credential strictly inside ${department?.name || 'your department'}.`}
      >
        <form onSubmit={handleSubmit(onCreateNurse)} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              theme="admin"
              label="Full Name"
              placeholder="Sister Meenakshi Devi"
              required
              error={errors.fullName?.message}
              {...register('fullName')}
            />
            <Input
              theme="admin"
              label="Email Address"
              type="email"
              placeholder="meenakshi.nurse@medisphere.org"
              required
              error={errors.email?.message}
              {...register('email')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              theme="admin"
              label="Phone Number"
              placeholder="+91-98222-33445"
              required
              error={errors.phone?.message}
              {...register('phone')}
            />
            <Input
              theme="admin"
              label="Assigned Department (Locked)"
              value={assignedDeptLabel}
              disabled
              readOnly
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              theme="admin"
              label="Employee ID (Auto-Sequence)"
              value={`${nextNurseId} (Auto-generated)`}
              disabled
              readOnly
            />
            <Input
              theme="admin"
              label="Nursing Registration Number"
              placeholder="INC-RN-88412"
              error={errors.registrationNumber?.message}
              {...register('registrationNumber')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              theme="admin"
              label="Qualifications (comma separated)"
              placeholder="B.Sc. Nursing, RN"
              required
              error={errors.qualifications?.message}
              {...register('qualifications')}
            />
            <Input
              theme="admin"
              label="Experience (Yrs)"
              type="number"
              required
              error={errors.yearsOfExperience?.message}
              {...register('yearsOfExperience')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              theme="admin"
              label="Designation"
              placeholder="Staff Nurse"
              {...register('designation')}
            />
            <Input
              theme="admin"
              label="Assigned Ward"
              placeholder="Cardiac Ward 3B"
              {...register('assignedWard')}
            />
            <Select
              theme="admin"
              label="Shift Preference"
              options={[
                { value: 'MORNING', label: 'Morning (07:00–15:00)' },
                { value: 'EVENING', label: 'Evening (15:00–23:00)' },
                { value: 'NIGHT', label: 'Night (23:00–07:00)' },
                { value: 'ROTATIONAL', label: 'Rotational' },
              ]}
              {...register('shiftPreference')}
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-cmd-muted">
            <input
              type="checkbox"
              className="rounded border-cmd-border accent-emerald-400"
              {...register('createInitialShift')}
            />
            Create initial scheduled shift for today automatically
          </label>

          {submitError && (
            <p className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
              {submitError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              theme="admin"
              variant="outline"
              onClick={() => setAddOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              theme="admin"
              variant="primary"
              loading={isSubmitting}
            >
              Onboard &amp; Generate Credentials
            </Button>
          </div>
        </form>
      </Modal>

      <CredentialConfirmationModal
        isOpen={Boolean(issuedCredentials)}
        onClose={() => setIssuedCredentials(null)}
        credentials={issuedCredentials}
        mode={credentialModalMode}
      />

      <ConfirmDialog
        isOpen={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        onConfirm={handleConfirmReset}
        theme="admin"
        loading={actionLoading}
        title="Issue New Temporary Password?"
        message={`This immediately replaces ${resetTarget?.fullName}'s current password and requires a password update on next login.`}
        confirmLabel="Generate New Credentials"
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
            ? 'Deactivate Nurse Account?'
            : 'Reactivate Nurse Account?'
        }
        message={`Confirm ${
          statusTarget?.isActive ? 'deactivating' : 'activating'
        } ${statusTarget?.fullName} (${statusTarget?.email}).`}
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
}
