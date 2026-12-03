'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useNotifications, useToast } from '@/context';
import { notificationService } from '@/services';
import { NotificationOut } from '@/types';
import { Card, Button, Skeleton, Alert, PaginationBar } from '@/components/ui';
import { formatDateTime, parseApiError, safeArray } from '@/lib/utils';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import {
  Bell,
  CheckCheck,
  Info,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';

function resolveNotificationRoute(refType?: string | null): string | null {
  const key = (refType || '').toLowerCase();
  if (key.includes('seed')) return '/seed-store?tab=purchases';
  if (key.includes('crop') || key.includes('visit') || key.includes('inspection')) return '/crops';
  if (key.includes('grain') || key.includes('offer')) return '/grain-sales';
  if (key.includes('booking') || key.includes('warehouse') || key.includes('slot')) return '/warehouses?tab=bookings';
  if (key.includes('bank') || key.includes('profile') || key.includes('doc')) return '/profile';
  if (key.includes('transaction') || key.includes('payment')) return '/transactions';
  return null;
}

export default function FarmerNotificationsPage() {
  const router = useRouter();
  const { t, locale } = useLocale();
  const { unreadCount, refreshCount } = useNotifications();
  const { showToast } = useToast();
  const [notifications, setNotifications] = useState<NotificationOut[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const showSkeleton = useDelayedLoading(loading && notifications.length === 0, 300);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await notificationService.getNotifications(page, pageSize, filter);
      setNotifications(safeArray(res.data));
      setTotal(res.pagination?.total || 0);
      setTotalPages(res.pagination?.total_pages || 1);
    } catch (err: unknown) {
      setError(parseApiError(err) || t('unexpectedError'));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, filter, t]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkRead = async (id: string) => {
    setError(null);
    try {
      await notificationService.markAsRead(id);
      if (filter === 'unread') {
        await fetchNotifications();
      } else {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
        );
      }
      refreshCount();
      showToast({ title: t('markRead'), message: t('markRead'), variant: 'success' });
    } catch (err: unknown) {
      setError(parseApiError(err));
    }
  };

  const handleMarkAllRead = async () => {
    setError(null);
    try {
      await notificationService.markAllAsRead();
      if (filter === 'unread') {
        setPage(1);
        await fetchNotifications();
      } else {
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      }
      refreshCount();
      showToast({ title: t('markAllRead'), message: t('allMarkedReadSuccess'), variant: 'success' });
    } catch (err: unknown) {
      setError(parseApiError(err));
    }
  };

  const filteredNotifications = notifications;

  const getIcon = (type: string) => {
    switch (type) {
      case 'success':
        return <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-600 shrink-0" />;
      default:
        return <Info className="w-5 h-5 text-blue-600 shrink-0" />;
    }
  };

  const handleOpenNotification = async (notif: NotificationOut) => {
    if (!notif.is_read) {
      await handleMarkRead(notif.id);
    }
    const target = resolveNotificationRoute(notif.reference_type);
    if (target) {
      router.push(target);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest tracking-tight flex items-center gap-2.5">
            <Bell className="w-7 h-7 text-canopy" />
            {t('notificationsTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-botanical-muted">
            {t('notificationsSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchNotifications}
            isLoading={loading}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            {t('refresh')}
          </Button>

          {unreadCount > 0 && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleMarkAllRead}
              leftIcon={<CheckCheck className="w-4 h-4 text-canopy" />}
            >
              {locale === 'en' ? 'Mark All as Read' : t('markAllRead')}
            </Button>
          )}
        </div>
      </div>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}

      {/* Filter Chips */}
      <div className="flex items-center gap-2 snap-x snap-mandatory overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => { setFilter('all'); setPage(1); }}
          className={`snap-start px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
            filter === 'all'
              ? 'bg-forest text-white shadow-xs'
              : 'bg-white text-botanical-muted border border-botanical-line hover:bg-meadow'
          }`}
        >
          {t('all')}{filter === 'all' ? ` (${total})` : ''}
        </button>
        <button
          type="button"
          onClick={() => { setFilter('unread'); setPage(1); }}
          className={`snap-start px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
            filter === 'unread'
              ? 'bg-forest text-white shadow-xs'
              : 'bg-white text-botanical-muted border border-botanical-line hover:bg-meadow'
          }`}
        >
          {t('unreadOnly')} ({unreadCount})
        </button>
      </div>

      {/* Notification List */}
      {showSkeleton ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-5 rounded-2xl bg-white border border-botanical-line space-y-2">
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      ) : filteredNotifications.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <Bell className="w-12 h-12 text-botanical-faint mx-auto" />
          <h3 className="font-bold text-forest">{t('noNotificationsTitle')}</h3>
          <p className="text-xs text-botanical-muted">
            {t('noNotificationsDesc')}
          </p>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="space-y-3">
            {filteredNotifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => handleOpenNotification(notif)}
                className={`p-5 rounded-2xl border transition-all flex items-start justify-between gap-4 cursor-pointer ${
                  notif.is_read
                    ? 'bg-white border-botanical-line hover:bg-canvas/50'
                    : 'bg-meadow/60 border-canopy/30 shadow-xs hover:bg-meadow'
                }`}
              >
                <div className="flex items-start gap-3.5">
                  <div className="mt-0.5">{getIcon(notif.type)}</div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-forest">{notif.title}</h4>
                      {!notif.is_read && (
                        <span className="w-2 h-2 rounded-full bg-canopy animate-pulse" />
                      )}
                    </div>
                    <p className="text-xs text-botanical-ink/90 leading-relaxed">{notif.message}</p>
                    <span className="text-[11px] text-botanical-muted block pt-1">
                      {formatDateTime(notif.created_at, locale)}
                    </span>
                  </div>
                </div>

                {!notif.is_read && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMarkRead(notif.id);
                    }}
                    className="text-xs text-canopy-deep hover:text-forest"
                  >
                    {t('markRead')}
                  </Button>
                )}
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-botanical-line overflow-hidden shadow-xs">
            <PaginationBar
              page={page}
              pageSize={pageSize}
              total={total}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={(sz) => {
                setPageSize(sz);
                setPage(1);
              }}
              pageSizeOptions={[10, 15, 30]}
              isFetching={loading}
            />
          </div>
        </div>
      )}
    </div>
  );
}
