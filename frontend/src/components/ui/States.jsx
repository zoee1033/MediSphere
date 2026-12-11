import React from 'react';
import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import { Button } from './Button';

export function LoadingState({
  label = 'Loading clinical data...',
  theme = 'patient',
  className = '',
}) {
  const isAdmin = theme === 'admin';
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-card border p-10 text-center ${
        isAdmin
          ? 'bg-cmd-panel/60 border-cmd-border text-cmd-muted'
          : 'bg-white border-sage-border text-ink-muted'
      } ${className}`}
      role="status"
      aria-live="polite"
    >
      <Loader2
        className={`h-7 w-7 animate-spin ${
          isAdmin ? 'text-cmd-mint' : 'text-forest'
        }`}
      />
      <p className="mt-3 text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({
  icon: Icon = Inbox,
  title = 'No records found',
  description = 'Items will appear here once created or synchronized.',
  actionLabel,
  onAction,
  theme = 'patient',
  className = '',
}) {
  const isAdmin = theme === 'admin';
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-card border border-dashed p-10 text-center ${
        isAdmin
          ? 'bg-cmd-panel/40 border-cmd-border text-cmd-muted'
          : 'bg-cream-soft border-sage-border text-ink-muted'
      } ${className}`}
    >
      <div
        className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
          isAdmin ? 'bg-cmd-bg text-cmd-mint' : 'bg-sage text-forest'
        }`}
      >
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h4
        className={`mt-4 font-display text-xl font-semibold ${
          isAdmin ? 'text-cmd-text' : 'text-forest-dark'
        }`}
      >
        {title}
      </h4>
      <p className="mt-1.5 max-w-md text-sm">{description}</p>
      {actionLabel && onAction && (
        <Button
          variant="secondary"
          theme={theme}
          onClick={onAction}
          className="mt-5"
        >
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load section',
  message = 'An unexpected error occurred while fetching data.',
  onRetry,
  theme = 'patient',
  className = '',
}) {
  const isAdmin = theme === 'admin';
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center rounded-card border p-8 text-center ${
        isAdmin
          ? 'bg-red-950/30 border-red-500/30 text-red-200'
          : 'bg-red-50/70 border-red-200 text-red-900'
      } ${className}`}
    >
      <AlertTriangle className="h-7 w-7 text-red-500" aria-hidden="true" />
      <h4 className="mt-3 font-display text-xl font-semibold">{title}</h4>
      <p className="mt-1 max-w-md text-sm opacity-90">{message}</p>
      {onRetry && (
        <Button
          variant="outline"
          theme={theme}
          onClick={onRetry}
          className="mt-4"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </Button>
      )}
    </div>
  );
}
