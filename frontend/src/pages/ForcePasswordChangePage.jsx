import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  Building2,
  KeyRound,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getRoleById } from '../config/roles';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Badge, Button, Card, Input } from '../components/ui';

const schema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Enter the temporary password issued to you'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .max(128, 'Password is too long'),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from your temporary password',
    path: ['newPassword'],
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function ForcePasswordChangePage() {
  const { user, profile, changePasswordAndRefresh, logout } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState('');

  const roleDef = getRoleById(user?.role);

  useEffect(() => {
    if (user && !user.mustChangePassword) {
      navigate(roleDef.dashboardRoute, { replace: true });
    }
  }, [user, roleDef.dashboardRoute, navigate]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      await changePasswordAndRefresh({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      navigate(roleDef.dashboardRoute, { replace: true });
    } catch (err) {
      setServerError(err.message || 'Unable to update password.');
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-cream px-4 py-10 text-ink sm:px-6">
      <div className="mx-auto max-w-lg space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo theme="patient" subtitle="Staff Onboarding Security" />
          <Button variant="outline" size="sm" onClick={handleSignOut}>
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>

        <Card theme="patient" padding="p-6 sm:p-8">
          <Badge theme="patient" variant="warning">
            <KeyRound className="h-3.5 w-3.5" />
            First-Login Password Setup Required
          </Badge>

          <h1 className="mt-3 font-display text-3xl font-bold text-forest-dark">
            Set Your Personal Password
          </h1>
          <p className="mt-1.5 text-sm text-ink-muted">
            Welcome, <strong className="text-forest-dark">{user?.fullName}</strong>.
            You signed in using a one-time temporary onboarding password. Set a
            new personal password to activate your {roleDef.title} workspace.
          </p>

          <div className="mt-4 flex flex-wrap gap-2 rounded-2xl border border-sage-border bg-cream-soft/80 px-4 py-3 text-xs text-ink-muted">
            <span className="inline-flex items-center gap-1.5 font-medium text-forest-dark">
              <ShieldCheck className="h-3.5 w-3.5 text-forest" />
              Role: {roleDef.title}
            </span>
            {profile?.department?.name && (
              <span className="inline-flex items-center gap-1.5 font-medium text-forest-dark">
                <Building2 className="h-3.5 w-3.5 text-forest" />
                Department: {profile.department.name}
              </span>
            )}
            {profile?.employeeId && (
              <span className="font-mono text-forest-dark">
                ID: {profile.employeeId}
              </span>
            )}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
            <Input
              theme="patient"
              label="Current Temporary Password"
              type="password"
              required
              autoComplete="current-password"
              error={errors.currentPassword?.message}
              {...register('currentPassword')}
            />

            <Input
              theme="patient"
              label="New Personal Password"
              type="password"
              required
              autoComplete="new-password"
              hint="Minimum 8 characters; must differ from your temporary password."
              error={errors.newPassword?.message}
              {...register('newPassword')}
            />

            <Input
              theme="patient"
              label="Confirm New Password"
              type="password"
              required
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            {serverError && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              loading={isSubmitting}
            >
              Update Password &amp; Enter {roleDef.title} Portal
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
