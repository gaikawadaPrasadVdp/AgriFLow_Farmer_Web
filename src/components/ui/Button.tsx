import React from 'react';
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'outlineDark' | 'ghost' | 'danger' | 'harvest';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      children,
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      disabled,
      type = 'button',
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium rounded-xl transition-[background-color,border-color,color,box-shadow,transform] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed select-none active:scale-[0.98]';

    const variants = {
      primary:
        'bg-forest hover:bg-forest-soft text-white shadow-sm hover:shadow-forest/20 focus-visible:ring-canopy',
      secondary:
        'bg-canvas hover:bg-meadow text-forest border border-botanical-line focus-visible:ring-canopy',
      harvest:
        'bg-amberwarm hover:bg-harvest-500 text-forest font-bold shadow-sm hover:shadow-amberwarm/20 focus-visible:ring-amberwarm',
      outline:
        'border border-botanical-line hover:border-canopy/50 text-botanical-ink bg-white hover:bg-canvas focus-visible:ring-canopy',
      outlineDark:
        'border border-white/35 bg-transparent hover:bg-white/10 text-white hover:text-white focus-visible:ring-canopy-light',
      ghost:
        'text-botanical-muted hover:text-forest hover:bg-meadow/60 focus-visible:ring-canopy',
      danger:
        'bg-clay-alert hover:bg-red-700 text-white shadow-sm focus-visible:ring-clay-alert',
    };

    const sizes = {
      sm: 'text-xs px-3 py-1.5 gap-1.5 min-h-[34px]',
      md: 'text-sm px-4 py-2.5 gap-2 min-h-[40px]',
      lg: 'text-base px-6 py-3.5 gap-2.5 font-semibold min-h-[46px]',
    };

    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || isLoading}
        aria-busy={isLoading || undefined}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>{children}</span>
          </>
        ) : (
          <>
            {leftIcon && <span className="shrink-0">{leftIcon}</span>}
            <span>{children}</span>
            {rightIcon && <span className="shrink-0">{rightIcon}</span>}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
