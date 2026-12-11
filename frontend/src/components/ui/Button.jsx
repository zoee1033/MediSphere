import React from 'react';
import { Loader2 } from 'lucide-react';

const VARIANT_STYLES = {
  patient: {
    primary:
      'bg-forest text-white hover:bg-forest-dark focus-visible:ring-forest shadow-sm',
    secondary:
      'bg-sage text-forest-dark hover:bg-sage-muted focus-visible:ring-forest',
    outline:
      'border border-sage-border bg-white text-ink hover:bg-cream-soft focus-visible:ring-forest',
    ghost: 'text-forest hover:bg-sage/60 focus-visible:ring-forest',
    danger:
      'bg-red-700 text-white hover:bg-red-800 focus-visible:ring-red-600 shadow-sm',
  },
  admin: {
    primary:
      'bg-cmd-mint text-cmd-bg font-semibold hover:bg-cmd-mintSoft focus-visible:ring-cmd-mint shadow-sm',
    secondary:
      'bg-cmd-panelHover text-cmd-text border border-cmd-border hover:bg-cmd-border/60 focus-visible:ring-cmd-mint',
    outline:
      'border border-cmd-border bg-transparent text-cmd-text hover:bg-cmd-panelHover focus-visible:ring-cmd-mint',
    ghost: 'text-cmd-mint hover:bg-cmd-panelHover focus-visible:ring-cmd-mint',
    danger:
      'bg-red-500/90 text-white hover:bg-red-600 focus-visible:ring-red-400 shadow-sm',
  },
};

const SIZE_STYLES = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
};

export const Button = React.forwardRef(function Button(
  {
    children,
    variant = 'primary',
    size = 'md',
    theme = 'patient',
    loading = false,
    disabled = false,
    className = '',
    type = 'button',
    ...props
  },
  ref
) {
  const themeMap = VARIANT_STYLES[theme] || VARIANT_STYLES.patient;
  const variantClass = themeMap[variant] || themeMap.primary;
  const sizeClass = SIZE_STYLES[size] || SIZE_STYLES.md;

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ${
        theme === 'admin'
          ? 'focus-visible:ring-offset-cmd-bg'
          : 'focus-visible:ring-offset-cream'
      } ${variantClass} ${sizeClass} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
});
