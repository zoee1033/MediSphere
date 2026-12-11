import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BedDouble, Building2, Clock, HeartPulse, UserCog } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchAdmissions, fetchBeds } from '../../services/operationsService';
import { PermissionsCard } from '../../components/auth/PermissionsCard';
import { Badge, Button, Card, StatCard } from '../../components/ui';

export function NurseDashboardPage() {
  const { user, profile, permissions } = useAuth();
  const navigate = useNavigate();
  const [occupiedCount, setOccupiedCount] = useState(null);
  const [pendingTasksCount, setPendingTasksCount] = useState(null);

  useEffect(() => {
    fetchBeds({ status: 'OCCUPIED' })
      .then((res) => setOccupiedCount((res.data || []).length))
      .catch(() => setOccupiedCount(0));

    fetchAdmissions({ status: 'ADMITTED' })
      .then((res) => {
        const pending = (res.data || []).reduce(
          (sum, adm) =>
            sum +
            (adm.nursingTasks || []).filter((t) => t.status === 'PENDING')
              .length,
          0
        );
        setPendingTasksCount(pending);
      })
      .catch(() => setPendingTasksCount(0));
  }, []);

  return (
    <div className="space-y-6">
      <Card theme="patient" className="bg-gradient-to-r from-white to-sage/40">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Badge theme="patient" variant="success">
              Authenticated Nursing Portal
            </Badge>
            <h2 className="mt-3 font-display text-3xl font-bold text-forest-dark">
              {user?.fullName}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {profile?.designation || 'Registered Nurse'} • Employee ID:{' '}
              <span className="font-mono font-semibold text-forest-dark">
                {profile?.employeeId || '—'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" onClick={() => navigate('/profile')}>
              <UserCog className="h-4 w-4" />
              Update Ward / Shift
            </Button>
            <Button variant="primary" onClick={() => navigate('/nurse/beds')}>
              <BedDouble className="h-4 w-4" />
              Ward &amp; Bed Status
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          theme="patient"
          label="Assigned Ward"
          value={profile?.assignedWard || 'Unassigned'}
          subtext="Editable in Profile"
          icon={BedDouble}
        />
        <StatCard
          theme="patient"
          label="Department"
          value={profile?.department?.name || 'General'}
          subtext={profile?.department?.floor || 'Floor pending'}
          icon={Building2}
        />
        <StatCard
          theme="patient"
          label="Shift Preference"
          value={profile?.shiftPreference || 'ROTATIONAL'}
          subtext={`Status: ${profile?.employmentStatus || 'ACTIVE'}`}
          icon={Clock}
        />
        <StatCard
          theme="patient"
          label="Occupied Beds"
          value={occupiedCount === null ? '...' : occupiedCount}
          subtext={`${
            pendingTasksCount === null ? '...' : pendingTasksCount
          } pending nursing tasks`}
          icon={HeartPulse}
        />
      </div>

      <PermissionsCard permissions={permissions} theme="patient" />
    </div>
  );
}
