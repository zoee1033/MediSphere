import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck, FileBarChart2, IndianRupee, RefreshCw } from 'lucide-react';
import { fetchOperationalReports } from '../../services/intelligenceService';
import { formatINR } from '../../utils/currency';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  ErrorState,
  LoadingState,
  StatCard,
} from '../../components/ui';

export function AdminReportsPage() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOperationalReports();
      setReport(res.data);
    } catch (err) {
      setError(err.message || 'Unable to generate operational report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const deptColumns = [
    { key: 'department', label: 'Department' },
    { key: 'doctorsCount', label: 'Doctors' },
    { key: 'appointmentsToday', label: "Today's Appts" },
    { key: 'waitingQueue', label: 'Queue Waiting' },
    {
      key: 'beds',
      label: 'Occupied / Total Beds',
      render: (r) => (
        <span className="font-mono text-xs text-cmd-mint">
          {r.occupiedBeds} / {r.totalBeds}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card theme="admin">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge theme="admin" variant="default">
              <FileBarChart2 className="h-3.5 w-3.5" />
              Live MongoDB Summary
            </Badge>
            <h2 className="mt-2 font-display text-3xl font-bold text-cmd-text">
              Operational &amp; Financial Summary Report
            </h2>
            <p className="mt-1 text-sm text-cmd-muted">
              Generated at{' '}
              <span className="font-mono text-cmd-mint">
                {report?.generatedAt
                  ? new Date(report.generatedAt).toLocaleString()
                  : '...'}
              </span>
            </p>
          </div>
          <Button theme="admin" variant="outline" onClick={loadReport}>
            <RefreshCw className="h-4 w-4" />
            Refresh Report
          </Button>
        </div>
      </Card>

      {loading ? (
        <LoadingState theme="admin" />
      ) : error ? (
        <ErrorState theme="admin" message={error} onRetry={loadReport} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              theme="admin"
              label="Total Billed"
              value={formatINR(report?.billingSummary?.totalBilled ?? 0)}
              subtext={`${report?.billingSummary?.invoiceCount ?? 0} hospital invoices (INR)`}
              icon={IndianRupee}
            />
            <StatCard
              theme="admin"
              label="Pending Billing"
              value={formatINR(report?.billingSummary?.totalPending ?? 0)}
              subtext={`Paid: ${formatINR(report?.billingSummary?.totalPaid ?? 0)}`}
              icon={IndianRupee}
            />
            <StatCard
              theme="admin"
              label="Total Admissions"
              value={report?.totals?.admissionsRecorded ?? 0}
              subtext={`${report?.totals?.queueTokensIssued ?? 0} queue tokens issued`}
              icon={ClipboardCheck}
            />
            <StatCard
              theme="admin"
              label="Audit Events"
              value={report?.totals?.auditEventsLogged ?? 0}
              subtext="Security & compliance records"
              icon={ClipboardCheck}
            />
          </div>

          <Card theme="admin">
            <CardHeader>
              <CardTitle theme="admin">Department Utilization Breakdown</CardTitle>
              <CardDescription theme="admin">
                Aggregated across active clinical service lines.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTable
                theme="admin"
                keyField="departmentId"
                columns={deptColumns}
                data={report?.departmentWorkload || []}
              />
            </CardContent>
          </Card>

          <Card theme="admin">
            <CardHeader>
              <CardTitle theme="admin">Appointments by Status</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              {(report?.appointmentsByStatus || []).length === 0 ? (
                <p className="text-xs text-cmd-muted">No appointments recorded.</p>
              ) : (
                report.appointmentsByStatus.map((row) => (
                  <Badge key={row.status} theme="admin" variant="info">
                    <span className="font-mono">
                      {row.status}: {row.count}
                    </span>
                  </Badge>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
