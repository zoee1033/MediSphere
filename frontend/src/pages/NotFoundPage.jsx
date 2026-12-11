import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Card } from '../components/ui';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen items-center justify-center bg-cream px-4">
      <Card theme="patient" className="max-w-md text-center" padding="p-8">
        <p className="font-mono text-xs font-semibold uppercase tracking-widest text-forest">
          404 — Route Not Found
        </p>
        <h1 className="mt-2 font-display text-4xl font-bold text-forest-dark">
          Page Unavailable
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          The requested MediSphere route does not exist. Return to role
          selection to open a valid portal.
        </p>
        <Button
          className="mt-6"
          variant="primary"
          onClick={() => navigate('/select-role')}
        >
          <ArrowLeft className="h-4 w-4" />
          Go to Role Selection
        </Button>
      </Card>
    </div>
  );
}
