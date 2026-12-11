import React from 'react';

/**
 * Minimal MediSphere emblem combining an orbital sphere with a centered clinical cross.
 */
export function MediSphereEmblem({
  className = 'h-7 w-7',
  color = '#174B3C',
  accentColor = '#88C9B5',
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <circle
        cx="18"
        cy="18"
        r="14.5"
        stroke={color}
        strokeWidth="2.1"
      />
      <ellipse
        cx="18"
        cy="18"
        rx="7.5"
        ry="14.5"
        stroke={accentColor}
        strokeWidth="1.5"
        strokeOpacity="0.85"
      />
      <path
        d="M4.5 18H31.5"
        stroke={accentColor}
        strokeWidth="1.3"
        strokeOpacity="0.55"
      />
      <path
        d="M16 11H20V16H25V20H20V25H16V20H11V16H16V11Z"
        fill={color}
      />
    </svg>
  );
}

// Preserved export alias for backward compatibility across imports
export const NexusEmblem = MediSphereEmblem;

export function BrandLogo({
  theme = 'patient',
  subtitle = 'Integrated Hospital Management',
  size = 'md',
}) {
  const isAdmin = theme === 'admin';
  const primaryColor = isAdmin ? '#88C9B5' : '#174B3C';
  const accentColor = isAdmin ? '#BCE3D6' : '#236350';

  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`flex items-center justify-center rounded-xl ${
          size === 'lg' ? 'h-11 w-11' : 'h-9 w-9'
        } ${
          isAdmin
            ? 'bg-cmd-mint/10 border border-cmd-mint/25'
            : 'bg-sage/85 border border-sage-border/80'
        }`}
      >
        <MediSphereEmblem
          className={size === 'lg' ? 'h-6 w-6' : 'h-5 w-5'}
          color={primaryColor}
          accentColor={accentColor}
        />
      </div>
      <div className="leading-tight">
        <span
          className={`block font-display font-bold tracking-tight ${
            size === 'lg' ? 'text-2xl' : 'text-xl'
          } ${isAdmin ? 'text-cmd-text' : 'text-forest-dark'}`}
        >
          MediSphere
        </span>
        {subtitle && (
          <span
            className={`block text-[10px] font-medium tracking-wider ${
              isAdmin ? 'text-cmd-muted' : 'text-ink-muted'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
}
