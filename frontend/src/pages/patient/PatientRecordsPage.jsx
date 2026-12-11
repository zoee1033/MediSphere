import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, FileUp, FlaskConical, Pill, Stethoscope } from 'lucide-react';
import {
  fetchConsultations,
  fetchLabReports,
  fetchPrescriptions,
} from '../../services/clinicalService';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
} from '../../components/ui';

export function PatientRecordsPage() {
  const navigate = useNavigate();
  const [tab, setTab] = useState('timeline');
  const [consultations, setConsultations] = useState([]);
  const [labs, setLabs] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detailItem, setDetailItem] = useState(null);

  const loadJourney = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cRes, lRes, pRes] = await Promise.all([
        fetchConsultations(),
        fetchLabReports(),
        fetchPrescriptions(),
      ]);
      setConsultations(cRes.data || []);
      setLabs(lRes.data || []);
      setPrescriptions(pRes.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load health journey.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJourney();
  }, [loadJourney]);

  const timelineItems = useMemo(() => {
    const all = [
      ...consultations.map((c) => ({
        id: `con-${c._id}`,
        kind: 'consultation',
        date: c.createdAt,
        title: c.diagnosis,
        subtitle: `${c.doctor?.user?.fullName || 'Physician'} • ${
          c.consultationNumber
        }`,
        statusLabel: 'Completed',
        badgeVariant: 'success',
        icon: Stethoscope,
        raw: c,
      })),
      ...labs.map((l) => ({
        id: `lab-${l._id}`,
        kind: 'lab',
        date: l.createdAt,
        title: l.testName,
        subtitle: `${l.testCategory} • ${l.reportNumber}`,
        statusLabel: l.status.replace('_', ' '),
        badgeVariant:
          l.status === 'REVIEWED'
            ? 'success'
            : l.status === 'RESULTS_READY'
            ? 'info'
            : 'warning',
        icon: FlaskConical,
        raw: l,
      })),
      ...prescriptions.map((p) => ({
        id: `rx-${p._id}`,
        kind: 'prescription',
        date: p.createdAt,
        title: `Prescription (${p.medications.length} medication${
          p.medications.length === 1 ? '' : 's'
        })`,
        subtitle: `${p.doctor?.user?.fullName || 'Physician'} • ${
          p.prescriptionNumber
        }`,
        statusLabel: p.status,
        badgeVariant: 'default',
        icon: Pill,
        raw: p,
      })),
    ];

    all.sort((a, b) => new Date(b.date) - new Date(a.date));
    if (tab === 'timeline') return all;
    return all.filter((i) => i.kind === tab);
  }, [consultations, labs, prescriptions, tab]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-forest-dark sm:text-4xl">
            My Health Journey
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            All your medical information in one place.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => navigate('/patient/documents')}
        >
          <FileUp className="h-3.5 w-3.5" />
          Patient Documents
        </Button>
      </div>

      <Card theme="patient">
        {/* Tabs matching reference */}
        <div className="flex flex-wrap gap-2 border-b border-sage pb-4">
          {[
            { id: 'timeline', label: 'Timeline' },
            { id: 'consultation', label: 'Consultations' },
            { id: 'lab', label: 'Lab Reports' },
            { id: 'prescription', label: 'Prescriptions' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                tab === t.id
                  ? 'bg-forest text-white'
                  : 'bg-cream-soft text-ink-muted hover:bg-sage/70 hover:text-forest-dark'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="mt-6">
          {loading ? (
            <LoadingState theme="patient" label="Loading health timeline..." />
          ) : error ? (
            <ErrorState theme="patient" message={error} onRetry={loadJourney} />
          ) : timelineItems.length === 0 ? (
            <EmptyState
              theme="patient"
              icon={FileText}
              title="No health records yet"
              description="Consultations, diagnostic labs, and prescriptions will appear chronologically here."
            />
          ) : (
            <div className="space-y-4">
              {timelineItems.map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.id}
                    className="relative flex flex-col gap-3 rounded-2xl border border-sage-border/70 bg-cream-soft/55 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-4">
                      <span className="w-24 shrink-0 font-mono text-xs text-ink-muted">
                        {new Date(item.date).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sage text-forest-dark">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-forest-dark">
                          {item.title}
                        </p>
                        <p className="text-xs text-ink-muted">{item.subtitle}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-end sm:self-center">
                      <Badge theme="patient" variant={item.badgeVariant}>
                        {item.statusLabel}
                      </Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setDetailItem(item)}
                      >
                        View
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>

      <Modal
        isOpen={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        theme="patient"
        maxWidth="max-w-lg"
        title={detailItem?.title || 'Record Details'}
        description={detailItem?.subtitle || ''}
      >
        {detailItem?.kind === 'consultation' && (
          <div className="space-y-3 text-sm">
            <p>
              <strong>Chief Complaint:</strong>{' '}
              {detailItem.raw.chiefComplaint}
            </p>
            <p>
              <strong>Clinical Notes:</strong>{' '}
              {detailItem.raw.clinicalNotes || 'None recorded'}
            </p>
            {detailItem.raw.vitals?.bloodPressure && (
              <p className="font-mono text-xs text-forest-dark">
                Vitals: BP {detailItem.raw.vitals.bloodPressure} • HR{' '}
                {detailItem.raw.vitals.heartRateBpm || '—'} bpm
              </p>
            )}
          </div>
        )}
        {detailItem?.kind === 'lab' && (
          <div className="space-y-3 text-sm">
            <p>
              <strong>Summary:</strong>{' '}
              {detailItem.raw.summary || 'Pending summary'}
            </p>
            {(detailItem.raw.results || []).map((r, i) => (
              <div
                key={i}
                className="flex justify-between rounded-xl border border-sage bg-cream-soft p-2.5 text-xs"
              >
                <span>{r.parameter}</span>
                <span className="font-mono font-semibold">
                  {r.value} {r.unit} ({r.flag})
                </span>
              </div>
            ))}
            {detailItem.raw.doctorReviewNotes && (
              <p className="text-xs text-ink-muted">
                <strong>Physician Review:</strong>{' '}
                {detailItem.raw.doctorReviewNotes}
              </p>
            )}
          </div>
        )}
        {detailItem?.kind === 'prescription' && (
          <div className="space-y-2 text-xs">
            {(detailItem.raw.medications || []).map((m, i) => (
              <div
                key={i}
                className="rounded-xl border border-sage bg-cream-soft p-3"
              >
                <p className="font-semibold text-forest-dark">
                  {m.drugName} — {m.dosage}
                </p>
                <p className="text-ink-muted">
                  {m.frequency} • {m.durationDays} days ({m.route})
                </p>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
