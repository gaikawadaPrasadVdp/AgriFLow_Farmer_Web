'use client';

import React, { useId, useState } from 'react';
import { cn } from '@/lib/utils';
import { Eye, EyeOff } from 'lucide-react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  showPasswordToggle?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      label,
      error,
      helperText,
      leftIcon,
      rightIcon,
      id,
      type,
      disabled,
      showPasswordToggle,
      ...props
    },
    ref
  ) => {
    const autoId = useId();
    const inputId = id || autoId;
    const messageId = `${inputId}-msg`;
    const [showPassword, setShowPassword] = useState(false);

    const isPassword = type === 'password' && showPasswordToggle !== false;
    const resolvedType = isPassword && showPassword ? 'text' : type;
    const hasRightSlot = Boolean(rightIcon || isPassword);

    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-semibold text-forest select-none"
          >
            {label}
            {props.required && <span className="text-red-500 ml-1" aria-hidden="true">*</span>}
          </label>
        )}
        <div className="relative rounded-xl shadow-xs">
          {leftIcon && (
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-botanical-muted" aria-hidden="true">
              {leftIcon}
            </div>
          )}
          <input
            ref={ref}
            id={inputId}
            type={resolvedType}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={error || helperText ? messageId : undefined}
            className={cn(
              'block w-full rounded-xl border border-botanical-line bg-white px-3.5 py-2.5 text-sm text-botanical-ink placeholder:text-botanical-faint transition-colors focus:border-canopy focus:outline-none focus:ring-2 focus:ring-canopy/20 disabled:bg-canvas disabled:text-botanical-muted disabled:cursor-not-allowed',
              leftIcon && 'pl-10',
              hasRightSlot && 'pr-10',
              error && 'border-red-500 focus:border-red-500 focus:ring-red-500/20',
              className
            )}
            {...props}
          />
          {isPassword ? (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-botanical-muted hover:text-forest focus-visible:outline-none focus-visible:text-forest"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              tabIndex={0}
            >
              {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
            </button>
          ) : rightIcon ? (
            <div className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-botanical-muted">
              {rightIcon}
            </div>
          ) : null}
        </div>
        {error ? (
          <p id={messageId} className="text-xs font-medium text-red-600 animate-fadeIn">
            {error}
          </p>
        ) : helperText ? (
          <p id={messageId} className="text-xs text-botanical-muted">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';
