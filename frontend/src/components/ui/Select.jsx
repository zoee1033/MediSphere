import React from 'react';
import { ChevronDown } from 'lucide-react';

export const Select = React.forwardRef(function Select(
  {
    id,
    label,
    error,
    helperText,
    options = [],
    placeholder,
    theme = 'patient',
    className = '',
    ...props
  },
  ref
) {
  const selectId = id || props.name;
  const isAdmin = theme === 'admin';

  return (
    <div className="space-y-1.5">
      {label && (
        <label
          htmlFor={selectId}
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
        <select
          ref={ref}
          id={selectId}
          aria-invalid={Boolean(error)}
          className={`w-full appearance-none rounded-xl border py-2.5 pl-3.5 pr-10 text-sm transition-colors focus:outline-none focus:ring-2 ${
            isAdmin
              ? 'bg-cmd-bg border-cmd-border text-cmd-text focus:border-cmd-mint focus:ring-cmd-mint/30'
              : 'bg-white border-sage-border text-ink focus:border-forest focus:ring-forest/20'
          } ${error ? 'border-red-500' : ''} ${className}`}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 ${
            isAdmin ? 'text-cmd-muted' : 'text-ink-muted'
          }`}
          aria-hidden="true"
        />
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}
      {!error && helperText && (
        <p className={`text-xs ${isAdmin ? 'text-cmd-muted' : 'text-ink-muted'}`}>
          {helperText}
        </p>
      )}
    </div>
  );
});
