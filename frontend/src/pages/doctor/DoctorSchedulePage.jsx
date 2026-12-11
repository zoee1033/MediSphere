import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Plus, Trash2, AlertCircle } from 'lucide-react';
import {
  fetchMyDoctorSchedule,
  updateMyDoctorSchedule,
} from '../../services/appointmentsService';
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

const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function DoctorSchedulePage() {
  const [weeklySlots, setWeeklySlots] = useState([]);
  const [dateOverrides, setDateOverrides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saveMessage, setSaveMessage] = useState('');

  // New override inputs
  const [ovDate, setOvDate] = useState('');
  const [ovAvailable, setOvAvailable] = useState(false);
  const [ovReason, setOvReason] = useState('');

  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchMyDoctorSchedule();
      const schedule = res.data?.schedule;
      setWeeklySlots(schedule?.weeklySlots || []);
      setDateOverrides(schedule?.dateOverrides || []);
    } catch (err) {
      setError(err.message || 'Unable to load schedule.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const updateDayField = (dayOfWeek, field, value) => {
    setSaveMessage('');
    setWeeklySlots((prev) =>
      prev.map((slot) =>
        slot.dayOfWeek === dayOfWeek ? { ...slot, [field]: value } : slot
      )
    );
  };

  const handleAddOverride = () => {
    if (!ovDate) return;
    setSaveMessage('');
    setDateOverrides((prev) => [
      ...prev.filter((item) => item.date !== ovDate),
      {
        date: ovDate,
        isAvailable: ovAvailable,
        startTime: '09:00',
        endTime: '17:00',
        slotDurationMinutes: 15,
        reason: ovReason,
      },
    ]);
    setOvDate('');
    setOvReason('');
  };

  const handleRemoveOverride = (date) => {
    setSaveMessage('');
    setDateOverrides((prev) => prev.filter((item) => item.date !== date));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaveMessage('');
    try {
      await updateMyDoctorSchedule({
        weeklySlots,
        dateOverrides,
      });
      setSaveMessage('Schedule and slot rules saved to MongoDB.');
    } catch (err) {
      setError(err.message || 'Unable to save schedule.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState theme="patient" label="Loading weekly schedule..." />;
  }

  return (
    <div className="space-y-6">
      <Card theme="patient">
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Badge theme="patient" variant="default">
              <CalendarClock className="h-3.5 w-3.5" />
              Consultation Availability
            </Badge>
            <CardTitle theme="patient" className="mt-2 text-2xl">
              Weekly Clinic Schedule &amp; Overrides
            </CardTitle>
            <CardDescription theme="patient">
              Configure working hours, break windows, slot durations, and
              date-specific leave blocks.
            </CardDescription>
          </div>
          <Button variant="primary" loading={saving} onClick={handleSave}>
            Save Schedule
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          {error && <ErrorState theme="patient" message={error} onRetry={loadSchedule} />}

          {saveMessage && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{saveMessage}</span>
            </div>
          )}

          <div className="space-y-3">
            {weeklySlots
              .slice()
              .sort((a, b) => a.dayOfWeek - b.dayOfWeek)
              .map((day) => (
                <div
                  key={day.dayOfWeek}
                  className="grid items-center gap-3 rounded-xl border border-sage-border bg-cream-soft/60 p-4 lg:grid-cols-12"
                >
                  <div className="flex items-center justify-between lg:col-span-3">
                    <span className="font-semibold text-forest-dark">
                      {DAY_NAMES[day.dayOfWeek]}
                    </span>
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                      <input
                        type="checkbox"
                        checked={day.isWorking}
                        onChange={(e) =>
                          updateDayField(
                            day.dayOfWeek,
                            'isWorking',
                            e.target.checked
                          )
                        }
                        className="h-4 w-4 rounded border-sage-border text-forest focus:ring-forest"
                      />
                      Working
                    </label>
                  </div>

                  {day.isWorking ? (
                    <>
                      <div className="grid grid-cols-2 gap-2 lg:col-span-4">
                        <label className="text-xs text-ink-muted">
                          Start
                          <input
                            type="time"
                            value={day.startTime}
                            onChange={(e) =>
                              updateDayField(
                                day.dayOfWeek,
                                'startTime',
                                e.target.value
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-sage-border bg-white px-2.5 py-1.5 text-xs text-ink"
                          />
                        </label>
                        <label className="text-xs text-ink-muted">
                          End
                          <input
                            type="time"
                            value={day.endTime}
                            onChange={(e) =>
                              updateDayField(
                                day.dayOfWeek,
                                'endTime',
                                e.target.value
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-sage-border bg-white px-2.5 py-1.5 text-xs text-ink"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2 lg:col-span-3">
                        <label className="text-xs text-ink-muted">
                          Break Start
                          <input
                            type="time"
                            value={day.breakStart || '13:00'}
                            onChange={(e) =>
                              updateDayField(
                                day.dayOfWeek,
                                'breakStart',
                                e.target.value
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-sage-border bg-white px-2.5 py-1.5 text-xs text-ink"
                          />
                        </label>
                        <label className="text-xs text-ink-muted">
                          Break End
                          <input
                            type="time"
                            value={day.breakEnd || '14:00'}
                            onChange={(e) =>
                              updateDayField(
                                day.dayOfWeek,
                                'breakEnd',
                                e.target.value
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-sage-border bg-white px-2.5 py-1.5 text-xs text-ink"
                          />
                        </label>
                      </div>

                      <div className="lg:col-span-2">
                        <label className="text-xs text-ink-muted">
                          Slot (min)
                          <select
                            value={day.slotDurationMinutes}
                            onChange={(e) =>
                              updateDayField(
                                day.dayOfWeek,
                                'slotDurationMinutes',
                                Number(e.target.value)
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-sage-border bg-white px-2.5 py-1.5 text-xs text-ink"
                          >
                            {[10, 15, 20, 30, 45, 60].map((m) => (
                              <option key={m} value={m}>
                                {m} min
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </>
                  ) : (
                    <div className="text-xs text-ink-subtle lg:col-span-9">
                      Clinic closed on {DAY_NAMES[day.dayOfWeek]}
                    </div>
                  )}
                </div>
              ))}
          </div>
        </CardContent>
      </Card>

      <Card theme="patient">
        <CardHeader>
          <CardTitle theme="patient">Date-Specific Overrides &amp; Leave</CardTitle>
          <CardDescription theme="patient">
            Block specific dates for leave/conferences or override clinic hours.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid items-end gap-3 sm:grid-cols-4">
            <Input
              label="Date"
              type="date"
              value={ovDate}
              onChange={(e) => setOvDate(e.target.value)}
            />
            <div>
              <label className="block text-sm font-medium text-ink">
                Availability
              </label>
              <select
                value={ovAvailable ? 'open' : 'closed'}
                onChange={(e) => setOvAvailable(e.target.value === 'open')}
                className="mt-1.5 w-full rounded-xl border border-sage-border bg-white px-3 py-2.5 text-sm text-ink"
              >
                <option value="closed">Unavailable (Leave / Closed)</option>
                <option value="open">Available (09:00 – 17:00)</option>
              </select>
            </div>
            <Input
              label="Reason"
              placeholder="e.g. Surgical conference"
              value={ovReason}
              onChange={(e) => setOvReason(e.target.value)}
            />
            <Button
              variant="secondary"
              onClick={handleAddOverride}
              disabled={!ovDate}
            >
              <Plus className="h-4 w-4" />
              Add Override
            </Button>
          </div>

          {dateOverrides.length === 0 ? (
            <p className="text-xs text-ink-muted">
              No date overrides configured.
            </p>
          ) : (
            <div className="space-y-2">
              {dateOverrides.map((ov) => (
                <div
                  key={ov.date}
                  className="flex items-center justify-between rounded-xl border border-sage-border bg-white px-4 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-semibold text-forest-dark">
                      {ov.date}
                    </span>
                    <Badge
                      theme="patient"
                      variant={ov.isAvailable ? 'success' : 'danger'}
                    >
                      {ov.isAvailable ? 'Open' : 'Unavailable'}
                    </Badge>
                    <span className="text-ink-muted">
                      {ov.reason || 'No note'}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => handleRemoveOverride(ov.date)}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-700" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <AlertCircle className="h-3.5 w-3.5" />
            <span>Remember to click Save Schedule above after modifying overrides.</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
