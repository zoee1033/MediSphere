import React from 'react';

const BADGE_VARIANTS = {
  patient: {
    default: 'bg-sage text-forest-dark border-sage-border',
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    warning: 'bg-amber-50 text-amber-800 border-amber-200',
    danger: 'bg-red-50 text-red-800 border-red-200',
    info: 'bg-sky-50 text-sky-800 border-sky-200',
    neutral: 'bg-cream-warm text-ink-muted border-sage-border',
  },
  admin: {
    default: 'bg-cmd-mint/15 text-cmd-mint border-cmd-mint/30',
    success: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    warning: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    danger: 'bg-red-500/15 text-red-300 border-red-500/30',
    info: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    neutral: 'bg-cmd-bg/60 text-cmd-muted border-cmd-border',
  },
};

export function Badge({
  children,
  variant = 'default',
  theme = 'patient',
  className = '',
}) {
  const palette = BADGE_VARIANTS[theme] || BADGE_VARIANTS.patient;
  const style = palette[variant] || palette.default;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${style} ${className}`}
    >
      {children}
    </span>
  );
}
