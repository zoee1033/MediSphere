import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  theme = 'patient',
  maxWidth = 'max-w-lg',
}) {
  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isAdmin = theme === 'admin';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full ${maxWidth} rounded-2xl border p-6 shadow-2xl ${
          isAdmin
            ? 'bg-cmd-panel border-cmd-border text-cmd-text'
            : 'bg-white border-sage-border text-ink'
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="modal-title"
              className={`font-display text-2xl font-semibold ${
                isAdmin ? 'text-cmd-text' : 'text-forest-dark'
              }`}
            >
              {title}
            </h2>
            {description && (
              <p
                className={`mt-1 text-sm ${
                  isAdmin ? 'text-cmd-muted' : 'text-ink-muted'
                }`}
              >
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className={`rounded-lg p-1.5 transition-colors ${
              isAdmin
                ? 'text-cmd-muted hover:bg-cmd-panelHover hover:text-cmd-text'
                : 'text-ink-muted hover:bg-sage/60 hover:text-ink'
            }`}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5">{children}</div>

        {footer && (
          <div
            className={`mt-6 flex items-center justify-end gap-3 border-t pt-4 ${
              isAdmin ? 'border-cmd-border' : 'border-sage'
            }`}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
