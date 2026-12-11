import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, Menu, UserCog, X } from 'lucide-react';
import { getNavItemsForRole, getRoleById } from '../../config/roles';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from './BrandLogo';
import { NotificationBell } from './NotificationBell';
import { Badge, SystemStatusPill } from '../ui';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('') || 'AD';
}

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, profile, logout } = useAuth();
  const navigate = useNavigate();

  const activeRole = getRoleById(user?.role || 'administrator');
  const navItems = getNavItemsForRole(activeRole.id);
  const identifierLabel = profile?.employeeId || activeRole.title;

  const handleLogout = async () => {
    await logout();
    navigate('/select-role', { replace: true });
  };

  const navContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto">
      <div>
        <div className="px-5 py-5 border-b border-cmd-border">
          <BrandLogo theme="admin" subtitle="Operations Redefined" />
        </div>

        <nav
          className="mt-4 space-y-1 px-3"
          aria-label="Hospital operations navigation"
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
                      ? 'bg-cmd-panelHover text-cmd-mint border border-cmd-mint/30 shadow-sm'
                      : 'text-cmd-muted hover:bg-cmd-panelHover/60 hover:text-cmd-text'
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

      <div className="space-y-2.5 border-t border-cmd-border p-4">
        <button
          type="button"
          onClick={() => {
            setSidebarOpen(false);
            navigate('/profile');
          }}
          className="flex w-full items-center gap-3 rounded-xl border border-cmd-border bg-cmd-bg/80 px-3 py-2.5 text-left transition hover:border-cmd-mint/40"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cmd-mint/20 text-xs font-bold text-cmd-mint">
            {getInitials(user?.fullName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-cmd-text">
              {user?.fullName}
            </p>
            <p className="truncate font-mono text-[10px] text-cmd-muted">
              {identifierLabel}
            </p>
          </div>
          <UserCog className="h-4 w-4 text-cmd-muted" />
        </button>

        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-cmd-muted transition hover:bg-red-500/15 hover:text-red-300"
        >
          <LogOut className="h-4 w-4" />
          Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-cmd-bg text-cmd-text flex">
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col border-r border-cmd-border bg-[#0C2020]">
        {navContent}
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-64 max-w-[85vw] flex-col bg-[#0C2020] border-r border-cmd-border shadow-2xl">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-cmd-muted hover:bg-cmd-panelHover"
            >
              <X className="h-5 w-5" />
            </button>
            {navContent}
          </aside>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 border-b border-cmd-border bg-cmd-bg/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-xl border border-cmd-border bg-cmd-panel p-2 text-cmd-text hover:bg-cmd-panelHover lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="font-display text-xl font-bold text-cmd-text sm:text-2xl">
                    Hospital {activeRole.id === 'administrator' ? 'Command Center' : 'Operations'}
                  </h1>
                  <Badge variant="success" theme="admin">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Live
                  </Badge>
                </div>
                <p className="hidden text-[11px] text-cmd-muted sm:block">
                  Live hospital operations. Smarter decisions. Better care.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden md:block">
                <SystemStatusPill theme="admin" compact />
              </div>
              <NotificationBell theme="admin" />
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
