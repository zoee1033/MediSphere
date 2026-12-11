import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/queueService';
import { getSocket } from '../../services/socketService';

export function NotificationBell({ theme = 'patient' }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const containerRef = useRef(null);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetchNotifications({ limit: 8 });
      setItems(res.data?.items || []);
      setUnreadCount(res.data?.unreadCount || 0);
    } catch {
      // Fail silently in header poll
    }
  }, []);

  useEffect(() => {
    loadNotifications();

    const socket = getSocket();
    const onNewNotification = (newNote) => {
      if (!newNote?._id) return;
      setItems((prev) => {
        if (prev.some((item) => item._id === newNote._id)) {
          return prev;
        }
        if (!newNote.isRead) {
          setUnreadCount((c) => c + 1);
        }
        return [newNote, ...prev].slice(0, 8);
      });
    };
    socket.on('notification:new', onNewNotification);
    return () => {
      socket.off('notification:new', onNewNotification);
    };
  }, [loadNotifications]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleMarkRead = async (id) => {
    try {
      await markNotificationRead(id);
      setItems((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const handleMarkAll = async () => {
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const isAdmin = theme === 'admin';

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Toggle notifications"
        className={`relative rounded-xl border p-2 transition-colors ${
          isAdmin
            ? 'border-cmd-border bg-cmd-panel text-cmd-text hover:bg-cmd-panelHover'
            : 'border-sage-border bg-white text-forest-dark hover:bg-sage/60'
        }`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute right-0 mt-2 w-80 rounded-2xl border p-3 shadow-2xl z-50 ${
            isAdmin
              ? 'border-cmd-border bg-cmd-panel text-cmd-text'
              : 'border-sage-border bg-white text-ink'
          }`}
        >
          <div className="flex items-center justify-between border-b border-current/10 pb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">
              Notifications ({unreadCount})
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                  isAdmin ? 'text-cmd-mint' : 'text-forest'
                }`}
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="mt-2 max-h-72 space-y-1.5 overflow-y-auto">
            {items.length === 0 ? (
              <p className="py-6 text-center text-xs opacity-70">
                No notifications yet.
              </p>
            ) : (
              items.map((item) => (
                <button
                  key={item._id}
                  type="button"
                  onClick={() => !item.isRead && handleMarkRead(item._id)}
                  className={`w-full rounded-xl p-2.5 text-left text-xs transition-colors ${
                    item.isRead
                      ? 'opacity-65'
                      : isAdmin
                      ? 'bg-cmd-bg/80 border border-cmd-mint/20'
                      : 'bg-sage/50 border border-sage-border'
                  }`}
                >
                  <p className="font-semibold">{item.title}</p>
                  <p className="mt-0.5 opacity-80 leading-relaxed">
                    {item.message}
                  </p>
                </button>
              ))
            )}
          </div>

          {!isAdmin && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                navigate('/patient/notifications');
              }}
              className="mt-2 w-full rounded-xl border border-sage-border py-1.5 text-center text-xs font-medium text-forest hover:bg-sage/40"
            >
              Open Notifications Inbox
            </button>
          )}
        </div>
      )}
    </div>
  );
}
