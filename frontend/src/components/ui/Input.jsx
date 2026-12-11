import React from 'react';

export const Input = React.forwardRef(function Input(
  {
    id,
    label,
    error,
    helperText,
    icon: Icon,
    rightElement,
    theme = 'patient',
    className = '',
    ...props
  },
  ref
) {
  const inputId = id || props.name;
  const isAdmin = theme === 'admin';

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className={`block text-sm font-medium ${
            isAdmin ? 'text-cmd-text' : 'text-ink'
          }`}
        >
          {label}
          {props.required && (
            <span className="ml-1 text-red-500" aria-hidden="true">
              *
            </span>
          )}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon
            className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${
              isAdmin ? 'text-cmd-muted' : 'text-ink-subtle'
            }`}
            aria-hidden="true"
          />
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error
              ? `${inputId}-error`
              : helperText
              ? `${inputId}-helper`
              : undefined
          }
          className={`w-full rounded-xl border text-sm transition-colors focus:outline-none focus:ring-2 ${
            Icon ? 'pl-10' : 'pl-3.5'
          } ${rightElement ? 'pr-10' : 'pr-3.5'} py-2.5 ${
            isAdmin
              ? 'bg-cmd-bg border-cmd-border text-cmd-text placeholder:text-cmd-muted/60 focus:border-cmd-mint focus:ring-cmd-mint/30'
              : 'bg-white border-sage-border text-ink placeholder:text-ink-subtle/70 focus:border-forest focus:ring-forest/20'
          } ${error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''} ${className}`}
          {...props}
        />
        {rightElement && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2">
            {rightElement}
          </div>
        )}
      </div>
      {error && (
        <p
          id={`${inputId}-error`}
          role="alert"
          className="text-xs font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      )}
      {!error && helperText && (
        <p
          id={`${inputId}-helper`}
          className={`text-xs ${isAdmin ? 'text-cmd-muted' : 'text-ink-muted'}`}
        >
          {helperText}
        </p>
      )}
    </div>
  );
});
