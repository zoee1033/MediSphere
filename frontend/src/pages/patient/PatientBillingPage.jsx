import React, { useCallback, useEffect, useState } from 'react';
import { CreditCard, Eye, IndianRupee, Receipt } from 'lucide-react';
import { fetchBillingRecords } from '../../services/clinicalService';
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
  Modal,
  StatCard,
} from '../../components/ui';

export function PatientBillingPage() {
  const [data, setData] = useState({ items: [], summary: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedInvoice, setSelectedInvoice] = useState(null);

  const loadBilling = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBillingRecords();
      setData(res.data || { items: [], summary: {} });
    } catch (err) {
      setError(err.message || 'Unable to load billing status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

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
            {row.recordType === 'ADMISSION' ? 'Inpatient Admission' : 'Consultation'}
          </p>
        </div>
      ),
    },
    {
      key: 'consultationNumber',
      label: 'Visit / Encounter',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-ink">{row.diagnosis}</p>
          <p className="text-xs text-ink-muted">
            {row.doctor?.user?.fullName || 'Clinical Team'} •{' '}
            {row.appointment?.appointmentNumber || row.consultationNumber} •{' '}
            {new Date(row.createdAt).toLocaleDateString('en-IN')}
          </p>
        </div>
      ),
    },
    {
      key: 'totalAmount',
      label: 'Total (INR)',
      render: (row) => {
        const totals = getInvoiceTotals(row.billing);
        return (
          <div className="text-xs">
            <span className="font-mono text-sm font-semibold text-forest-dark">
              {formatINR(totals.totalAmount)}
            </span>
            {totals.balanceDue > 0 && totals.paidAmount > 0 && (
              <p className="font-mono text-[11px] text-ink-muted">
                Due: {formatINR(totals.balanceDue)}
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
      label: 'Breakdown',
      render: (row) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => setSelectedInvoice(row)}
        >
          <Eye className="h-3.5 w-3.5" />
          View Invoice
        </Button>
      ),
    },
  ];

  const modalTotals = selectedInvoice
    ? getInvoiceTotals(selectedInvoice.billing)
    : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          theme="patient"
          label="Total Billed"
          value={loading ? '...' : formatINR(summary.totalBilled ?? 0)}
          subtext="All hospital invoices (INR)"
          icon={Receipt}
        />
        <StatCard
          theme="patient"
          label="Paid"
          value={loading ? '...' : formatINR(summary.totalPaid ?? 0)}
          subtext="Settled amounts"
          icon={IndianRupee}
        />
        <StatCard
          theme="patient"
          label="Balance Due"
          value={loading ? '...' : formatINR(summary.totalPending ?? 0)}
          subtext="Pending settlement"
          icon={CreditCard}
        />
      </div>

      <Card theme="patient">
        <CardHeader>
          <CardTitle theme="patient">Billing Status &amp; Itemized Invoices</CardTitle>
          <CardDescription theme="patient">
            Consultation, diagnostic, and ward stay charges billed in Indian
            Rupees (₹).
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
            emptyTitle="No invoices generated"
            emptyDescription="Invoices appear here once consultations or admissions are recorded."
          />
        </CardContent>
      </Card>

      <Modal
        isOpen={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        theme="patient"
        maxWidth="max-w-lg"
        title={`Invoice ${selectedInvoice?.billing?.invoiceNumber || ''}`}
        description={`${selectedInvoice?.diagnosis || ''} • ${
          selectedInvoice?.appointment?.appointmentNumber ||
          selectedInvoice?.consultationNumber ||
          ''
        }`}
      >
        {selectedInvoice && modalTotals && (
          <div className="space-y-4 text-xs">
            <div className="overflow-hidden rounded-xl border border-sage">
              <table className="min-w-full divide-y divide-sage text-left">
                <thead className="bg-cream-soft text-ink-muted">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Item</th>
                    <th className="px-3 py-2 font-semibold">Qty</th>
                    <th className="px-3 py-2 font-semibold text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sage/60 bg-white">
                  {(modalTotals.lineItems || []).map((li, idx) => (
                    <tr key={idx}>
                      <td className="px-3 py-2">
                        <p className="font-medium text-ink">{li.description}</p>
                        <p className="text-[10px] text-ink-muted">{li.category}</p>
                      </td>
                      <td className="px-3 py-2 font-mono">{li.quantity}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-forest-dark">
                        {formatINR(li.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-1.5 rounded-xl border border-sage-border bg-cream-soft/70 p-3.5">
              <div className="flex justify-between">
                <span className="text-ink-muted">Subtotal</span>
                <span className="font-mono font-medium">
                  {formatINR(modalTotals.subtotal)}
                </span>
              </div>
              {modalTotals.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span className="font-mono">
                    -{formatINR(modalTotals.discountAmount)}
                  </span>
                </div>
              )}
              {modalTotals.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-ink-muted">
                    Taxes ({modalTotals.taxPercent}%)
                  </span>
                  <span className="font-mono">
                    {formatINR(modalTotals.taxAmount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-sage pt-1.5 text-sm font-bold text-forest-dark">
                <span>Total Amount</span>
                <span className="font-mono">{formatINR(modalTotals.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Paid</span>
                <span className="font-mono">{formatINR(modalTotals.paidAmount)}</span>
              </div>
              <div className="flex justify-between font-semibold text-amber-800">
                <span>Balance Due</span>
                <span className="font-mono">{formatINR(modalTotals.balanceDue)}</span>
              </div>
            </div>

            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setSelectedInvoice(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
