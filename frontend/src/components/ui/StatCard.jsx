import React from 'react';
import { Card } from './Card';

export function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  theme = 'patient',
  accent,
}) {
  const isAdmin = theme === 'admin';

  return (
    <Card theme={theme} padding="p-5" className="relative overflow-hidden">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p
            className={`text-xs font-medium uppercase tracking-wider ${
              isAdmin ? 'text-cmd-muted' : 'text-ink-muted'
            }`}
          >
            {label}
          </p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              isAdmin ? 'text-cmd-text' : 'text-forest-dark'
            }`}
          >
            {value}
          </p>
          {subtext && (
            <p
              className={`mt-1.5 text-xs ${
                accent || (isAdmin ? 'text-cmd-mint' : 'text-forest')
              }`}
            >
              {subtext}
            </p>
          )}
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isAdmin
                ? 'bg-cmd-bg text-cmd-mint border border-cmd-border'
                : 'bg-sage text-forest'
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>
    </Card>
  );
}
