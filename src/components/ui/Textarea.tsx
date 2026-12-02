'use client';

import React, { useId } from 'react';
import { cn } from '@/lib/utils';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, label, error, helperText, id, disabled, ...props }, ref) => {
    const autoId = useId();
    const textareaId = id || autoId;
    const messageId = `${textareaId}-msg`;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={textareaId}
            className="block text-sm font-semibold text-forest select-none"
          >
            {label}
            {props.required && <span className="text-red-500 ml-1" aria-hidden="true">*</span>}
          </label>
        )}
        <div className="relative rounded-xl shadow-xs">
          <textarea
            ref={ref}
            id={textareaId}
            disabled={disabled}
            rows={props.rows || 3}
            aria-invalid={error ? true : undefined}
            aria-describedby={error || helperText ? messageId : undefined}
            className={cn(
              'block w-full rounded-xl border border-botanical-line bg-white px-3.5 py-2.5 text-sm text-botanical-ink placeholder:text-botanical-faint transition-colors focus:border-canopy focus:outline-none focus:ring-2 focus:ring-canopy/20 disabled:bg-canvas disabled:text-botanical-muted disabled:cursor-not-allowed resize-y',
              error && 'border-red-500 focus:border-red-500 focus:ring-red-500/20',
              className
            )}
            {...props}
          />
        </div>
        {error ? (
          <p id={messageId} className="text-xs font-medium text-red-600 animate-fadeIn">{error}</p>
        ) : helperText ? (
          <p id={messageId} className="text-xs text-botanical-muted">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Textarea.displayName = 'Textarea';
