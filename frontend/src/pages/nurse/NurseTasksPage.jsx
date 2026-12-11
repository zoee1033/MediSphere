import React, { useCallback, useEffect, useState } from 'react';
import { CheckSquare, ListChecks, Plus, Square } from 'lucide-react';
import {
  addNursingTask,
  fetchAdmissions,
  updateNursingTask,
} from '../../services/operationsService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  Select,
} from '../../components/ui';

export function NurseTasksPage() {
  const [admissions, setAdmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [taskModalAdm, setTaskModalAdm] = useState(null);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('NORMAL');
  const [dueTime, setDueTime] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadAdmissions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdmissions({ status: 'ADMITTED' });
      setAdmissions(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load nursing tasks.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdmissions();
  }, [loadAdmissions]);

  const toggleTask = async (admissionId, task) => {
    const nextStatus = task.status === 'DONE' ? 'PENDING' : 'DONE';
    try {
      await updateNursingTask(admissionId, task._id, { status: nextStatus });
      loadAdmissions();
    } catch (err) {
      setError(err.message || 'Failed to update task.');
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!taskModalAdm || !title.trim()) return;
    setSubmitting(true);
    try {
      await addNursingTask(taskModalAdm._id, { title, priority, dueTime });
      setTaskModalAdm(null);
      setTitle('');
      setDueTime('');
      loadAdmissions();
    } catch (err) {
      setError(err.message || 'Failed to add task.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card theme="patient">
        <CardHeader>
          <Badge theme="patient" variant="default">
            <ListChecks className="h-3.5 w-3.5" />
            Bedside Care Checklists
          </Badge>
          <CardTitle theme="patient" className="mt-2 text-2xl">
            Inpatient Nursing Tasks
          </CardTitle>
          <CardDescription theme="patient">
            Track vitals rounds, medication administration, and bedside care
            tasks across active admissions.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {loading ? (
            <LoadingState theme="patient" label="Loading nursing tasks..." />
          ) : error ? (
            <ErrorState theme="patient" message={error} onRetry={loadAdmissions} />
          ) : admissions.length === 0 ? (
            <EmptyState
              theme="patient"
              icon={ListChecks}
              title="No active admissions"
              description="Nursing task checklists appear for admitted inpatients."
            />
          ) : (
            <div className="space-y-4">
              {admissions.map((adm) => (
                <div
                  key={adm._id}
                  className="rounded-2xl border border-sage-border bg-cream-soft/60 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-mono text-xs font-semibold text-forest">
                        {adm.bed?.bedNumber} • {adm.wardName}
                      </span>
                      <h3 className="mt-0.5 font-display text-xl font-bold text-forest-dark">
                        {adm.patient?.user?.fullName || adm.patient?.walkInName}
                      </h3>
                      <p className="text-xs text-ink-muted">
                        {adm.reasonForAdmission}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setTaskModalAdm(adm)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Task
                    </Button>
                  </div>

                  <div className="mt-4 space-y-2">
                    {(adm.nursingTasks || []).length === 0 ? (
                      <p className="text-xs text-ink-muted">
                        No nursing tasks assigned yet.
                      </p>
                    ) : (
                      adm.nursingTasks.map((task) => (
                        <button
                          key={task._id}
                          type="button"
                          onClick={() => toggleTask(adm._id, task)}
                          className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors ${
                            task.status === 'DONE'
                              ? 'border-sage bg-white/70 opacity-70'
                              : 'border-sage-border bg-white hover:border-forest'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            {task.status === 'DONE' ? (
                              <CheckSquare className="h-4 w-4 text-emerald-700" />
                            ) : (
                              <Square className="h-4 w-4 text-forest" />
                            )}
                            <span
                              className={
                                task.status === 'DONE' ? 'line-through' : 'font-medium'
                              }
                            >
                              {task.title}
                            </span>
                          </span>
                          <div className="flex items-center gap-2">
                            {task.dueTime && (
                              <span className="font-mono text-ink-muted">
                                {task.dueTime}
                              </span>
                            )}
                            <Badge
                              theme="patient"
                              variant={
                                task.priority === 'URGENT' ? 'danger' : 'neutral'
                              }
                            >
                              {task.priority}
                            </Badge>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={Boolean(taskModalAdm)}
        onClose={() => setTaskModalAdm(null)}
        theme="patient"
        title={`Add Nursing Task — ${taskModalAdm?.bed?.bedNumber || ''}`}
      >
        <form onSubmit={handleAddTask} className="space-y-4">
          <Input
            label="Task Description"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Administer evening IV antibiotic"
          />
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              options={[
                { value: 'NORMAL', label: 'Normal' },
                { value: 'URGENT', label: 'Urgent' },
              ]}
            />
            <Input
              label="Due Time (Optional)"
              placeholder="e.g. 20:00"
              value={dueTime}
              onChange={(e) => setDueTime(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTaskModalAdm(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={submitting}>
              Save Task
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
