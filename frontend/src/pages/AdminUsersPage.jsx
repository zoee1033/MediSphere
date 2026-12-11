import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Power, Users } from 'lucide-react';
import { ROLE_DEFINITIONS, ROLES } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import {
  createUser,
  fetchDepartments,
  fetchUsers,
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

const createUserSchema = z.object({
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
      role: 'doctor',
      departmentId: '',
      specialization: '',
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
              Hospital Users &amp; Account Provisioning
            </CardTitle>
            <CardDescription theme="admin">
              Provision Doctors, Nurses, Receptionists, Department Heads, and
              Administrators with verified bcrypt credentials.
            </CardDescription>
          </div>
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
        description="Creates a User account and linked role profile in MongoDB."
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
                label="Department"
                placeholder="Select department (optional)"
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
                placeholder="e.g. Charge Nurse"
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
