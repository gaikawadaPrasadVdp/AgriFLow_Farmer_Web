'use client';

import React, { useId } from 'react';
import { cn } from '@/lib/utils';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  helperText?: string;
  options?: SelectOption[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      options,
      children,
      id,
      disabled,
      ...props
    },
    ref
  ) => {
    const autoId = useId();
    const selectId = id || autoId;
    const messageId = `${selectId}-msg`;

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={selectId}
            className="block text-sm font-semibold text-forest select-none"
          >
            {label}
            {props.required && <span className="text-red-500 ml-1" aria-hidden="true">*</span>}
          </label>
        )}
        <div className="relative rounded-xl shadow-xs">
          <select
            ref={ref}
            id={selectId}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={error || helperText ? messageId : undefined}
            className={cn(
              'block w-full appearance-none rounded-xl border border-botanical-line bg-white px-3.5 py-2.5 pr-10 text-sm text-botanical-ink placeholder:text-botanical-faint transition-colors focus:border-canopy focus:outline-none focus:ring-2 focus:ring-canopy/20 disabled:bg-canvas disabled:text-botanical-muted disabled:cursor-not-allowed',
              error && 'border-red-500 focus:border-red-500 focus:ring-red-500/20',
              className
            )}
            {...props}
          >
            {options
              ? options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))
              : children}
          </select>
          <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center pointer-events-none text-botanical-muted" aria-hidden="true">
            <ChevronDown className="w-4 h-4" />
          </div>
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

Select.displayName = 'Select';
