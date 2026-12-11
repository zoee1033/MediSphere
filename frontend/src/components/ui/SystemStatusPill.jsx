import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Server, Database } from 'lucide-react';
import { fetchSystemHealth } from '../../services/healthService';

export function SystemStatusPill({ theme = 'patient', compact = false }) {
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    const result = await fetchSystemHealth();
    setHealth(result);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const isAdmin = theme === 'admin';
  const apiStatus = health?.data?.status || (loading ? 'checking' : 'unreachable');
  const dbState = health?.data?.database?.state || 'unknown';

  const statusTone =
    apiStatus === 'healthy'
      ? isAdmin
        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
        : 'border-emerald-200 bg-emerald-50 text-emerald-800'
      : apiStatus === 'degraded'
      ? isAdmin
        ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
        : 'border-amber-200 bg-amber-50 text-amber-800'
      : isAdmin
      ? 'border-cmd-border bg-cmd-bg/60 text-cmd-muted'
      : 'border-sage-border bg-cream-soft text-ink-muted';

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium ${statusTone}`}
      title={health?.message || 'Checking backend health'}
    >
      <span
        className={`h-2 w-2 rounded-full ${
          apiStatus === 'healthy'
            ? 'bg-emerald-500'
            : apiStatus === 'degraded'
            ? 'bg-amber-500'
            : loading
            ? 'bg-slate-400 animate-pulse'
            : 'bg-red-500'
        }`}
      />
      <Server className="h-3.5 w-3.5" aria-hidden="true" />
      <span>
        API:{' '}
        {loading
          ? 'Checking...'
          : apiStatus === 'healthy'
          ? 'Online'
          : apiStatus === 'degraded'
          ? 'Degraded'
          : 'Offline'}
      </span>
      {!compact && (
        <>
          <span className="opacity-40">|</span>
          <Database className="h-3.5 w-3.5" aria-hidden="true" />
          <span>DB: {loading ? '...' : dbState}</span>
        </>
      )}
      <button
        type="button"
        onClick={loadHealth}
        disabled={loading}
        aria-label="Refresh backend health status"
        className="ml-0.5 rounded-full p-0.5 transition-opacity hover:opacity-75 disabled:opacity-40"
      >
        <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
      </button>
    </div>
  );
}
