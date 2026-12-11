import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck } from 'lucide-react';
import { fetchAuditLogs } from '../services/usersService';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
} from '../components/ui';

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionSearch, setActionSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAuditLogs({
        page,
        limit: 15,
        action: actionSearch || undefined,
        status: statusFilter || undefined,
      });
      setLogs(res.data || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.message || 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [page, actionSearch, statusFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const columns = [
    {
      key: 'createdAt',
      label: 'Timestamp',
      render: (row) => (
        <span className="font-mono text-xs text-cmd-muted">
          {new Date(row.createdAt).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-cmd-mint">
          {row.action}
        </span>
      ),
    },
    {
      key: 'actor',
      label: 'Actor',
      render: (row) =>
        row.actor ? (
          <div>
            <p className="text-xs font-medium">{row.actor.fullName}</p>
            <p className="text-[11px] text-cmd-muted">{row.actor.email}</p>
          </div>
        ) : (
          <span className="text-xs text-cmd-muted">{row.actorRole}</span>
        ),
    },
    { key: 'resourceType', label: 'Resource' },
    {
      key: 'status',
      label: 'Result',
      render: (row) => (
        <Badge
          theme="admin"
          variant={row.status === 'SUCCESS' ? 'success' : 'danger'}
        >
          {row.status}
        </Badge>
      ),
    },
  ];

  return (
    <Card theme="admin">
      <CardHeader>
        <Badge theme="admin" variant="default">
          <ClipboardCheck className="h-3.5 w-3.5" />
          Security &amp; Compliance Trail
        </Badge>
        <CardTitle theme="admin" className="mt-2 text-2xl">
          System Audit Logs
        </CardTitle>
        <CardDescription theme="admin">
          Immutable log of authentication, authorization failures, profile
          updates, and administrative actions.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <DataTable
          theme="admin"
          keyField="_id"
          columns={columns}
          data={logs}
          loading={loading}
          error={error}
          onRetry={loadLogs}
          searchValue={actionSearch}
          onSearchChange={(val) => {
            setPage(1);
            setActionSearch(val);
          }}
          searchPlaceholder="Filter by action (e.g. AUTH_LOGIN)..."
          page={meta.page}
          totalPages={meta.totalPages}
          totalItems={meta.total}
          onPageChange={setPage}
          filterSlot={
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              aria-label="Filter by outcome"
              className="rounded-xl border border-cmd-border bg-cmd-bg px-3 py-2 text-xs text-cmd-text focus:border-cmd-mint focus:outline-none"
            >
              <option value="">All Outcomes</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="FAILURE">FAILURE</option>
            </select>
          }
        />
      </CardContent>
    </Card>
  );
}
