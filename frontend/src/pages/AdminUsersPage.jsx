import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, Pencil, Plus, Power, Users } from 'lucide-react';
import { ROLE_DEFINITIONS, ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import {
  createUser,
  fetchDepartments,
  fetchUsers,
  updateUser,
  updateUserStatus,
} from '../services/usersService';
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
} from '../components/ui';

const createUserSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(120),
    email: z.string().trim().email('Valid email is required'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    phone: z.string().trim().max(30).optional().default(''),
    role: z.enum([
      'patient',
      'doctor',
      'nurse',
      'receptionist',
      'department_head',
      'administrator',
    ]),
    departmentId: z.string().optional().default(''),
    specialization: z.string().trim().optional().default(''),
    designation: z.string().trim().optional().default(''),
    assignedWard: z.string().trim().optional().default(''),
  })
  .superRefine((vals, ctx) => {
    if (vals.role === 'department_head' && !vals.departmentId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['departmentId'],
        message: 'Select a department for this Department Head',
      });
    }
  });

const editUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().max(30).optional().default(''),
  departmentId: z.string().optional().default(''),
  designation: z.string().trim().max(120).optional().default(''),
  assignedWard: z.string().trim().max(80).optional().default(''),
});

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState('desc');

  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState('');
  const [editTarget, setEditTarget] = useState(null);
  const [editError, setEditError] = useState('');
  const [statusTarget, setStatusTarget] = useState(null);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      phone: '',
      role: 'department_head',
      departmentId: '',
      specialization: '',
      designation: '',
      assignedWard: '',
    },
  });

  const {
    register: registerEdit,
    handleSubmit: handleEditSubmit,
    reset: resetEdit,
    formState: { errors: editErrors, isSubmitting: editSubmitting },
  } = useForm({
    resolver: zodResolver(editUserSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      departmentId: '',
      designation: '',
      assignedWard: '',
    },
  });

  const watchedRole = watch('role');

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchUsers({
        page,
        limit: 10,
        search: search || undefined,
        role: roleFilter || undefined,
        sortBy,
        sortOrder,
      });
      setUsers(res.data || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, sortBy, sortOrder]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    fetchDepartments()
      .then((res) => setDepartments(res.data || []))
      .catch(() => {});
  }, []);

  const handleSort = (colKey) => {
    if (sortBy === colKey) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(colKey);
      setSortOrder('asc');
    }
  };

  const onCreateSubmit = async (values) => {
    setCreateError('');
    try {
      await createUser({
        ...values,
        departmentId: values.departmentId || null,
      });
      setCreateOpen(false);
      reset();
      loadUsers();
    } catch (err) {
      setCreateError(err.message || 'Failed to create user.');
    }
  };

  const openEditModal = (row) => {
    setEditError('');
    setEditTarget(row);
    resetEdit({
      fullName: row.fullName || '',
      phone: row.phone || '',
      departmentId: row.department?._id || '',
      designation: row.designation || '',
      assignedWard: row.assignedWard || '',
    });
  };

  const onEditSubmit = async (values) => {
    if (!editTarget) return;
    setEditError('');
    if (editTarget.role === ROLES.DEPARTMENT_HEAD && !values.departmentId) {
      setEditError('Department Head must remain assigned to a department.');
      return;
    }
    try {
      await updateUser(editTarget._id, {
        fullName: values.fullName,
        phone: values.phone,
        departmentId:
          editTarget.role !== ROLES.PATIENT ? values.departmentId || null : undefined,
        designation:
          ![ROLES.PATIENT, ROLES.DOCTOR].includes(editTarget.role)
            ? values.designation
            : undefined,
        assignedWard:
          ![ROLES.PATIENT, ROLES.DOCTOR].includes(editTarget.role)
            ? values.assignedWard
            : undefined,
      });
      setEditTarget(null);
      loadUsers();
    } catch (err) {
      setEditError(err.message || 'Failed to update user.');
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget) return;
    setStatusUpdating(true);
    try {
      await updateUserStatus(statusTarget._id, {
        isActive: !statusTarget.isActive,
        reason: 'Updated via Administrator User Management',
      });
      setStatusTarget(null);
      loadUsers();
    } catch (err) {
      setError(err.message || 'Unable to update user status.');
      setStatusTarget(null);
    } finally {
      setStatusUpdating(false);
    }
  };

  const columns = [
    { key: 'fullName', label: 'Name', sortable: true },
    { key: 'email', label: 'Email', sortable: true },
    {
      key: 'role',
      label: 'Role',
      sortable: true,
      render: (row) => (
        <Badge theme="admin" variant="info">
          {row.role}
        </Badge>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      render: (row) =>
        row.department ? (
          <span className="inline-flex items-center gap-1 text-xs text-cmd-text">
            <Building2 className="h-3 w-3 text-cmd-mint" />
            {row.department.name} ({row.department.code})
          </span>
        ) : (
          <span className="text-xs text-cmd-muted">—</span>
        ),
    },
    {
      key: 'onboardingStatus',
      label: 'Onboarding',
      render: (row) => (
        <Badge
          theme="admin"
          variant={row.onboardingStatus === 'PENDING' ? 'warning' : 'neutral'}
        >
          {row.onboardingStatus === 'PENDING' ? 'Pending Setup' : 'Completed'}
        </Badge>
      ),
    },
    {
      key: 'isActive',
      label: 'Status',
      render: (row) => (
        <Badge theme="admin" variant={row.isActive ? 'success' : 'danger'}>
          {row.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => {
        const isSelf = String(row._id) === String(currentUser?._id);
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              theme="admin"
              size="sm"
              variant="outline"
              onClick={() => openEditModal(row)}
            >
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Button>
            <Button
              theme="admin"
              size="sm"
              variant={row.isActive ? 'outline' : 'secondary'}
              disabled={isSelf}
              onClick={() => setStatusTarget(row)}
            >
              <Power className="h-3.5 w-3.5" />
              {row.isActive ? 'Deactivate' : 'Activate'}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="admin">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="admin" variant="default">
              <Users className="h-3.5 w-3.5" />
              Role-Based Access Control
            </Badge>
            <CardTitle theme="admin" className="mt-2 text-2xl">
              Hospital Users &amp; Department Head Assignment
            </CardTitle>
            <CardDescription theme="admin">
              Create and assign Department Heads, Doctors, Nurses, Receptionists,
              and Administrators with verified bcrypt credentials.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              theme="admin"
              variant={roleFilter === 'department_head' ? 'secondary' : 'outline'}
              onClick={() => {
                setPage(1);
                setRoleFilter((prev) =>
                  prev === 'department_head' ? '' : 'department_head'
                );
              }}
            >
              <Building2 className="h-4 w-4" />
              Department Heads
            </Button>
            <Button
              theme="admin"
              variant="primary"
              onClick={() => {
                setCreateError('');
                setCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Provision User
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          <DataTable
            theme="admin"
            keyField="_id"
            columns={columns}
            data={users}
            loading={loading}
            error={error}
            onRetry={loadUsers}
            searchValue={search}
            onSearchChange={(val) => {
              setPage(1);
              setSearch(val);
            }}
            searchPlaceholder="Search name, email, phone..."
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={handleSort}
            page={meta.page}
            totalPages={meta.totalPages}
            totalItems={meta.total}
            onPageChange={setPage}
            filterSlot={
              <select
                value={roleFilter}
                onChange={(e) => {
                  setPage(1);
                  setRoleFilter(e.target.value);
                }}
                aria-label="Filter by role"
                className="rounded-xl border border-cmd-border bg-cmd-bg px-3 py-2 text-xs text-cmd-text focus:border-cmd-mint focus:outline-none"
              >
                <option value="">All Roles</option>
                {ROLE_DEFINITIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title}
                  </option>
                ))}
              </select>
            }
          />
        </CardContent>
      </Card>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        theme="admin"
        title="Provision Hospital Account"
        description="Creates a User account, links department assignment, and updates Department Head ownership when applicable."
      >
        <form onSubmit={handleSubmit(onCreateSubmit)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              theme="admin"
              label="Full Name"
              required
              error={errors.fullName?.message}
              {...register('fullName')}
            />
            <Select
              theme="admin"
              label="Role"
              required
              options={ROLE_DEFINITIONS.map((r) => ({
                value: r.id,
                label: r.title,
              }))}
              {...register('role')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              theme="admin"
              label="Email"
              type="email"
              required
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              theme="admin"
              label="Initial Password"
              type="password"
              required
              error={errors.password?.message}
              {...register('password')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input theme="admin" label="Phone" {...register('phone')} />
            {watchedRole !== ROLES.PATIENT && (
              <Select
                theme="admin"
                label="Assigned Department"
                required={watchedRole === ROLES.DEPARTMENT_HEAD}
                placeholder={
                  watchedRole === ROLES.DEPARTMENT_HEAD
                    ? 'Select department (required)'
                    : 'Select department (optional)'
                }
                error={errors.departmentId?.message}
                options={departments.map((d) => ({
                  value: d._id,
                  label: `${d.name} (${d.code})`,
                }))}
                {...register('departmentId')}
              />
            )}
          </div>

          {watchedRole === ROLES.DOCTOR && (
            <Input
              theme="admin"
              label="Specialization"
              placeholder="e.g. Cardiology"
              {...register('specialization')}
            />
          )}

          {![ROLES.PATIENT, ROLES.DOCTOR].includes(watchedRole) && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                theme="admin"
                label="Designation"
                placeholder={
                  watchedRole === ROLES.DEPARTMENT_HEAD
                    ? 'e.g. Chief of Cardiology'
                    : 'e.g. Charge Nurse'
                }
                {...register('designation')}
              />
              <Input
                theme="admin"
                label="Assigned Ward"
                placeholder="e.g. ICU-A"
                {...register('assignedWard')}
              />
            </div>
          )}

          {createError && (
            <p className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
              {createError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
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
              loading={isSubmitting}
            >
              Create Account
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        theme="admin"
        title={`Update ${editTarget?.fullName || 'Account'}`}
        description="Update profile details or reassign department ownership."
      >
        <form onSubmit={handleEditSubmit(onEditSubmit)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              theme="admin"
              label="Full Name"
              required
              error={editErrors.fullName?.message}
              {...registerEdit('fullName')}
            />
            <Input
              theme="admin"
              label="Phone"
              error={editErrors.phone?.message}
              {...registerEdit('phone')}
            />
          </div>

          {editTarget?.role !== ROLES.PATIENT && (
            <Select
              theme="admin"
              label="Assigned Department"
              required={editTarget?.role === ROLES.DEPARTMENT_HEAD}
              placeholder="Select department"
              options={departments.map((d) => ({
                value: d._id,
                label: `${d.name} (${d.code})`,
              }))}
              {...registerEdit('departmentId')}
            />
          )}

          {editTarget &&
            ![ROLES.PATIENT, ROLES.DOCTOR].includes(editTarget.role) && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  theme="admin"
                  label="Designation"
                  {...registerEdit('designation')}
                />
                <Input
                  theme="admin"
                  label="Assigned Ward"
                  {...registerEdit('assignedWard')}
                />
              </div>
            )}

          {editError && (
            <p className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
              {editError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              theme="admin"
              variant="outline"
              onClick={() => setEditTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              theme="admin"
              variant="primary"
              loading={editSubmitting}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onConfirm={handleConfirmStatusChange}
        theme="admin"
        loading={statusUpdating}
        variant={statusTarget?.isActive ? 'danger' : 'primary'}
        title={
          statusTarget?.isActive
            ? 'Deactivate User Account?'
            : 'Reactivate User Account?'
        }
        message={`Are you sure you want to ${
          statusTarget?.isActive ? 'deactivate' : 'activate'
        } ${statusTarget?.fullName} (${statusTarget?.email})? This action is recorded in the Audit Log.`}
        confirmLabel={statusTarget?.isActive ? 'Deactivate' : 'Activate'}
      />
    </div>
  );
}
