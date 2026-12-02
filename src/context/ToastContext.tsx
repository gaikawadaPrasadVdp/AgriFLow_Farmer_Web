'use client';

import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastOptions {
  title?: string;
  message: string;
  variant?: ToastVariant;
  durationMs?: number;
}

interface ToastItem extends ToastOptions {
  id: string;
  variant: ToastVariant;
}

interface ToastContextType {
  showToast: (opts: ToastOptions) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [paused, setPaused] = useState(false);
  const timersRef = useRef<Map<string, number>>(new Map());

  const dismissToast = useCallback((id: string) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const scheduleDismiss = useCallback(
    (id: string, durationMs: number) => {
      const existing = timersRef.current.get(id);
      if (existing) window.clearTimeout(existing);
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    [dismissToast]
  );

  const showToast = useCallback(
    ({ title, message, variant = 'info', durationMs = 4000 }: ToastOptions) => {
      const id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      setToasts((prev) => [{ id, title, message, variant, durationMs }, ...prev].slice(0, 3));
      if (!paused) {
        scheduleDismiss(id, durationMs);
      }
    },
    [paused, scheduleDismiss]
  );

  const handleMouseEnter = () => {
    setPaused(true);
    timersRef.current.forEach((timer) => window.clearTimeout(timer));
    timersRef.current.clear();
  };

  const handleMouseLeave = () => {
    setPaused(false);
    toasts.forEach((t) => scheduleDismiss(t.id, t.durationMs || 4000));
  };

  const icons: Record<ToastVariant, React.ReactNode> = {
    success: <CheckCircle2 className="w-4 h-4 text-canopy-deep shrink-0" aria-hidden="true" />,
    error: <AlertCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />,
    warning: <AlertTriangle className="w-4 h-4 text-harvest-600 shrink-0" aria-hidden="true" />,
    info: <Info className="w-4 h-4 text-forest shrink-0" aria-hidden="true" />,
  };

  const accents: Record<ToastVariant, string> = {
    success: 'border-canopy/40 bg-white',
    error: 'border-red-300 bg-red-50/95',
    warning: 'border-amberwarm/50 bg-harvest-50/95',
    info: 'border-botanical-line bg-white',
  };

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      <div
        aria-live="polite"
        aria-label="Notifications"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="fixed bottom-20 lg:bottom-5 right-4 z-50 flex flex-col-reverse gap-2.5 w-[calc(100vw-2rem)] max-w-[356px] pointer-events-none"
      >
        {toasts.map((toast, idx) => (
          <div
            key={toast.id}
            role="status"
            style={{
              transform: idx === 0 ? undefined : `scale(${1 - idx * 0.03})`,
              opacity: idx === 0 ? 1 : 0.92,
            }}
            className={cn(
              'pointer-events-auto rounded-2xl border p-3.5 shadow-lg backdrop-blur-md transition-all duration-200 flex items-start gap-3 animate-fadeIn',
              accents[toast.variant]
            )}
          >
            <div className="mt-0.5">{icons[toast.variant]}</div>
            <div className="flex-1 min-w-0 text-xs">
              {toast.title && <div className="font-bold text-forest mb-0.5">{toast.title}</div>}
              <p className="text-botanical-ink leading-snug break-words">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="p-1 rounded-lg text-botanical-muted hover:text-forest hover:bg-canvas transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
