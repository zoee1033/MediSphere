import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
} from 'lucide-react';
import { ROLE_DEFINITIONS, getRoleById } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import { MediSphereEmblem } from '../components/layout/BrandLogo';
import { Button, SystemStatusPill } from '../components/ui';

const loginSchema = z.object({
  role: z.enum([
    'patient',
    'doctor',
    'nurse',
    'receptionist',
    'department_head',
    'administrator',
  ]),
  email: z
    .string()
    .trim()
    .min(1, 'Email address is required')
    .email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { login, user, isAuthenticated } = useAuth();

  const initialRole = getRoleById(searchParams.get('role') || 'patient').id;
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [serverError, setServerError] = useState('');

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      role: initialRole,
      email: '',
      password: '',
    },
  });

  const watchedRoleId = watch('role');
  const activeRole = getRoleById(watchedRoleId);

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.mustChangePassword) {
        navigate('/force-password-change', { replace: true });
        return;
      }
      const target =
        location.state?.from || getRoleById(user.role).dashboardRoute;
      navigate(target, { replace: true });
    }
  }, [isAuthenticated, user, location.state, navigate]);

  useEffect(() => {
    const paramRole = searchParams.get('role');
    if (paramRole && paramRole !== watchedRoleId) {
      setValue('role', getRoleById(paramRole).id);
    }
  }, [searchParams, setValue, watchedRoleId]);

  const onRoleChange = (e) => {
    const nextRole = e.target.value;
    setValue('role', nextRole, { shouldValidate: true });
    setSearchParams({ role: nextRole });
    setServerError('');
  };

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const session = await login(values);
      if (session.user?.mustChangePassword) {
        navigate('/force-password-change', { replace: true });
        return;
      }
      const roleDef = getRoleById(session.user.role);
      navigate(roleDef.dashboardRoute, { replace: true });
    } catch (err) {
      setServerError(err.message || 'Authentication failed.');
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-forest-dark text-white">
      {/* Full-bleed Architectural Campus Hero Backdrop */}
      <img
        src="/images/hospital-campus-day.jpg"
        alt="MediSphere modern sunlit campus"
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0E2823]/80 via-[#10332C]/55 to-[#0E2823]/45" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-7xl flex-col justify-between px-5 py-6 sm:px-8 lg:px-12">
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/select-role')}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-md transition hover:bg-white/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Portals
            </button>
          </div>
          <SystemStatusPill theme="admin" />
        </header>

        {/* Main Split Editorial Layout matching reference */}
        <main className="my-8 grid items-center gap-10 lg:grid-cols-12">
          {/* Left Editorial Identity */}
          <div className="flex flex-col justify-between space-y-10 lg:col-span-6">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/95 shadow-lg">
                <MediSphereEmblem className="h-7 w-7" color="#174B3C" accentColor="#236350" />
              </div>
              <div>
                <p className="font-display text-3xl font-bold tracking-tight text-white">
                  MediSphere
                </p>
                <p className="text-xs font-medium tracking-wide text-white/85">
                  Integrated Hospital Management and Operations System
                </p>
              </div>
            </div>

            <div className="max-w-lg pt-4 lg:pt-16">
              <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
                A Healthier Tomorrow, Together.
              </h1>
              <p className="mt-4 text-sm leading-relaxed text-white/85 sm:text-base">
                Intelligent Hospital Management for a{' '}
                <span className="font-script text-lg italic text-cmd-mintSoft">
                  Better World
                </span>
              </p>
            </div>
          </div>

          {/* Right Floating White Login Card */}
          <div className="lg:col-span-6 flex justify-center lg:justify-end">
            <div className="w-full max-w-md rounded-3xl bg-white p-7 text-ink shadow-2xl sm:p-9">
              <div className="text-center">
                <h2 className="font-display text-3xl font-bold text-forest-dark">
                  Welcome Back
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Sign in to continue to {activeRole.title} Portal
                </p>
              </div>

              <form
                onSubmit={handleSubmit(onSubmit)}
                noValidate
                className="mt-6 space-y-4"
              >
                <div>
                  <label
                    htmlFor="login-role"
                    className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-ink-muted"
                  >
                    Portal Role
                  </label>
                  <select
                    id="login-role"
                    value={watchedRoleId}
                    onChange={onRoleChange}
                    className="w-full rounded-xl border border-sage-border bg-cream-soft/70 px-3.5 py-2.5 text-sm font-medium text-forest-dark focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/20"
                  >
                    {ROLE_DEFINITIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title} — {r.badge}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-xs font-medium text-ink-muted"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@medisphere.org"
                      className="w-full rounded-xl border border-sage-border bg-cream-soft/50 py-2.5 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink-subtle focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/20"
                      {...register('email')}
                    />
                  </div>
                  {errors.email && (
                    <p className="mt-1 text-xs text-red-600">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="mb-1.5 block text-xs font-medium text-ink-muted"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-sage-border bg-cream-soft/50 py-2.5 pl-10 pr-10 text-sm text-ink placeholder:text-ink-subtle focus:border-forest focus:bg-white focus:outline-none focus:ring-2 focus:ring-forest/20"
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {errors.password && (
                    <p className="mt-1 text-xs text-red-600">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-2 text-ink-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-sage-border text-forest focus:ring-forest"
                    />
                    Remember me
                  </label>
                  <Link
                    to="/select-role"
                    className="font-medium text-forest hover:underline"
                  >
                    Switch portal
                  </Link>
                </div>

                {serverError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{serverError}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={isSubmitting}
                  className="w-full rounded-xl bg-forest hover:bg-forest-dark"
                >
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </form>

              <p className="mt-6 text-center text-xs text-ink-muted">
                New here?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-forest hover:underline"
                >
                  Create an account
                </Link>
              </p>
            </div>
          </div>
        </main>

        {/* Bottom Tagline matching reference */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 pt-4 text-xs text-white/80">
          <div className="flex items-center gap-3 tracking-wide">
            <span>Care</span>
            <span>•</span>
            <span>Operations</span>
            <span>•</span>
            <span>People</span>
            <span>•</span>
            <span>Possibilities</span>
          </div>
          <span>JWT &amp; Audit-Verified Access</span>
        </footer>
      </div>
    </div>
  );
}
