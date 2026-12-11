import React, { useCallback, useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { fetchShifts } from '../../services/operationsService';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
} from '../../components/ui';

export function NurseShiftsPage() {
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadShifts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchShifts({ mine: 'true' });
      setShifts(res.data || []);
    } catch (err) {
      setError(err.message || 'Unable to load shift roster.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShifts();
  }, [loadShifts]);

  const columns = [
    {
      key: 'shiftDate',
      label: 'Date',
      render: (row) => (
        <span className="font-mono text-xs font-semibold">{row.shiftDate}</span>
      ),
    },
    { key: 'shiftType', label: 'Shift' },
    {
      key: 'hours',
      label: 'Hours',
      render: (row) => (
        <span className="font-mono text-xs">
          {row.startTime} – {row.endTime}
        </span>
      ),
    },
    {
      key: 'department',
      label: 'Department & Ward',
      render: (row) => (
        <div>
          <p className="text-sm">{row.department?.name}</p>
          <p className="text-xs text-ink-muted">{row.assignedWard || 'General'}</p>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge
          theme="patient"
          variant={
            row.status === 'ACTIVE'
              ? 'success'
              : row.status === 'SCHEDULED'
              ? 'info'
              : 'neutral'
          }
        >
          {row.status}
        </Badge>
      ),
    },
  ];

  return (
    <Card theme="patient">
      <CardHeader>
        <Badge theme="patient" variant="default">
          <Clock className="h-3.5 w-3.5" />
          Assigned Roster
        </Badge>
        <CardTitle theme="patient" className="mt-2 text-2xl">
          My Shift Schedule
        </CardTitle>
        <CardDescription theme="patient">
          Assigned ward shifts managed by Department Heads and Hospital
          Operations.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable
          theme="patient"
          keyField="_id"
          columns={columns}
          data={shifts}
          loading={loading}
          error={error}
          onRetry={loadShifts}
          emptyTitle="No shifts scheduled"
          emptyDescription="Upcoming shifts assigned to you will appear here."
        />
      </CardContent>
    </Card>
  );
}
