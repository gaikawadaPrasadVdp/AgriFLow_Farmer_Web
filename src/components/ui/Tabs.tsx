'use client';

import React from 'react';
import { cn } from '@/lib/utils';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: number | string;
}

export interface TabsProps {
  tabs: TabItem[];
  activeTab: string;
  onChange: (id: string) => void;
  className?: string;
}

export function Tabs({ tabs, activeTab, onChange, className }: TabsProps) {
  return (
    <div
      role="tablist"
      className={cn(
        'flex items-center gap-2 border-b border-botanical-line overflow-x-auto no-scrollbar snap-x snap-mandatory overscroll-x-contain',
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              'snap-start flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors duration-150 whitespace-nowrap -mb-[1px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy rounded-t-lg',
              isActive
                ? 'border-canopy text-forest font-bold'
                : 'border-transparent text-botanical-muted hover:text-forest hover:border-botanical-line'
            )}
          >
            {tab.icon && <span className="shrink-0" aria-hidden="true">{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.badge !== undefined && (
              <span
                className={cn(
                  'px-2 py-0.5 text-xs font-mono font-bold tabular-nums rounded-full',
                  isActive
                    ? 'bg-meadow text-canopy-deep'
                    : 'bg-canvas text-botanical-muted'
                )}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
