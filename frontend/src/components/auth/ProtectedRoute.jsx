import React from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getRoleById } from '../../config/roles';
import { Button, Card, LoadingState } from '../ui';

export function ProtectedRoute({
  allowedRoles = [],
  allowTempPassword = false,
  children,
}) {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream p-6">
        <LoadingState
          theme="patient"
          label="Verifying MediSphere session..."
          className="w-full max-w-md"
        />
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  if (user.mustChangePassword && !allowTempPassword) {
    return <Navigate to="/force-password-change" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const ownRole = getRoleById(user.role);
    const isAdminTheme = ownRole.theme === 'admin';

    return (
      <div
        className={`flex min-h-screen items-center justify-center p-6 ${
          isAdminTheme ? 'bg-cmd-bg text-cmd-text' : 'bg-cream text-ink'
        }`}
      >
        <Card
          theme={ownRole.theme}
          className="max-w-md text-center"
          padding="p-8"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/15 text-red-500">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold">
            Access Restricted
          </h1>
          <p
            className={`mt-2 text-sm ${
              isAdminTheme ? 'text-cmd-muted' : 'text-ink-muted'
            }`}
          >
            Your signed-in role (<strong>{ownRole.title}</strong>) does not
            have permission to access this portal route.
          </p>
          <Button
            theme={ownRole.theme}
            className="mt-6"
            onClick={() => navigate(ownRole.dashboardRoute)}
          >
            <ArrowLeft className="h-4 w-4" />
            Return to {ownRole.title} Dashboard
          </Button>
        </Card>
      </div>
    );
  }

  return children;
}
