import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Printer,
} from 'lucide-react';
import { Badge, Button, Modal } from '../ui';

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPlainTextSlip(credentials) {
  const expiresLabel = credentials.expiresAt
    ? new Date(credentials.expiresAt).toLocaleString('en-IN')
    : '72 hours';
  return [
    '====================================================',
    'MEDISPHERE - STAFF INITIAL CREDENTIAL SLIP (PRIVATE)',
    '====================================================',
    `Staff Name       : ${credentials.fullName}`,
    `Role             : ${String(credentials.role || '').toUpperCase()}`,
    `Employee ID      : ${credentials.employeeId || 'N/A'}`,
    `Department       : ${credentials.departmentName || 'Assigned Department'}`,
    `Login Email      : ${credentials.email}`,
    `Temporary Pass   : ${credentials.temporaryPassword}`,
    `Expires On       : ${expiresLabel}`,
    '----------------------------------------------------',
    'SECURITY NOTICE:',
    '1. This temporary credential is shown only once.',
    '2. You must change this password upon first sign-in.',
    '3. Do not share or store in public locations.',
    '====================================================',
  ].join('\n');
}

export function CredentialConfirmationModal({
  isOpen,
  onClose,
  credentials,
  mode = 'onboard',
}) {
  const [copied, setCopied] = useState(false);
  const [showPassword, setShowPassword] = useState(true);

  if (!credentials) return null;

  const expiresLabel = credentials.expiresAt
    ? new Date(credentials.expiresAt).toLocaleString('en-IN')
    : '72 hours from issuance';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextSlip(credentials));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleDownload = () => {
    const content = buildPlainTextSlip(credentials);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medisphere-credential-${credentials.employeeId || 'staff'}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handlePrint = () => {
    const win = window.open('', '_blank', 'width=640,height=720');
    if (!win) return;
    win.document.write(`<!doctype html>
<html>
  <head>
    <title>MediSphere Credential Slip - ${escapeHtml(credentials.fullName)}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; padding: 32px; color: #102B2B; }
      .card { border: 2px solid #174B3C; border-radius: 14px; padding: 24px; max-width: 520px; }
      h1 { margin: 0 0 4px; font-size: 20px; color: #174B3C; }
      .sub { font-size: 12px; color: #556; margin-bottom: 18px; }
      .row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #e5ede5; font-size: 13px; }
      .mono { font-family: ui-monospace, monospace; font-weight: 700; }
      .pw { background: #F5F1E8; padding: 10px 14px; border-radius: 8px; margin-top: 14px; font-size: 15px; }
      .warn { margin-top: 16px; font-size: 12px; color: #92400e; background: #fef3c7; padding: 10px 12px; border-radius: 8px; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>MediSphere Staff Credential Slip</h1>
      <div class="sub">Integrated Hospital Management &amp; Operations System</div>
      <div class="row"><span>Staff Member</span><strong>${escapeHtml(credentials.fullName)}</strong></div>
      <div class="row"><span>Role</span><strong>${escapeHtml(String(credentials.role || '').toUpperCase())}</strong></div>
      <div class="row"><span>Employee ID</span><span class="mono">${escapeHtml(credentials.employeeId)}</span></div>
      <div class="row"><span>Department</span><strong>${escapeHtml(credentials.departmentName)}</strong></div>
      <div class="row"><span>Login Email</span><span class="mono">${escapeHtml(credentials.email)}</span></div>
      <div class="row"><span>Valid Until</span><span>${escapeHtml(expiresLabel)}</span></div>
      <div class="pw">Temporary Password: <span class="mono">${escapeHtml(credentials.temporaryPassword)}</span></div>
      <div class="warn">First-login password change is mandatory. Temporary credentials cannot be retrieved again once closed.</div>
    </div>
    <script>window.print();</script>
  </body>
</html>`);
    win.document.close();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      theme="admin"
      title={
        mode === 'reset'
          ? 'Temporary Credentials Reissued'
          : 'Staff Onboarding Completed'
      }
      description="Deliver these initial login credentials securely. The plaintext password is never stored and cannot be viewed again after closing this window."
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <span>
            <strong>One-time display only:</strong> The staff member must change
            this temporary password on first sign-in. Expires on{' '}
            <span className="font-semibold">{expiresLabel}</span>.
          </span>
        </div>

        <div className="space-y-2.5 rounded-2xl border border-cmd-border bg-cmd-bg/80 p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="text-cmd-muted">Staff Name</span>
            <span className="font-semibold text-cmd-text">
              {credentials.fullName}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-cmd-muted">Role &amp; Department</span>
            <div className="flex items-center gap-2">
              <Badge theme="admin" variant="info">
                {credentials.role}
              </Badge>
              <span className="text-xs text-cmd-text">
                {credentials.departmentName}
              </span>
            </div>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-cmd-muted">Employee ID</span>
            <span className="font-mono text-xs text-cmd-mint">
              {credentials.employeeId}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-cmd-muted">Login Email</span>
            <span className="font-mono text-xs text-cmd-text">
              {credentials.email}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-cmd-mint/30 bg-cmd-panel px-3 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-cmd-mint">
              <KeyRound className="h-3.5 w-3.5" />
              Temporary Password
            </span>
            <div className="flex items-center gap-2">
              <span className="select-all font-mono text-sm font-bold tracking-wide text-white">
                {showPassword ? credentials.temporaryPassword : '••••••••••••'}
              </span>
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="text-cmd-muted hover:text-white"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-2">
            <Button theme="admin" variant="outline" size="sm" onClick={handleCopy}>
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied!
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Credentials
                </>
              )}
            </Button>
            <Button
              theme="admin"
              variant="outline"
              size="sm"
              onClick={handleDownload}
            >
              <Download className="h-3.5 w-3.5" />
              Download Slip
            </Button>
            <Button theme="admin" variant="outline" size="sm" onClick={handlePrint}>
              <Printer className="h-3.5 w-3.5" />
              Print Slip
            </Button>
          </div>
          <Button theme="admin" variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}
