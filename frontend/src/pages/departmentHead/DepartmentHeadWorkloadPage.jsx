import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { fetchCommandCenter } from '../../services/operationsService';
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
} from '../../components/ui';

export function DepartmentHeadWorkloadPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadWorkload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCommandCenter();
      setData(res.data);
    } catch (err) {
      setError(err.message || 'Unable to load department workload.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWorkload();
  }, [loadWorkload]);

  const rows = data?.departmentWorkload || [];

  const columns = [
    { key: 'department', label: 'Department' },
    {
      key: 'staffing',
      label: 'Doctors / Nurses',
      render: (r) => (
        <span className="font-mono text-xs">
          {r.doctorsCount} Dr • {r.nursesCount ?? 0} Nurse
        </span>
      ),
    },
    {
      key: 'avgWaitMinutes',
      label: 'Avg Wait',
      render: (r) => (
        <span className="font-mono text-xs">{r.avgWaitMinutes ?? 0}m</span>
      ),
    },
    {
      key: 'appointmentsToday',
      label: "Today's Appts",
      render: (r) => (
        <span className="font-mono text-xs">{r.appointmentsToday}</span>
      ),
    },
    {
      key: 'waitingQueue',
      label: 'Waiting Queue',
      render: (r) => <span className="font-mono text-xs">{r.waitingQueue}</span>,
    },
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
        <CardHeader className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Badge theme="admin" variant="default">
              <BarChart3 className="h-3.5 w-3.5" />
              Demand &amp; Utilization
            </Badge>
            <CardTitle theme="admin" className="mt-2 text-2xl">
              Department Workload &amp; Appointment Demand
            </CardTitle>
            <CardDescription theme="admin">
              Live departmental bed occupancy, queue waiting load, and
              appointment volume.
            </CardDescription>
          </div>
          <Button theme="admin" variant="outline" onClick={loadWorkload}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </CardHeader>

        <CardContent>
          {loading ? (
            <LoadingState theme="admin" />
          ) : error ? (
            <ErrorState theme="admin" message={error} onRetry={loadWorkload} />
          ) : (
            <div className="space-y-6">
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={rows}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#2A5250" />
                    <XAxis dataKey="code" stroke="#9DB8B2" fontSize={12} />
                    <YAxis stroke="#9DB8B2" fontSize={12} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#102B2B',
                        borderColor: '#2A5250',
                        borderRadius: '0.75rem',
                        color: '#F3F7F5',
                      }}
                    />
                    <Legend />
                    <Bar dataKey="appointmentsToday" name="Appointments" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="waitingQueue" name="Waiting Queue" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="occupiedBeds" name="Occupied Beds" fill="#88C9B5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <DataTable
                theme="admin"
                keyField="departmentId"
                columns={columns}
                data={rows}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
