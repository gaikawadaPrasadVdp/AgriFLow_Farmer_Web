'use client';

import React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';

export interface SortableThProps {
  label: string;
  column: string;
  currentSort: string;
  currentOrder: 'asc' | 'desc';
  onSort: (column: string) => void;
  className?: string;
  alignRight?: boolean;
}

export function SortableTh({
  label,
  column,
  currentSort,
  currentOrder,
  onSort,
  className = 'px-6 py-4',
  alignRight = false,
}: SortableThProps) {
  const isActive = currentSort === column;
  const ariaSort = isActive ? (currentOrder === 'asc' ? 'ascending' : 'descending') : 'none';

  return (
    <th aria-sort={ariaSort} className={className}>
      <button
        type="button"
        onClick={() => onSort(column)}
        className={`inline-flex items-center gap-1.5 font-bold uppercase tracking-wider hover:text-canopy-deep transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy rounded ${
          isActive ? 'text-canopy-deep' : 'text-botanical-muted'
        } ${alignRight ? 'ml-auto' : ''}`}
      >
        <span>{label}</span>
        {isActive ? (
          currentOrder === 'asc' ? (
            <ArrowUp size={13} className="text-canopy shrink-0" aria-hidden="true" />
          ) : (
            <ArrowDown size={13} className="text-canopy shrink-0" aria-hidden="true" />
          )
        ) : (
          <ArrowUpDown size={12} className="text-botanical-faint shrink-0 opacity-70" aria-hidden="true" />
        )}
      </button>
    </th>
  );
}
