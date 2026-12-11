import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Settings } from 'lucide-react';
import {
  fetchSystemSettings,
  updateSystemSettings,
} from '../../services/intelligenceService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ErrorState,
  Input,
  LoadingState,
} from '../../components/ui';

export function AdminSettingsPage() {
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [savedMsg, setSavedMsg] = useState('');

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchSystemSettings();
      setForm(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load system settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    setSavedMsg('');
    setError(null);
    try {
      const res = await updateSystemSettings({
        hospitalName: form.hospitalName,
        appointmentCancelWindowHours: Number(form.appointmentCancelWindowHours),
        appointmentRescheduleWindowHours: Number(
          form.appointmentRescheduleWindowHours
        ),
        defaultConsultationDurationMin: Number(
          form.defaultConsultationDurationMin
        ),
        bedOccupancyAlertThresholdPercent: Number(
          form.bedOccupancyAlertThresholdPercent
        ),
        queueWaitAlertMinutes: Number(form.queueWaitAlertMinutes),
        enableWalkInIntake: Boolean(form.enableWalkInIntake),
      });
      setForm(res.data);
      setSavedMsg('Hospital configuration saved and applied.');
    } catch (err) {
      setError(err.message || 'Failed to update settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState theme="admin" label="Loading hospital settings..." />;
  }

  return (
    <Card theme="admin" className="max-w-3xl">
      <CardHeader>
        <Badge theme="admin" variant="default">
          <Settings className="h-3.5 w-3.5" />
          Operational Rules &amp; Thresholds
        </Badge>
        <CardTitle theme="admin" className="mt-2 text-2xl">
          Hospital System Settings
        </CardTitle>
        <CardDescription theme="admin">
          Configure appointment cancellation/rescheduling windows, alert
          thresholds, and default consultation durations.
        </CardDescription>
      </CardHeader>

      <CardContent>
        {error && <ErrorState theme="admin" message={error} onRetry={loadSettings} />}

        {form && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              theme="admin"
              label="Hospital Display Name"
              value={form.hospitalName || ''}
              onChange={(e) =>
                setForm({ ...form, hospitalName: e.target.value })
              }
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                theme="admin"
                label="Cancel Window (Hours Before Visit)"
                type="number"
                min="0"
                max="168"
                value={form.appointmentCancelWindowHours}
                onChange={(e) =>
                  setForm({
                    ...form,
                    appointmentCancelWindowHours: e.target.value,
                  })
                }
              />
              <Input
                theme="admin"
                label="Reschedule Window (Hours Before Visit)"
                type="number"
                min="0"
                max="168"
                value={form.appointmentRescheduleWindowHours}
                onChange={(e) =>
                  setForm({
                    ...form,
                    appointmentRescheduleWindowHours: e.target.value,
                  })
                }
              />
              <Input
                theme="admin"
                label="Default Consultation Slot (Min)"
                type="number"
                min="5"
                max="120"
                value={form.defaultConsultationDurationMin}
                onChange={(e) =>
                  setForm({
                    ...form,
                    defaultConsultationDurationMin: e.target.value,
                  })
                }
              />
              <Input
                theme="admin"
                label="Bed Occupancy Alert Threshold (%)"
                type="number"
                min="50"
                max="99"
                value={form.bedOccupancyAlertThresholdPercent}
                onChange={(e) =>
                  setForm({
                    ...form,
                    bedOccupancyAlertThresholdPercent: e.target.value,
                  })
                }
              />
              <Input
                theme="admin"
                label="Queue Wait Alert Threshold (Min)"
                type="number"
                min="10"
                max="240"
                value={form.queueWaitAlertMinutes}
                onChange={(e) =>
                  setForm({
                    ...form,
                    queueWaitAlertMinutes: e.target.value,
                  })
                }
              />
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2.5 text-sm text-cmd-text">
                  <input
                    type="checkbox"
                    checked={Boolean(form.enableWalkInIntake)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        enableWalkInIntake: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded border-cmd-border bg-cmd-bg text-cmd-mint"
                  />
                  Enable Walk-In Intake
                </label>
              </div>
            </div>

            {savedMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{savedMsg}</span>
              </div>
            )}

            <Button type="submit" theme="admin" variant="primary" loading={saving}>
              Save Hospital Settings
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
