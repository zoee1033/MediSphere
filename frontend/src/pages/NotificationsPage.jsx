import React, { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/queueService';
import { getSocket } from '../services/socketService';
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
  LoadingState,
} from '../components/ui';

export function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchNotifications({ limit: 40 });
      setItems(res.data?.items || []);
      setUnreadCount(res.data?.unreadCount || 0);
    } catch (err) {
      setError(err.message || 'Unable to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const socket = getSocket();
    const onNew = (note) => {
      if (!note?._id) return;
      setItems((prev) => {
        if (prev.some((item) => item._id === note._id)) {
          return prev;
        }
        if (!note.isRead) {
          setUnreadCount((c) => c + 1);
        }
        return [note, ...prev];
      });
    };
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [loadNotifications]);

  const handleMarkRead = async (id) => {
    await markNotificationRead(id);
    setItems((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleMarkAll = async () => {
    await markAllNotificationsRead();
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  };

  return (
    <Card theme="patient">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Badge theme="patient" variant="default">
            <Bell className="h-3.5 w-3.5" />
            Inbox ({unreadCount} unread)
          </Badge>
          <CardTitle theme="patient" className="mt-2 text-2xl">
            Notifications &amp; Queue Alerts
          </CardTitle>
          <CardDescription theme="patient">
            Appointment confirmations, check-in tokens, and consultation call
            alerts.
          </CardDescription>
        </div>
        {unreadCount > 0 && (
          <Button variant="secondary" size="sm" onClick={handleMarkAll}>
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </Button>
        )}
      </CardHeader>

      <CardContent>
        {loading ? (
          <LoadingState theme="patient" />
        ) : error ? (
          <ErrorState theme="patient" message={error} onRetry={loadNotifications} />
        ) : items.length === 0 ? (
          <EmptyState
            theme="patient"
            icon={Bell}
            title="No notifications yet"
            description="Notifications will appear here when you book appointments or check into the clinic."
          />
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item._id}
                className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center ${
                  item.isRead
                    ? 'border-sage bg-white opacity-75'
                    : 'border-forest/30 bg-sage/40'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-forest-dark">
                      {item.title}
                    </p>
                    {!item.isRead && (
                      <Badge theme="patient" variant="info">
                        New
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-ink-muted">{item.message}</p>
                  <p className="mt-1 font-mono text-[11px] text-ink-subtle">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                {!item.isRead && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleMarkRead(item._id)}
                  >
                    Mark Read
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
