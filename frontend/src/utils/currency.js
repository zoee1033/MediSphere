export const DEMO_INR_TARIFFS = Object.freeze({
  currency: 'INR',
  consultations: {
    GENERAL: 500,
    SPECIALIST: 800,
    EMERGENCY: 1200,
    FOLLOW_UP: 300,
  },
  diagnostics: {
    CBC: 350,
    X_RAY: 600,
    ECG: 400,
    ULTRASOUND: 1200,
  },
  wardsPerDay: {
    GENERAL: 1500,
    PRIVATE: 3500,
  },
});

export function formatINR(amount) {
  const num = Number(amount ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  const hasDecimals = Math.abs(safe % 1) > 0.001;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

export function getInvoiceTotals(billing = {}) {
  const totalAmount = Number(billing.totalAmount ?? 0);
  const subtotal = Number(billing.subtotal ?? totalAmount);
  const discountAmount = Number(billing.discountAmount ?? 0);
  const taxPercent = Number(billing.taxPercent ?? 0);
  const taxAmount = Number(billing.taxAmount ?? 0);
  const paidAmount =
    billing.paymentStatus === 'PAID'
      ? totalAmount
      : Number(billing.paidAmount ?? 0);
  const balanceDue =
    billing.paymentStatus === 'WAIVED'
      ? 0
      : Math.max(0, totalAmount - paidAmount);

  return {
    currency: billing.currency || 'INR',
    subtotal,
    discountAmount,
    taxPercent,
    taxAmount,
    totalAmount,
    paidAmount,
    balanceDue,
    lineItems: billing.lineItems || [],
  };
}
