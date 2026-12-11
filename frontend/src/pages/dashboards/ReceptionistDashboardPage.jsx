import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  CalendarDays,
  ClipboardList,
  Clock,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchAppointments } from '../../services/appointmentsService';
import { fetchQueueSnapshot } from '../../services/queueService';
import { PermissionsCard } from '../../components/auth/PermissionsCard';
import { Badge, Button, Card, StatCard } from '../../components/ui';

export function ReceptionistDashboardPage() {
  const { user, profile, permissions } = useAuth();
  const navigate = useNavigate();
  const [todayCount, setTodayCount] = useState(null);
  const [waitingCount, setWaitingCount] = useState(null);

  useEffect(() => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;
    fetchAppointments({ date: today, limit: 1 })
      .then((res) => setTodayCount(res.meta?.total ?? 0))
      .catch(() => setTodayCount(0));
    fetchQueueSnapshot({ date: today })
      .then((res) => setWaitingCount(res.data?.summary?.waitingCount ?? 0))
      .catch(() => setWaitingCount(0));
  }, []);

  return (
    <div className="space-y-6">
      <Card theme="patient" className="bg-gradient-to-r from-white to-sage/40">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Badge theme="patient" variant="success">
              Authenticated Front Desk Portal
            </Badge>
            <h2 className="mt-3 font-display text-3xl font-bold text-forest-dark">
              {user?.fullName}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {profile?.designation || 'Reception Coordinator'} • Employee ID:{' '}
              <span className="font-mono font-semibold text-forest-dark">
                {profile?.employeeId || '—'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" onClick={() => navigate('/profile')}>
              <UserCog className="h-4 w-4" />
              Profile &amp; Security
            </Button>
            <Button
              variant="primary"
              onClick={() => navigate('/receptionist/checkin')}
            >
              <Clock className="h-4 w-4" />
              Check-In &amp; Queue
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          theme="patient"
          label="Desk Assignment"
          value={profile?.department?.name || 'Main Lobby'}
          subtext={profile?.department?.floor || 'Ground Floor'}
          icon={Building2}
        />
        <StatCard
          theme="patient"
          label="Shift Schedule"
          value={profile?.shiftPreference || 'MORNING'}
          subtext={`Employment: ${profile?.employmentStatus || 'ACTIVE'}`}
          icon={Clock}
        />
        <StatCard
          theme="patient"
          label="Today's Bookings"
          value={todayCount === null ? '...' : todayCount}
          subtext="Live MongoDB appointment count"
          icon={CalendarDays}
        />
        <StatCard
          theme="patient"
          label="Waiting Queue"
          value={waitingCount === null ? '...' : waitingCount}
          subtext="Live Socket.IO tokens"
          icon={ClipboardList}
        />
      </div>

      <PermissionsCard permissions={permissions} theme="patient" />
    </div>
  );
}
