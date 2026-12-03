import React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'success' | 'warning' | 'error' | 'info' | 'neutral' | 'harvest';
  size?: 'sm' | 'md';
}

export function Badge({
  className,
  children,
  variant = 'neutral',
  size = 'sm',
  ...props
}: BadgeProps) {
  const variants = {
    success: 'bg-meadow text-canopy-deep border-canopy/30',
    warning: 'bg-amber-50 text-amber-800 border-amberwarm/40',
    error: 'bg-red-50 text-clay-alert border-clay-alert/30',
    info: 'bg-blue-50 text-blue-700 border-blue-200/70',
    neutral: 'bg-canvas text-botanical-muted border-botanical-line',
    harvest: 'bg-harvest-50 text-harvest-800 border-amberwarm/40',
  };

  const sizes = {
    sm: 'text-xs px-2.5 py-0.5 font-medium',
    md: 'text-sm px-3 py-1 font-medium',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border tracking-wide uppercase font-semibold',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
      {children}
    </span>
  );
}
