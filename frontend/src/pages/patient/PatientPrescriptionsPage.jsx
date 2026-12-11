import React, { useCallback, useEffect, useState } from 'react';
import { Pill } from 'lucide-react';
import { fetchPrescriptions } from '../../services/clinicalService';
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

export function PatientPrescriptionsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadRx = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPrescriptions();
      setItems(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load prescriptions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRx();
  }, [loadRx]);

  return (
    <Card theme="patient">
      <CardHeader>
        <Badge theme="patient" variant="default">
          <Pill className="h-3.5 w-3.5" />
          Medication Orders
        </Badge>
        <CardTitle theme="patient" className="mt-2 text-2xl">
          My Prescriptions
        </CardTitle>
        <CardDescription theme="patient">
          Active and historical prescriptions issued by MediSphere
          physicians.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {loading ? (
          <LoadingState theme="patient" label="Loading prescriptions..." />
        ) : error ? (
          <ErrorState theme="patient" message={error} onRetry={loadRx} />
        ) : items.length === 0 ? (
          <EmptyState
            theme="patient"
            icon={Pill}
            title="No prescriptions issued"
            description="Prescriptions created during your consultations will appear here with dosage schedules."
          />
        ) : (
          <div className="space-y-4">
            {items.map((rx) => (
              <div
                key={rx._id}
                className="rounded-2xl border border-sage-border bg-cream-soft/60 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-forest">
                      {rx.prescriptionNumber}
                    </span>
                    <p className="mt-0.5 text-sm font-semibold text-forest-dark">
                      Prescribed by {rx.doctor?.user?.fullName} (
                      {rx.doctor?.specialization})
                    </p>
                    <p className="text-xs text-ink-muted">
                      Diagnosis: {rx.consultation?.diagnosis || 'Consultation'} •{' '}
                      {new Date(rx.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge theme="patient" variant="success">
                    {rx.status}
                  </Badge>
                </div>

                <div className="mt-4 overflow-x-auto rounded-xl border border-sage bg-white">
                  <table className="min-w-full divide-y divide-sage text-left text-xs">
                    <thead className="bg-cream-soft text-ink-muted">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Medication</th>
                        <th className="px-3 py-2 font-semibold">Dosage</th>
                        <th className="px-3 py-2 font-semibold">Frequency</th>
                        <th className="px-3 py-2 font-semibold">Duration</th>
                        <th className="px-3 py-2 font-semibold">Route</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sage/60">
                      {rx.medications.map((med, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2.5 font-medium text-ink">
                            {med.drugName}
                          </td>
                          <td className="px-3 py-2.5">{med.dosage}</td>
                          <td className="px-3 py-2.5">{med.frequency}</td>
                          <td className="px-3 py-2.5 font-mono">
                            {med.durationDays} days
                          </td>
                          <td className="px-3 py-2.5">{med.route}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {rx.generalInstructions && (
                  <p className="mt-3 text-xs text-ink-muted">
                    <strong>Instructions:</strong> {rx.generalInstructions}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
