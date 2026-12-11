import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, AlertCircle, Lock, UserCog } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getRoleById, ROLES } from '../config/roles';
import { changePasswordRequest } from '../services/authService';
import { PermissionsCard } from '../components/auth/PermissionsCard';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '../components/ui';

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  phone: z.string().trim().max(30).optional().default(''),
  // Patient
  gender: z
    .enum(['male', 'female', 'other', 'prefer_not_to_say'])
    .optional(),
  bloodGroup: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN'])
    .optional(),
  address: z.string().trim().max(300).optional(),
  emergencyName: z.string().trim().max(120).optional(),
  emergencyPhone: z.string().trim().max(30).optional(),
  // Doctor
  specialization: z.string().trim().max(120).optional(),
  roomNumber: z.string().trim().max(40).optional(),
  bio: z.string().trim().max(1000).optional(),
  // Staff
  assignedWard: z.string().trim().max(80).optional(),
  shiftPreference: z
    .enum(['MORNING', 'EVENING', 'NIGHT', 'ROTATIONAL'])
    .optional(),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters'),
    confirmNewPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((d) => d.newPassword === d.confirmNewPassword, {
    message: 'New passwords do not match',
    path: ['confirmNewPassword'],
  });

export function ProfilePage() {
  const { user, profile, permissions, updateProfile } = useAuth();
  const roleDef = getRoleById(user?.role);
  const theme = roleDef.theme;

  const [profileStatus, setProfileStatus] = useState(null);
  const [passwordStatus, setPasswordStatus] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: user?.fullName || '',
      phone: user?.phone || '',
      gender: profile?.gender || 'prefer_not_to_say',
      bloodGroup: profile?.bloodGroup || 'UNKNOWN',
      address: profile?.address || '',
      emergencyName: profile?.emergencyContact?.name || '',
      emergencyPhone: profile?.emergencyContact?.phone || '',
      specialization: profile?.specialization || '',
      roomNumber: profile?.roomNumber || '',
      bio: profile?.bio || '',
      assignedWard: profile?.assignedWard || '',
      shiftPreference: profile?.shiftPreference || 'ROTATIONAL',
    },
  });

  const {
    register: registerPw,
    handleSubmit: handlePwSubmit,
    reset: resetPw,
    formState: { errors: pwErrors, isSubmitting: pwSubmitting },
  } = useForm({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmNewPassword: '',
    },
  });

  const onSaveProfile = async (values) => {
    setProfileStatus(null);
    try {
      const payload = {
        fullName: values.fullName,
        phone: values.phone,
      };
      if (user.role === ROLES.PATIENT) {
        payload.gender = values.gender;
        payload.bloodGroup = values.bloodGroup;
        payload.address = values.address;
        payload.emergencyContact = {
          name: values.emergencyName || '',
          phone: values.emergencyPhone || '',
        };
      } else if (user.role === ROLES.DOCTOR) {
        if (values.specialization) payload.specialization = values.specialization;
        payload.roomNumber = values.roomNumber;
        payload.bio = values.bio;
      } else {
        payload.assignedWard = values.assignedWard;
        payload.shiftPreference = values.shiftPreference;
      }

      await updateProfile(payload);
      setProfileStatus({
        type: 'success',
        message: 'Profile changes saved to MongoDB.',
      });
    } catch (err) {
      setProfileStatus({
        type: 'error',
        message: err.message || 'Failed to update profile.',
      });
    }
  };

  const onChangePassword = async (values) => {
    setPasswordStatus(null);
    try {
      await changePasswordRequest({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      resetPw();
      setPasswordStatus({
        type: 'success',
        message: 'Password updated successfully.',
      });
    } catch (err) {
      setPasswordStatus({
        type: 'error',
        message: err.message || 'Unable to update password.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <Card theme={theme}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge theme={theme} variant="default">
              <UserCog className="h-3.5 w-3.5" />
              Account &amp; Security
            </Badge>
            <h2
              className={`mt-2 font-display text-3xl font-bold ${
                theme === 'admin' ? 'text-cmd-text' : 'text-forest-dark'
              }`}
            >
              {user?.fullName}
            </h2>
            <p
              className={`mt-1 text-sm ${
                theme === 'admin' ? 'text-cmd-muted' : 'text-ink-muted'
              }`}
            >
              {user?.email} • Role: {roleDef.title}
            </p>
          </div>
          {(profile?.mrn || profile?.employeeId) && (
            <Badge theme={theme} variant="info">
              <span className="font-mono">
                {profile?.mrn || profile?.employeeId}
              </span>
            </Badge>
          )}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card theme={theme}>
          <CardHeader>
            <CardTitle theme={theme}>Profile Information</CardTitle>
            <CardDescription theme={theme}>
              Update your contact details and role-specific clinical fields.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSubmit(onSaveProfile)}
              className="space-y-4"
            >
              <Input
                theme={theme}
                label="Full Name"
                error={errors.fullName?.message}
                {...register('fullName')}
              />
              <Input
                theme={theme}
                label="Phone Number"
                error={errors.phone?.message}
                {...register('phone')}
              />

              {user?.role === ROLES.PATIENT && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Select
                      theme={theme}
                      label="Gender"
                      options={[
                        { value: 'prefer_not_to_say', label: 'Prefer not to say' },
                        { value: 'female', label: 'Female' },
                        { value: 'male', label: 'Male' },
                        { value: 'other', label: 'Other' },
                      ]}
                      {...register('gender')}
                    />
                    <Select
                      theme={theme}
                      label="Blood Group"
                      options={[
                        'UNKNOWN',
                        'A+',
                        'A-',
                        'B+',
                        'B-',
                        'AB+',
                        'AB-',
                        'O+',
                        'O-',
                      ].map((bg) => ({ value: bg, label: bg }))}
                      {...register('bloodGroup')}
                    />
                  </div>
                  <Input
                    theme={theme}
                    label="Address"
                    {...register('address')}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <Input
                      theme={theme}
                      label="Emergency Contact Name"
                      {...register('emergencyName')}
                    />
                    <Input
                      theme={theme}
                      label="Emergency Contact Phone"
                      {...register('emergencyPhone')}
                    />
                  </div>
                </>
              )}

              {user?.role === ROLES.DOCTOR && (
                <>
                  <Input
                    theme={theme}
                    label="Specialization"
                    {...register('specialization')}
                  />
                  <Input
                    theme={theme}
                    label="Consultation Room"
                    {...register('roomNumber')}
                  />
                  <Input
                    theme={theme}
                    label="Clinical Biography"
                    {...register('bio')}
                  />
                </>
              )}

              {![ROLES.PATIENT, ROLES.DOCTOR].includes(user?.role) && (
                <>
                  <Input
                    theme={theme}
                    label="Assigned Ward / Station"
                    {...register('assignedWard')}
                  />
                  <Select
                    theme={theme}
                    label="Shift Preference"
                    options={[
                      { value: 'MORNING', label: 'Morning Shift' },
                      { value: 'EVENING', label: 'Evening Shift' },
                      { value: 'NIGHT', label: 'Night Shift' },
                      { value: 'ROTATIONAL', label: 'Rotational' },
                    ]}
                    {...register('shiftPreference')}
                  />
                </>
              )}

              {profileStatus && (
                <div
                  className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
                    profileStatus.type === 'success'
                      ? theme === 'admin'
                        ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-red-300 bg-red-50 text-red-800'
                  }`}
                >
                  {profileStatus.type === 'success' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <AlertCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{profileStatus.message}</span>
                </div>
              )}

              <Button
                type="submit"
                theme={theme}
                variant="primary"
                loading={isSubmitting}
              >
                Save Profile Changes
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card theme={theme}>
            <CardHeader>
              <CardTitle theme={theme}>Change Password</CardTitle>
              <CardDescription theme={theme}>
                Secured with bcrypt hashing and audit logging.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handlePwSubmit(onChangePassword)}
                className="space-y-4"
              >
                <Input
                  theme={theme}
                  type="password"
                  label="Current Password"
                  icon={Lock}
                  error={pwErrors.currentPassword?.message}
                  {...registerPw('currentPassword')}
                />
                <Input
                  theme={theme}
                  type="password"
                  label="New Password"
                  icon={Lock}
                  error={pwErrors.newPassword?.message}
                  {...registerPw('newPassword')}
                />
                <Input
                  theme={theme}
                  type="password"
                  label="Confirm New Password"
                  icon={Lock}
                  error={pwErrors.confirmNewPassword?.message}
                  {...registerPw('confirmNewPassword')}
                />

                {passwordStatus && (
                  <div
                    className={`flex items-center gap-2 rounded-xl border p-3 text-xs ${
                      passwordStatus.type === 'success'
                        ? theme === 'admin'
                          ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-red-300 bg-red-50 text-red-800'
                    }`}
                  >
                    <span>{passwordStatus.message}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  theme={theme}
                  variant="secondary"
                  loading={pwSubmitting}
                >
                  Update Password
                </Button>
              </form>
            </CardContent>
          </Card>

          <PermissionsCard permissions={permissions} theme={theme} />
        </div>
      </div>
    </div>
  );
}
