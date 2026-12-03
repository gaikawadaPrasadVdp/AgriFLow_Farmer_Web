import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Button, MarketRateChart, MarketRateTicker, Modal } from '@/components/ui';
import { LocaleProvider } from '@/context/LocaleContext';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

beforeAll(() => {
  if (typeof globalThis.ResizeObserver === 'undefined') {
    globalThis.ResizeObserver = class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
});

describe('UI Components', () => {
  it('renders Button variants and handles loading state', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button variant="primary" onClick={onClick}>
        Save Crop
      </Button>
    );

    const btn = screen.getByRole('button', { name: /save crop/i });
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="primary" isLoading onClick={onClick}>
        Save Crop
      </Button>
    );
    const busyBtn = screen.getByRole('button', { name: /save crop/i });
    expect(busyBtn).toBeDisabled();
    expect(busyBtn).toHaveAttribute('aria-busy', 'true');
  });

  it('opens Modal and closes when Escape is pressed', () => {
    const onClose = vi.fn();
    render(
      <Modal isOpen={true} onClose={onClose} title="Confirm Action">
        <p>Modal body content</p>
      </Modal>
    );

    expect(screen.getByText('Confirm Action')).toBeInTheDocument();
    expect(screen.getByText('Modal body content')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders MarketRateTicker items and hides when empty', () => {
    const { container, rerender } = render(
      <LocaleProvider>
        <MarketRateTicker rates={[]} />
      </LocaleProvider>
    );
    expect(container.firstChild).toBeNull();

    rerender(
      <LocaleProvider>
        <MarketRateTicker
          rates={[
            {
              crop_type: 'Cotton',
              grade: 'A',
              price_per_kg: 72,
              change_percentage: 4.5,
              effective_date: '2026-12-02',
            },
          ]}
        />
      </LocaleProvider>
    );
    expect(screen.getAllByText('Cotton').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('+4.5%').length).toBeGreaterThanOrEqual(1);
  });

  it('renders MarketRateChart empty state and linear trend indicator with >= 3 points', () => {
    const { rerender } = render(
      <LocaleProvider>
        <MarketRateChart history={[]} cropType="Paddy" />
      </LocaleProvider>
    );
    expect(screen.getByText(/No mandi benchmark data available/i)).toBeInTheDocument();

    rerender(
      <LocaleProvider>
        <MarketRateChart
          cropType="Paddy"
          history={[
            { id: '1', crop_type: 'Paddy', grade: 'A', price_per_kg: 24, price_per_qtl: 2400, effective_date: '2026-10-01' },
            { id: '2', crop_type: 'Paddy', grade: 'A', price_per_kg: 25, price_per_qtl: 2500, effective_date: '2026-11-01' },
            { id: '3', crop_type: 'Paddy', grade: 'A', price_per_kg: 27, price_per_qtl: 2700, effective_date: '2026-12-01' },
          ]}
        />
      </LocaleProvider>
    );
    expect(screen.getByText(/Price \(₹\/kg\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Mandi Price Trends/i)).toBeInTheDocument();
    expect(screen.getByLabelText('Historical Mandi Price Chart')).toBeInTheDocument();
  });
});
