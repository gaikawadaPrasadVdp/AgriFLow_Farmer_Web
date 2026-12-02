'use client';

import { useEffect, useState } from 'react';

/**
 * Delays showing a loading indicator (default 300ms) so quick responses
 * do not flash jarring spinners or skeleton placeholders.
 */
export function useDelayedLoading(isLoading: boolean, delayMs: number = 300): boolean {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!isLoading) {
      setShow(false);
      return;
    }
    const timer = window.setTimeout(() => setShow(true), delayMs);
    return () => window.clearTimeout(timer);
  }, [isLoading, delayMs]);

  return show;
}
