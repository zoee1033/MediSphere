import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Eye, IndianRupee, Receipt } from 'lucide-react';
import {
  fetchBillingRecords,
  updateBillingStatus,
} from '../../services/clinicalService';
import { formatINR, getInvoiceTotals } from '../../utils/currency';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  Input,
  Modal,
  StatCard,
} from '../../components/ui';

export function ReceptionistBillingPage() {
  const [data, setData] = useState({ items: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [partialTarget, setPartialTarget] = useState(null);
  const [partialAmount, setPartialAmount] = useState('');
  const [discountAmount, setDiscountAmount] = useState('0');
  const [detailTarget, setDetailTarget] = useState(null);

  const loadBilling = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBillingRecords();
      setData(res.data || { items: [], summary: {} });
    } catch (err) {
      setError(err.message || 'Unable to load billing records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  const handleStatusUpdate = async (recordId, payload) => {
    setBusyId(recordId);
    setError(null);
    try {
      await updateBillingStatus(recordId, payload);
      loadBilling();
    } catch (err) {
      setError(err.message || 'Failed to update invoice.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSavePartialPayment = async (e) => {
    e.preventDefault();
    if (!partialTarget) return;
    await handleStatusUpdate(partialTarget._id, {
      paymentStatus: 'PARTIALLY_PAID',
      paidAmount: Number(partialAmount || 0),
      discountAmount: Number(discountAmount || 0),
    });
    setPartialTarget(null);
  };

  const summary = data.summary || {};

  const columns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice #',
      render: (row) => (
        <div>
          <span className="font-mono text-xs font-semibold text-forest-dark">
            {row.billing?.invoiceNumber || '—'}
          </span>
          <p className="text-[11px] text-ink-muted">
            {row.recordType === 'ADMISSION' ? 'Admission' : 'Consultation'}
          </p>
        </div>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (row) => (
        <div>
          <p className="font-medium text-ink">
            {row.patient?.user?.fullName || row.patient?.walkInName}
          </p>
          <p className="font-mono text-xs text-ink-muted">{row.patient?.mrn}</p>
        </div>
      ),
    },
    {
      key: 'totalAmount',
      label: 'Amount (INR)',
      render: (row) => {
        const t = getInvoiceTotals(row.billing);
        return (
          <div className="text-xs">
            <span className="font-mono text-sm font-semibold text-forest-dark">
              {formatINR(t.totalAmount)}
            </span>
            {t.paidAmount > 0 && t.balanceDue > 0 && (
              <p className="font-mono text-[11px] text-ink-muted">
                Paid {formatINR(t.paidAmount)} • Due {formatINR(t.balanceDue)}
              </p>
            )}
          </div>
        );
      },
    },
    {
      key: 'paymentStatus',
      label: 'Status',
      render: (row) => {
        const st = row.billing?.paymentStatus || 'PENDING';
        return (
          <Badge
            theme="patient"
            variant={
              st === 'PAID' || st === 'WAIVED'
                ? 'success'
                : st === 'PENDING'
                ? 'warning'
                : 'info'
            }
          >
            {st.replace('_', ' ')}
          </Badge>
        );
      },
    },
    {
      key: 'actions',
      label: 'Settlement',
      render: (row) => {
        const st = row.billing?.paymentStatus;
        return (
          <div className="flex flex-wrap gap-1.5">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setDetailTarget(row)}
            >
              <Eye className="h-3.5 w-3.5" />
            </Button>
            {st === 'PAID' || st === 'WAIVED' ? (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Settled
              </span>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="primary"
                  loading={busyId === row._id}
                  onClick={() =>
                    handleStatusUpdate(row._id, { paymentStatus: 'PAID' })
                  }
                >
                  Mark Paid
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  loading={busyId === row._id}
                  onClick={() => {
                    setPartialTarget(row);
                    setPartialAmount(String(row.billing?.paidAmount ?? 0));
                    setDiscountAmount(String(row.billing?.discountAmount ?? 0));
                  }}
                >
                  Partial
                </Button>
              </>
            )}
          </div>
        );
      },
    },
  ];

  const detailTotals = detailTarget ? getInvoiceTotals(detailTarget.billing) : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          theme="patient"
          label="Total Billed"
          value={loading ? '...' : formatINR(summary.totalBilled ?? 0)}
          subtext="All generated invoices (INR)"
          icon={Receipt}
        />
        <StatCard
          theme="patient"
          label="Collected"
          value={loading ? '...' : formatINR(summary.totalPaid ?? 0)}
          subtext="Collected payments"
          icon={IndianRupee}
        />
        <StatCard
          theme="patient"
          label="Outstanding"
          value={loading ? '...' : formatINR(summary.totalPending ?? 0)}
          subtext="Awaiting settlement"
          icon={CreditCard}
        />
      </div>

      <Card theme="patient">
        <CardHeader>
          <CardTitle theme="patient">Front Desk Billing &amp; Settlement (₹)</CardTitle>
          <CardDescription theme="patient">
            Record full or partial INR payments, apply authorized discounts, and
            inspect itemized patient invoices.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTable
            theme="patient"
            keyField="_id"
            columns={columns}
            data={data.items || []}
            loading={loading}
            error={error}
            onRetry={loadBilling}
            emptyTitle="No invoices generated yet"
            emptyDescription="Invoices appear automatically when doctors complete consultations or admissions."
          />
        </CardContent>
      </Card>

      {/* Partial Payment / Discount Modal */}
      <Modal
        isOpen={Boolean(partialTarget)}
        onClose={() => setPartialTarget(null)}
        theme="patient"
        title={`Partial Settlement — ${partialTarget?.billing?.invoiceNumber || ''}`}
        description={`Invoice Total: ${formatINR(
          partialTarget?.billing?.totalAmount ?? 0
        )}`}
      >
        <form onSubmit={handleSavePartialPayment} className="space-y-4">
          <Input
            label="Paid Amount (₹)"
            type="number"
            min="0"
            value={partialAmount}
            onChange={(e) => setPartialAmount(e.target.value)}
            required
          />
          <Input
            label="Discount Amount (₹)"
            type="number"
            min="0"
            value={discountAmount}
            onChange={(e) => setDiscountAmount(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPartialTarget(null)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={busyId === partialTarget?._id}
            >
              Save Payment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Itemized Invoice View */}
      <Modal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        theme="patient"
        title={`Itemized Invoice — ${detailTarget?.billing?.invoiceNumber || ''}`}
        description={detailTarget?.diagnosis || ''}
      >
        {detailTarget && detailTotals && (
          <div className="space-y-3 text-xs">
            {(detailTotals.lineItems || []).map((li, i) => (
              <div
                key={i}
                className="flex justify-between rounded-xl border border-sage bg-cream-soft p-2.5"
              >
                <span>
                  {li.description} (x{li.quantity})
                </span>
                <span className="font-mono font-semibold">
                  {formatINR(li.amount)}
                </span>
              </div>
            ))}
            <div className="flex justify-between border-t border-sage pt-2 text-sm font-bold text-forest-dark">
              <span>Total</span>
              <span className="font-mono">{formatINR(detailTotals.totalAmount)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
