import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Stethoscope,
  UserCog,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchAppointments } from '../../services/appointmentsService';
import { PermissionsCard } from '../../components/auth/PermissionsCard';
import { formatINR } from '../../utils/currency';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatCard,
} from '../../components/ui';

export function DoctorDashboardPage() {
  const { user, profile, permissions } = useAuth();
  const navigate = useNavigate();
  const [upcomingCount, setUpcomingCount] = useState(null);

  useEffect(() => {
    fetchAppointments({ timeframe: 'upcoming', limit: 1 })
      .then((res) => setUpcomingCount(res.meta?.total ?? 0))
      .catch(() => setUpcomingCount(0));
  }, []);

  return (
    <div className="space-y-6">
      <Card theme="patient" className="bg-gradient-to-r from-white to-sage/40">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <Badge theme="patient" variant="success">
              Authenticated Clinical Portal
            </Badge>
            <h2 className="mt-3 font-display text-3xl font-bold text-forest-dark">
              {user?.fullName}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {profile?.specialization || 'Medical Specialist'} • Employee ID:{' '}
              <span className="font-mono font-semibold text-forest-dark">
                {profile?.employeeId || '—'}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="outline" onClick={() => navigate('/profile')}>
              <UserCog className="h-4 w-4" />
              Edit Clinical Profile
            </Button>
            <Button
              variant="primary"
              onClick={() => navigate('/doctor/schedule')}
            >
              <CalendarClock className="h-4 w-4" />
              Schedule Module
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          theme="patient"
          label="Department"
          value={profile?.department?.name || 'Unassigned'}
          subtext={profile?.department?.floor || 'Clinical Wing'}
          icon={Building2}
        />
        <StatCard
          theme="patient"
          label="Specialization"
          value={profile?.specialization || '—'}
          subtext={`Experience: ${profile?.yearsOfExperience ?? 0} yrs`}
          icon={Stethoscope}
        />
        <StatCard
          theme="patient"
          label="Upcoming Visits"
          value={upcomingCount === null ? '...' : upcomingCount}
          subtext={`Room ${profile?.roomNumber || 'TBD'} • ${profile?.consultationDurationMinutes || 15}m`}
          icon={CalendarClock}
        />
        <StatCard
          theme="patient"
          label="Booking Status"
          value={profile?.isAvailableForBooking ? 'Open' : 'Paused'}
          subtext="Editable in Profile & Security"
          icon={CheckCircle2}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card theme="patient">
          <CardHeader>
            <CardTitle theme="patient">Physician Credentials</CardTitle>
            <CardDescription theme="patient">
              Verified Doctor record linked to your user account.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-sage py-2">
              <span className="text-ink-muted">License Number</span>
              <span className="font-mono font-medium">
                {profile?.licenseNumber || 'Not recorded'}
              </span>
            </div>
            <div className="flex justify-between border-b border-sage py-2">
              <span className="text-ink-muted">Consultation Fee</span>
              <span className="font-mono font-medium">
                {formatINR(profile?.consultationFee ?? 0)}
              </span>
            </div>
            <div className="flex justify-between border-b border-sage py-2">
              <span className="text-ink-muted">Bio</span>
              <span className="max-w-xs text-right text-ink">
                {profile?.bio || 'Add your clinical biography in Profile.'}
              </span>
            </div>
          </CardContent>
        </Card>

        <PermissionsCard permissions={permissions} theme="patient" />
      </div>
    </div>
  );
}
