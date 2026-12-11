import React from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, LogOut, UserPlus } from 'lucide-react';
import { ROLE_DEFINITIONS, getRoleById } from '../config/roles';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/layout/BrandLogo';
import { Button, SystemStatusPill } from '../components/ui';

const ROLE_CARD_META = {
  patient: {
    tagline: 'Your health, our priority',
    iconBg: 'bg-emerald-50 text-forest ring-1 ring-emerald-200/70',
  },
  doctor: {
    tagline: 'Care with confidence',
    iconBg: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/70',
  },
  nurse: {
    tagline: 'Support that heals',
    iconBg: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200/70',
  },
  receptionist: {
    tagline: 'Keep things moving',
    iconBg: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70',
  },
  department_head: {
    tagline: 'Insights for better care',
    iconBg: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70',
  },
  administrator: {
    tagline: 'Manage. Optimize. Grow.',
    iconBg: 'bg-emerald-950/10 text-forest-dark ring-1 ring-forest/20',
  },
};

export function RoleSelectionPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const authenticatedRole = user ? getRoleById(user.role) : null;

  return (
    <div className="relative min-h-screen overflow-hidden bg-cream text-ink flex flex-col justify-between">
      {/* Subtle botanical SVG corner accents matching editorial theme */}
      <svg
        className="pointer-events-none fixed -bottom-12 -right-12 h-72 w-72 text-forest/10"
        viewBox="0 0 200 200"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M180,190 C140,170 110,130 120,75 C150,95 175,135 180,190 Z" />
        <path d="M190,145 C140,135 90,100 85,45 C130,65 170,95 190,145 Z" />
      </svg>

      <header className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 pt-6 sm:px-8">
        <BrandLogo
          theme="patient"
          subtitle="Integrated Hospital Management and Operations System"
        />

        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden sm:block">
            <SystemStatusPill theme="patient" />
          </div>
          {isAuthenticated && authenticatedRole ? (
            <>
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate(authenticatedRole.dashboardRoute)}
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Open {authenticatedRole.title} Portal
              </Button>
              <Button variant="outline" size="sm" onClick={logout}>
                <LogOut className="h-3.5 w-3.5" />
                Sign Out
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate('/register')}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Create Patient Account
            </Button>
          )}
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-5xl px-5 py-10 sm:px-8">
        <div className="flex flex-col items-center text-center relative">
          <p className="hidden md:block absolute -top-2 right-0 -rotate-3 font-script text-xl italic text-amber-800/75">
            Same Care, Different Perspectives
          </p>

          <h1 className="font-display text-4xl font-semibold tracking-tight text-forest-dark sm:text-5xl">
            Choose Your Portal
          </h1>
          <p className="mt-2.5 text-sm text-ink-muted sm:text-base">
            Different roles. A unified mission.
          </p>
        </div>

        {/* 3x2 Role Portal Grid matching reference */}
        <section
          aria-label="Choose your MediSphere portal"
          className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {ROLE_DEFINITIONS.map((role) => {
            const Icon = role.icon;
            const meta = ROLE_CARD_META[role.id] || ROLE_CARD_META.patient;

            return (
              <button
                key={role.id}
                type="button"
                onClick={() => navigate(`/login?role=${role.id}`)}
                className="group flex flex-col items-center justify-center rounded-2xl border border-sage-border/80 bg-white/95 px-6 py-8 text-center shadow-card transition-all duration-200 hover:-translate-y-1 hover:border-forest/50 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
              >
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${meta.iconBg}`}
                >
                  <Icon className="h-7 w-7" aria-hidden="true" />
                </div>

                <h2 className="mt-5 font-display text-2xl font-semibold text-forest-dark">
                  {role.title}
                </h2>
                <p className="mt-1 text-xs font-medium text-ink-muted">
                  {meta.tagline}
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-forest opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                  Enter Portal →
                </span>
              </button>
            );
          })}
        </section>
      </main>

      <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-5 pb-7 pt-2 sm:px-8">
        <p className="font-script text-lg italic text-ink-muted">
          &ldquo;Technology serves care,{' '}
          <span className="text-forest-dark">not the other way around.&rdquo;</span>
        </p>
        <p className="text-xs text-ink-subtle">
          MediSphere – Integrated Hospital Management and Operations System
        </p>
      </footer>
    </div>
  );
}
