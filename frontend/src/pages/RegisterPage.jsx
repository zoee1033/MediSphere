import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  UserRound,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/layout/BrandLogo';
import {
  Badge,
  Button,
  Card,
  Input,
  Select,
  SystemStatusPill,
} from '../components/ui';

const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(120),
    email: z.string().trim().email('Enter a valid email address'),
    phone: z.string().trim().max(30).optional().default(''),
    dateOfBirth: z.string().optional().default(''),
    gender: z
      .enum(['male', 'female', 'other', 'prefer_not_to_say'])
      .default('prefer_not_to_say'),
    bloodGroup: z
      .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'UNKNOWN'])
      .default('UNKNOWN'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function RegisterPage() {
  const navigate = useNavigate();
  const { registerPatient, isAuthenticated, user } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      dateOfBirth: '',
      gender: 'prefer_not_to_say',
      bloodGroup: 'UNKNOWN',
      password: '',
      confirmPassword: '',
    },
  });

  useEffect(() => {
    if (isAuthenticated && user?.role === 'patient') {
      navigate('/patient/dashboard', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const onSubmit = async ({ confirmPassword, ...payload }) => {
    setServerError('');
    try {
      await registerPatient({
        ...payload,
        dateOfBirth: payload.dateOfBirth || undefined,
      });
      navigate('/patient/dashboard', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Unable to register patient account.');
    }
  };

  return (
    <div className="min-h-screen bg-cream text-ink">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col justify-between px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/select-role')}
            >
              <ArrowLeft className="h-4 w-4" />
              All Roles
            </Button>
            <BrandLogo theme="patient" subtitle="Patient Registration" />
          </div>
          <SystemStatusPill theme="patient" />
        </header>

        <main className="my-8">
          <Card theme="patient" padding="p-6 sm:p-8" className="mx-auto max-w-2xl">
            <Badge theme="patient" variant="default">
              Patient Portal Onboarding
            </Badge>
            <h1 className="mt-3 font-display text-3xl font-bold text-forest-dark sm:text-4xl">
              Create your Patient Account
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              Your Medical Record Number (MRN) is automatically generated upon
              registration. Staff and clinical roles are provisioned by Hospital
              Administrators.
            </p>

            <form
              onSubmit={handleSubmit(onSubmit)}
              noValidate
              className="mt-6 grid gap-4 sm:grid-cols-2"
            >
              <div className="sm:col-span-2">
                <Input
                  label="Full Name"
                  placeholder="e.g. Nadia Mansoor"
                  icon={UserRound}
                  required
                  error={errors.fullName?.message}
                  {...register('fullName')}
                />
              </div>

              <Input
                label="Email Address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                icon={Mail}
                required
                error={errors.email?.message}
                {...register('email')}
              />

              <Input
                label="Phone Number"
                type="tel"
                placeholder="+1-555-0199"
                icon={Phone}
                error={errors.phone?.message}
                {...register('phone')}
              />

              <Input
                label="Date of Birth"
                type="date"
                error={errors.dateOfBirth?.message}
                {...register('dateOfBirth')}
              />

              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Gender"
                  error={errors.gender?.message}
                  options={[
                    { value: 'prefer_not_to_say', label: 'Prefer not to say' },
                    { value: 'female', label: 'Female' },
                    { value: 'male', label: 'Male' },
                    { value: 'other', label: 'Other' },
                  ]}
                  {...register('gender')}
                />
                <Select
                  label="Blood Group"
                  error={errors.bloodGroup?.message}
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
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Minimum 8 characters"
                icon={Lock}
                required
                error={errors.password?.message}
                rightElement={
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="rounded p-1 text-ink-muted hover:text-ink"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                }
                {...register('password')}
              />

              <Input
                label="Confirm Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Re-enter password"
                icon={Lock}
                required
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
              />

              {serverError && (
                <div
                  role="alert"
                  className="sm:col-span-2 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{serverError}</span>
                </div>
              )}

              <div className="sm:col-span-2 pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={isSubmitting}
                  className="w-full"
                >
                  Register Patient Account
                </Button>
              </div>
            </form>

            <div className="mt-6 border-t border-sage pt-4 text-center text-xs text-ink-muted">
              Already registered?{' '}
              <Link
                to="/login?role=patient"
                className="font-semibold text-forest underline-offset-4 hover:underline"
              >
                Sign in to Patient Portal
              </Link>
            </div>
          </Card>
        </main>
      </div>
    </div>
  );
}
