import React from 'react';
import { Modal } from './Modal';
import { Button } from './Button';

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm Action',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'primary',
  theme = 'patient',
  loading = false,
}) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      theme={theme}
      maxWidth="max-w-md"
      footer={
        <>
          <Button
            variant="outline"
            theme={theme}
            onClick={onClose}
            disabled={loading}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={variant}
            theme={theme}
            onClick={onConfirm}
            loading={loading}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p
        className={`text-sm leading-relaxed ${
          theme === 'admin' ? 'text-cmd-muted' : 'text-ink-muted'
        }`}
      >
        {message}
      </p>
    </Modal>
  );
}
