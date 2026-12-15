'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { API_BASE_URL, notificationService, apiClient } from '@/services';
import { NotificationOut } from '@/types';

interface NotificationContextType {
  unreadCount: number;
  recentNotifications: NotificationOut[];
  refreshCount: () => Promise<void>;
  refreshRecent: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isFarmer } = useAuth();
  const { showToast } = useToast();
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [recentNotifications, setRecentNotifications] = useState<NotificationOut[]>([]);
  const eventSourceRef = useRef<EventSource | null>(null);

  const refreshCount = useCallback(async () => {
    if (!isAuthenticated || !isFarmer) return;
    try {
      const res = await notificationService.getUnreadCount();
      if (typeof res.data?.unread_count === 'number') {
        setUnreadCount(res.data.unread_count);
      }
    } catch {
      // ignore transient polling failure
    }
  }, [isAuthenticated, isFarmer]);

  const refreshRecent = useCallback(async () => {
    if (!isAuthenticated || !isFarmer) return;
    try {
      const res = await notificationService.getNotifications(1, 5, 'all');
      if (Array.isArray(res.data)) {
        setRecentNotifications(res.data);
      }
    } catch {
      // ignore
    }
  }, [isAuthenticated, isFarmer]);

  useEffect(() => {
    if (!isAuthenticated || !isFarmer) {
      setUnreadCount(0);
      setRecentNotifications([]);
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
      return;
    }

    refreshCount();
    refreshRecent();

    let cancelled = false;
    let reconnectTimer: number | null = null;

    const connectSse = async () => {
      try {
        const res = await apiClient.post<{ data?: { ticket?: string } }>('/events/ticket');
        const ticket = res.data?.data?.ticket;
        if (!ticket || cancelled) return;

        const es = new EventSource(
          `${API_BASE_URL}/events/stream?ticket=${encodeURIComponent(ticket)}`
        );
        eventSourceRef.current = es;

        const handleEvent = (ev: MessageEvent) => {
          refreshCount();
          refreshRecent();
          try {
            const payload = JSON.parse(ev.data || '{}');
            if (payload?.title || payload?.message) {
              showToast({
                title: payload.title || 'New Alert',
                message: payload.message || 'You have a new farm update.',
                variant: 'info',
              });
            }
          } catch {
            // ignore non-json heartbeat/data
          }
        };

        es.addEventListener('notification', handleEvent);
        es.onmessage = handleEvent;
        es.onerror = () => {
          es.close();
          eventSourceRef.current = null;
          if (!cancelled) {
            reconnectTimer = window.setTimeout(connectSse, 15000);
          }
        };
      } catch {
        // SSE optional; polling fallback remains active
      }
    };

    connectSse();

    // Polling fallback every 30 seconds
    const interval = window.setInterval(() => {
      refreshCount();
    }, 30000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }
    };
  }, [isAuthenticated, isFarmer, refreshCount, refreshRecent, showToast]);

  const markAsRead = async (id: string) => {
    try {
      await notificationService.markAsRead(id);
      setUnreadCount((prev) => Math.max(0, prev - 1));
      setRecentNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  const markAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setUnreadCount(0);
      setRecentNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      console.error('Failed to mark all notifications as read:', err);
    }
  };

  return (
    <NotificationContext.Provider
      value={{
        unreadCount,
        recentNotifications,
        refreshCount,
        refreshRecent,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within a NotificationProvider');
  }
  return context;
}
