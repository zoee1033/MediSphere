const DEMO_INR_TARIFFS = Object.freeze({
  currency: 'INR',
  disclaimer: 'Illustrative demonstration prices only, not official hospital tariffs.',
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
    STEP_DOWN: 2500,
    PRIVATE: 3500,
    ICU: 3500,
    CCU: 3500,
    ISOLATION: 3000,
    PEDIATRIC: 1800,
  },
});

function roundCurrency(value) {
  const n = Number(value || 0);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

function formatINR(amount) {
  const n = Number(amount || 0);
  const safe = Number.isFinite(n) ? n : 0;
  const hasDecimals = Math.abs(safe % 1) > 0.001;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(safe);
}

function computeInvoiceBreakdown({
  lineItems = [],
  discountAmount = 0,
  taxPercent = 0,
  paidAmount = 0,
  paymentStatus = 'PENDING',
} = {}) {
  const normalizedItems = (lineItems || []).map((item) => {
    const quantity = Math.max(1, Number(item.quantity || 1));
    const unitPrice = Math.max(0, roundCurrency(item.unitPrice || 0));
    const amount = roundCurrency(
      item.amount !== undefined ? item.amount : quantity * unitPrice
    );
    return {
      description: String(item.description || 'Hospital Service').trim(),
      category: item.category || 'CONSULTATION',
      quantity,
      unitPrice,
      amount,
    };
  });

  const subtotal = roundCurrency(
    normalizedItems.reduce((sum, item) => sum + item.amount, 0)
  );
  const safeDiscount = Math.min(subtotal, Math.max(0, roundCurrency(discountAmount)));
  const taxable = Math.max(0, roundCurrency(subtotal - safeDiscount));
  const safeTaxPercent = Math.max(0, Math.min(100, roundCurrency(taxPercent)));
  const taxAmount = roundCurrency((taxable * safeTaxPercent) / 100);
  const totalAmount = roundCurrency(taxable + taxAmount);

  let resolvedPaid = Math.min(totalAmount, Math.max(0, roundCurrency(paidAmount)));
  let resolvedStatus = paymentStatus;

  if (totalAmount === 0 && paymentStatus === 'PENDING') {
    resolvedStatus = 'WAIVED';
  } else if (paymentStatus === 'PAID') {
    resolvedPaid = totalAmount;
  } else if (paymentStatus === 'WAIVED') {
    resolvedPaid = 0;
  } else if (resolvedPaid >= totalAmount && totalAmount > 0) {
    resolvedPaid = totalAmount;
    resolvedStatus = 'PAID';
  } else if (resolvedPaid > 0 && resolvedPaid < totalAmount) {
    resolvedStatus = 'PARTIALLY_PAID';
  }

  return {
    currency: 'INR',
    lineItems: normalizedItems,
    subtotal,
    discountAmount: safeDiscount,
    taxPercent: safeTaxPercent,
    taxAmount,
    totalAmount,
    paidAmount: resolvedPaid,
    balanceDue: Math.max(0, roundCurrency(totalAmount - resolvedPaid)),
    paymentStatus: resolvedStatus,
  };
}

module.exports = {
  DEMO_INR_TARIFFS,
  roundCurrency,
  formatINR,
  computeInvoiceBreakdown,
};
