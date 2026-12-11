import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Search, UserCog, X } from 'lucide-react';
import { getNavItemsForRole, getRoleById, ROLES } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { NotificationBell } from './NotificationBell';
import { SystemStatusPill } from '../ui';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('') || 'HN';
}

export function PatientLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();

  const activeRole = getRoleById(user?.role || 'patient');
  const navItems = getNavItemsForRole(activeRole.id);
  const identifierLabel = profile?.mrn || profile?.employeeId || user?.email;

  const handleLogout = async () => {
    await logout();
    navigate('/select-role', { replace: true });
  };

  const handleHeaderSearch = (e) => {
    e.preventDefault();
    const q = headerSearch.trim();
    if (!q) return;
    if (activeRole.id === ROLES.PATIENT) {
      navigate(`/patient/doctors?search=${encodeURIComponent(q)}`);
    } else if (activeRole.id === ROLES.DOCTOR) {
      navigate('/doctor/patients');
    } else if (activeRole.id === ROLES.RECEPTIONIST) {
      navigate('/receptionist/appointments');
    } else {
      navigate('/nurse/beds');
    }
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto">
      <div>
        <div className="px-5 py-5 border-b border-sage/80">
          <BrandLogo theme="patient" subtitle={activeRole.badge} />
        </div>

        <nav
          className="mt-5 space-y-1 px-3"
          aria-label="Clinical portal navigation"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-forest text-white shadow-sm'
                      : 'text-ink-muted hover:bg-sage/75 hover:text-forest-dark'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2.5 border-t border-sage p-4">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            navigate('/profile');
          }}
          className="flex w-full items-center gap-3 rounded-xl bg-sage/55 px-3 py-2.5 text-left transition hover:bg-sage"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-white">
            {getInitials(user?.fullName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-forest-dark">
              {user?.fullName}
            </p>
            <p className="truncate font-mono text-[10px] text-ink-muted">
              {identifierLabel}
            </p>
          </div>
          <UserCog className="h-4 w-4 text-ink-muted" />
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-ink-muted transition hover:bg-red-50 hover:text-red-700"
        >
          <LogOut className="h-4 w-4" />
          Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream text-ink flex">
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col border-r border-sage-border/70 bg-cream-soft">
        {navContent}
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-64 max-w-[85vw] flex-col bg-cream-soft border-r border-sage-border shadow-xl">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-ink-muted hover:bg-sage"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-sage-border/60 bg-cream/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-xl border border-sage-border bg-white p-2 text-forest-dark hover:bg-sage lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <form
                onSubmit={handleHeaderSearch}
                className="relative hidden w-full max-w-md sm:block"
              >
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                <input
                  type="search"
                  value={headerSearch}
                  onChange={(e) => setHeaderSearch(e.target.value)}
                  placeholder="Search doctors, departments, services..."
                  aria-label="Search doctors, departments, services"
                  className="w-full rounded-full border border-sage-border/90 bg-white/95 py-2 pl-10 pr-4 text-xs text-ink placeholder:text-ink-subtle focus:border-forest focus:outline-none focus:ring-2 focus:ring-forest/15"
                />
              </form>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden xl:block">
                <SystemStatusPill theme="patient" compact />
              </div>
              <NotificationBell theme="patient" />
              <button
                type="button"
                onClick={() => navigate('/profile')}
                className="flex items-center gap-2.5 rounded-full border border-sage-border/80 bg-white py-1 pl-1.5 pr-3 text-left transition hover:border-forest/40"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-forest text-[11px] font-bold text-white">
                  {getInitials(user?.fullName)}
                </div>
                <div className="hidden sm:block leading-tight">
                  <p className="text-xs font-semibold text-forest-dark">
                    {user?.fullName}
                  </p>
                  <p className="text-[10px] text-ink-muted">{activeRole.title}</p>
                </div>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Outlet context={{ activeRole }} />
          </div>
        </main>
      </div>
    </div>
  );
}
