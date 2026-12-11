import React, { useCallback, useEffect, useState } from 'react';
import { FlaskConical } from 'lucide-react';
import { fetchLabReports } from '../../services/clinicalService';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  LoadingState,
} from '../../components/ui';

export function PatientLabsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadLabs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchLabReports();
      setReports(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load lab reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLabs();
  }, [loadLabs]);

  return (
    <Card theme="patient">
      <CardHeader>
        <Badge theme="patient" variant="default">
          <FlaskConical className="h-3.5 w-3.5" />
          Diagnostic Results
        </Badge>
        <CardTitle theme="patient" className="mt-2 text-2xl">
          My Lab Reports
        </CardTitle>
        <CardDescription theme="patient">
          Track laboratory test orders, measured values, and physician review
          notes.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {loading ? (
          <LoadingState theme="patient" label="Loading lab reports..." />
        ) : error ? (
          <ErrorState theme="patient" message={error} onRetry={loadLabs} />
        ) : reports.length === 0 ? (
          <EmptyState
            theme="patient"
            icon={FlaskConical}
            title="No lab reports available"
            description="Diagnostic tests ordered by your physician will appear here."
          />
        ) : (
          <div className="space-y-4">
            {reports.map((lab) => (
              <div
                key={lab._id}
                className="rounded-2xl border border-sage-border bg-cream-soft/60 p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-forest">
                      {lab.reportNumber} • {lab.testCategory}
                    </span>
                    <h3 className="mt-1 font-display text-xl font-bold text-forest-dark">
                      {lab.testName}
                    </h3>
                    <p className="text-xs text-ink-muted">
                      Ordered by {lab.orderedByDoctor?.user?.fullName} •{' '}
                      {new Date(lab.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge
                    theme="patient"
                    variant={
                      lab.status === 'REVIEWED'
                        ? 'success'
                        : lab.status === 'RESULTS_READY'
                        ? 'info'
                        : 'warning'
                    }
                  >
                    {lab.status.replace('_', ' ')}
                  </Badge>
                </div>

                {lab.results?.length > 0 && (
                  <div className="mt-4 overflow-x-auto rounded-xl border border-sage bg-white">
                    <table className="min-w-full divide-y divide-sage text-left text-xs">
                      <thead className="bg-cream-soft text-ink-muted">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Parameter</th>
                          <th className="px-3 py-2 font-semibold">Value</th>
                          <th className="px-3 py-2 font-semibold">Reference</th>
                          <th className="px-3 py-2 font-semibold">Flag</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sage/60">
                        {lab.results.map((row, idx) => (
                          <tr key={idx}>
                            <td className="px-3 py-2 font-medium">
                              {row.parameter}
                            </td>
                            <td className="px-3 py-2 font-mono">
                              {row.value} {row.unit}
                            </td>
                            <td className="px-3 py-2 text-ink-muted">
                              {row.referenceRange || '—'}
                            </td>
                            <td className="px-3 py-2">
                              <Badge
                                theme="patient"
                                variant={
                                  row.flag === 'NORMAL'
                                    ? 'success'
                                    : row.flag === 'CRITICAL'
                                    ? 'danger'
                                    : 'warning'
                                }
                              >
                                {row.flag}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {lab.doctorReviewNotes && (
                  <div className="mt-3 rounded-xl border border-sage bg-white p-3 text-xs text-ink">
                    <strong>Physician Review:</strong> {lab.doctorReviewNotes}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
