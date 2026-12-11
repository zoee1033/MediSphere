import React, { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, Plus, Power } from 'lucide-react';
import {
  createDepartment,
  fetchDepartmentsList,
  updateDepartment,
} from '../../services/appointmentsService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Input,
  Modal,
} from '../../components/ui';

const deptSchema = z.object({
  name: z.string().trim().min(2, 'Department name is required').max(100),
  code: z.string().trim().min(2, 'Code is required').max(16),
  floor: z.string().trim().max(100).optional().default(''),
  description: z.string().trim().max(500).optional().default(''),
});

export function AdminDepartmentsPage() {
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(deptSchema),
    defaultValues: { name: '', code: '', floor: '', description: '' },
  });

  const loadDepartments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDepartmentsList(true);
      setDepartments(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load departments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  const onCreate = async (values) => {
    setSubmitError('');
    try {
      await createDepartment(values);
      setCreateOpen(false);
      reset();
      loadDepartments();
    } catch (err) {
      setSubmitError(err.message || 'Failed to create department.');
    }
  };

  const toggleStatus = async (dept) => {
    try {
      await updateDepartment(dept._id, { isActive: !dept.isActive });
      loadDepartments();
    } catch (err) {
      setError(err.message || 'Failed to update department.');
    }
  };

  const filtered = departments.filter(
    (d) =>
      d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.code.toLowerCase().includes(search.toLowerCase())
  );

  const columns = [
    {
      key: 'code',
      label: 'Code',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-cmd-mint">
          {row.code}
        </span>
      ),
    },
    { key: 'name', label: 'Department' },
    { key: 'floor', label: 'Location' },
    {
      key: 'doctorCount',
      label: 'Doctors',
      render: (row) => (
        <span className="font-mono text-xs">{row.doctorCount ?? 0}</span>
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
      render: (row) => (
        <Button
          theme="admin"
          size="sm"
          variant="outline"
          onClick={() => toggleStatus(row)}
        >
          <Power className="h-3.5 w-3.5" />
          {row.isActive ? 'Disable' : 'Enable'}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="admin">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="admin" variant="default">
              <Building2 className="h-3.5 w-3.5" />
              Clinical Service Lines
            </Badge>
            <CardTitle theme="admin" className="mt-2 text-2xl">
              Department Management
            </CardTitle>
            <CardDescription theme="admin">
              Configure hospital departments, locations, and active status.
            </CardDescription>
          </div>
          <Button
            theme="admin"
            variant="primary"
            onClick={() => {
              setSubmitError('');
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Department
          </Button>
        </CardHeader>

        <CardContent>
          <DataTable
            theme="admin"
            keyField="_id"
            columns={columns}
            data={filtered}
            loading={loading}
            error={error}
            onRetry={loadDepartments}
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search department or code..."
          />
        </CardContent>
      </Card>

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        theme="admin"
        title="Create Clinical Department"
      >
        <form onSubmit={handleSubmit(onCreate)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              theme="admin"
              label="Department Name"
              required
              error={errors.name?.message}
              {...register('name')}
            />
            <Input
              theme="admin"
              label="Code"
              placeholder="e.g. PEDS"
              required
              error={errors.code?.message}
              {...register('code')}
            />
          </div>
          <Input
            theme="admin"
            label="Floor / Wing"
            placeholder="e.g. 2nd Floor, South Wing"
            {...register('floor')}
          />
          <Input
            theme="admin"
            label="Description"
            {...register('description')}
          />
          {submitError && (
            <p className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
              {submitError}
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
              Create Department
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
