'use client';

import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationBarProps {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  isFetching?: boolean;
  pageSizeOptions?: number[];
}

export function PaginationBar({
  page,
  pageSize,
  total,
  totalPages,
  onPageChange,
  onPageSizeChange,
  isFetching = false,
  pageSizeOptions = [10, 20, 50],
}: PaginationBarProps) {
  if (total <= 0) return null;

  const safeTotalPages = Math.max(1, totalPages || Math.ceil(total / Math.max(1, pageSize)));
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);

  const pages: (number | 'ellipsis')[] = [];
  if (safeTotalPages <= 7) {
    for (let i = 1; i <= safeTotalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push('ellipsis');
    const winStart = Math.max(2, page - 1);
    const winEnd = Math.min(safeTotalPages - 1, page + 1);
    for (let i = winStart; i <= winEnd; i++) pages.push(i);
    if (page < safeTotalPages - 2) pages.push('ellipsis');
    pages.push(safeTotalPages);
  }

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-6 py-3.5 border-t border-botanical-line bg-canvas/70 text-xs text-botanical-muted"
    >
      <div className="flex items-center gap-3 flex-wrap">
        <span className="tabular-nums">
          Showing <strong className="text-forest">{start}–{end}</strong> of{' '}
          <strong className="text-forest">{total}</strong>
        </span>
        {isFetching && (
          <span className="inline-flex items-center gap-1.5 text-canopy-deep font-medium">
            <span className="w-3 h-3 border-2 border-meadow border-t-canopy rounded-full animate-spin" />
            Updating…
          </span>
        )}
        {onPageSizeChange && (
          <label className="inline-flex items-center gap-1.5">
            <span className="text-botanical-muted">Rows:</span>
            <select
              aria-label="Rows per page"
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="rounded-lg border border-botanical-line bg-white px-2 py-1 text-xs font-medium text-forest focus:outline-none focus-visible:ring-2 focus-visible:ring-canopy/30"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Previous page"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-botanical-line bg-white text-forest font-medium hover:bg-meadow/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy"
        >
          <ChevronLeft size={14} aria-hidden="true" />
          <span className="hidden sm:inline">Prev</span>
        </button>

        {pages.map((item, idx) =>
          item === 'ellipsis' ? (
            <span key={`e-${idx}`} className="px-1.5 text-botanical-faint select-none">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === page ? 'page' : undefined}
              className={`min-w-[30px] h-[30px] rounded-lg border text-xs font-mono font-semibold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy ${
                item === page
                  ? 'border-forest bg-forest text-white shadow-xs'
                  : 'border-botanical-line bg-white text-forest hover:bg-meadow/50'
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(safeTotalPages, page + 1))}
          disabled={page >= safeTotalPages}
          aria-label="Next page"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-botanical-line bg-white text-forest font-medium hover:bg-meadow/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-canopy"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
