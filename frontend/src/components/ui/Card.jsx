import React from 'react';

export function Card({
  children,
  theme = 'patient',
  className = '',
  padding = 'p-6',
  ...props
}) {
  const themeStyles =
    theme === 'admin'
      ? 'bg-cmd-panel border border-cmd-border text-cmd-text shadow-card-dark'
      : 'bg-white border border-sage-border/70 text-ink shadow-card';

  return (
    <div
      className={`rounded-card ${themeStyles} ${padding} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className = '' }) {
  return <div className={`mb-4 ${className}`}>{children}</div>;
}

export function CardTitle({ children, theme = 'patient', className = '' }) {
  return (
    <h3
      className={`font-display text-xl font-semibold tracking-tight ${
        theme === 'admin' ? 'text-cmd-text' : 'text-forest-dark'
      } ${className}`}
    >
      {children}
    </h3>
  );
}

export function CardDescription({
  children,
  theme = 'patient',
  className = '',
}) {
  return (
    <p
      className={`mt-1 text-sm ${
        theme === 'admin' ? 'text-cmd-muted' : 'text-ink-muted'
      } ${className}`}
    >
      {children}
    </p>
  );
}

export function CardContent({ children, className = '' }) {
  return <div className={className}>{children}</div>;
}

export function CardFooter({ children, theme = 'patient', className = '' }) {
  return (
    <div
      className={`mt-5 pt-4 border-t ${
        theme === 'admin' ? 'border-cmd-border' : 'border-sage/80'
      } ${className}`}
    >
      {children}
    </div>
  );
}
