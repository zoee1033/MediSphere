import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  KeyRound,
  Plus,
  Power,
  Stethoscope,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchDepartmentStaffDirectory,
  onboardDepartmentDoctor,
  resetDepartmentStaffCredentials,
  updateDepartmentStaffStatus,
} from '../../services/departmentStaffService';
import { formatINR } from '../../utils/currency';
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
} from '../../components/ui';

const addDoctorSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required'),
  phone: z.string().trim().min(6, 'Phone number is required').max(30),
  licenseNumber: z
    .string()
    .trim()
    .min(2, 'Medical registration number is required')
    .max(60),
  specialization: z
    .string()
    .trim()
    .min(2, 'Specialization is required')
    .max(120),
  qualifications: z.string().trim().min(2, 'Qualification is required'),
  yearsOfExperience: z.coerce.number().min(0).max(70),
  consultationFee: z.coerce.number().min(0).max(100000),
  roomNumber: z.string().trim().max(40).optional().default(''),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:mm format'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:mm format'),
  slotDurationMinutes: z.coerce.number().int().min(5).max(120),
});

export function DepartmentHeadDoctorsPage() {
  const { profile } = useAuth();
  const [department, setDepartment] = useState(profile?.department || null);
  const [nextDoctorId, setNextDoctorId] = useState('MS-DOC-001');
  const [doctors, setDoctors] = useState([]);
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
    resolver: zodResolver(addDoctorSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      licenseNumber: '',
      specialization: '',
      qualifications: 'MBBS, MD',
      yearsOfExperience: 5,
      consultationFee: 600,
      roomNumber: '',
      startTime: '09:00',
      endTime: '17:00',
      slotDurationMinutes: 15,
    },
  });

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDepartmentStaffDirectory({
        role: 'doctor',
        search: search || undefined,
      });
      setDepartment(res.data?.department || profile?.department || null);
      if (res.data?.nextEmployeeIds?.doctor) {
        setNextDoctorId(res.data.nextEmployeeIds.doctor);
      }
      setDoctors(res.data?.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load department doctors.');
    } finally {
      setLoading(false);
    }
  }, [search, profile?.department]);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  const onCreateDoctor = async (values) => {
    setSubmitError('');
    try {
      const res = await onboardDepartmentDoctor({
        ...values,
        departmentId: department?._id || profile?.department?._id || undefined,
      });
      setAddOpen(false);
      reset();
      setCredentialModalMode('onboard');
      setIssuedCredentials(res.data?.initialCredentials || null);
      loadDoctors();
    } catch (err) {
      setSubmitError(err.message || 'Unable to onboard doctor.');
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
      loadDoctors();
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
      loadDoctors();
    } catch (err) {
      setError(err.message || 'Failed to update doctor status.');
      setStatusTarget(null);
    } finally {
      setActionLoading(false);
    }
  };

  const assignedDeptLabel = department
    ? `${department.name} (${department.code})`
    : 'No Department Assigned';

  const columns = [
    { key: 'fullName', label: 'Doctor Name' },
    {
      key: 'employeeId',
      label: 'Employee ID',
      render: (r) => (
        <span className="font-mono text-xs text-cmd-mint">{r.employeeId}</span>
      ),
    },
    {
      key: 'registrationNumber',
      label: 'Medical Reg #',
      render: (r) => (
        <span className="font-mono text-xs">{r.registrationNumber || '—'}</span>
      ),
    },
    { key: 'specialization', label: 'Specialization' },
    {
      key: 'consultationFee',
      label: 'Fee',
      render: (r) => formatINR(r.consultationFee ?? 0),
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
              <Stethoscope className="h-3.5 w-3.5" />
              {assignedDeptLabel}
            </Badge>
            <CardTitle theme="admin" className="mt-2 text-2xl">
              Manage Department Doctors
            </CardTitle>
            <CardDescription theme="admin">
              Onboard doctors into {department?.name || 'your department'},
              generate one-time login credentials, and manage account status.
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
            Add Doctor
          </Button>
        </CardHeader>

        <CardContent>
          <DataTable
            theme="admin"
            keyField="_id"
            columns={columns}
            data={doctors}
            loading={loading}
            error={error}
            onRetry={loadDoctors}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search doctor name, email, Employee ID, registration #..."
          />
        </CardContent>
      </Card>

      <Modal
        isOpen={addOpen}
        onClose={() => setAddOpen(false)}
        theme="admin"
        title="Onboard Department Doctor"
        description={`Creates a Doctor profile, clinical schedule, and temporary login credential strictly inside ${department?.name || 'your department'}.`}
      >
        <form onSubmit={handleSubmit(onCreateDoctor)} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              theme="admin"
              label="Full Name"
              placeholder="Dr. Ananya Rao"
              required
              error={errors.fullName?.message}
              {...register('fullName')}
            />
            <Input
              theme="admin"
              label="Email Address"
              type="email"
              placeholder="ananya.rao@medisphere.org"
              required
              error={errors.email?.message}
              {...register('email')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              theme="admin"
              label="Phone Number"
              placeholder="+91-98111-22334"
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
              value={`${nextDoctorId} (Auto-generated)`}
              disabled
              readOnly
            />
            <Input
              theme="admin"
              label="Medical Registration Number"
              placeholder="MCI-44901"
              required
              error={errors.licenseNumber?.message}
              {...register('licenseNumber')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              theme="admin"
              label="Specialization"
              placeholder="Interventional Cardiology"
              required
              error={errors.specialization?.message}
              {...register('specialization')}
            />
            <Input
              theme="admin"
              label="Qualifications (comma separated)"
              placeholder="MBBS, MD, DM"
              required
              error={errors.qualifications?.message}
              {...register('qualifications')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              theme="admin"
              label="Experience (Yrs)"
              type="number"
              required
              error={errors.yearsOfExperience?.message}
              {...register('yearsOfExperience')}
            />
            <Input
              theme="admin"
              label="Consultation Fee (₹)"
              type="number"
              required
              error={errors.consultationFee?.message}
              {...register('consultationFee')}
            />
            <Input
              theme="admin"
              label="Room Number"
              placeholder="OPD-304"
              error={errors.roomNumber?.message}
              {...register('roomNumber')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Input
              theme="admin"
              label="OPD Start Time"
              placeholder="09:00"
              error={errors.startTime?.message}
              {...register('startTime')}
            />
            <Input
              theme="admin"
              label="OPD End Time"
              placeholder="17:00"
              error={errors.endTime?.message}
              {...register('endTime')}
            />
            <Input
              theme="admin"
              label="Slot Duration (min)"
              type="number"
              error={errors.slotDurationMinutes?.message}
              {...register('slotDurationMinutes')}
            />
          </div>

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
        message={`This immediately replaces ${resetTarget?.fullName}'s current password and forces a password change on next login.`}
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
            ? 'Deactivate Doctor Account?'
            : 'Reactivate Doctor Account?'
        }
        message={`Confirm ${
          statusTarget?.isActive ? 'deactivating' : 'activating'
        } ${statusTarget?.fullName} (${statusTarget?.email}).`}
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
}
