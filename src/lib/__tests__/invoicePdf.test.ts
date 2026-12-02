import { beforeEach, describe, expect, it, vi } from 'vitest';

const saveMock = vi.fn();
const textMock = vi.fn();
const rectMock = vi.fn();
const roundedRectMock = vi.fn();
const setFillColorMock = vi.fn();
const setTextColorMock = vi.fn();
const setFontSizeMock = vi.fn();
const setDrawColorMock = vi.fn();

vi.mock('jspdf', () => ({
  jsPDF: vi.fn().mockImplementation(function MockJsPdf() {
    return {
      setFillColor: setFillColorMock,
      rect: rectMock,
      roundedRect: roundedRectMock,
      setTextColor: setTextColorMock,
      setFontSize: setFontSizeMock,
      setDrawColor: setDrawColorMock,
      text: textMock,
      save: saveMock,
    };
  }),
}));

import {
  downloadGrainOfferReceiptPdf,
  downloadSeedInvoicePdf,
  downloadTransactionReceiptPdf,
} from '@/lib/invoicePdf';

describe('invoicePdf generators', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('generates seed invoice PDF including farmer code', () => {
    downloadSeedInvoicePdf({
      id: 'ord-12345678',
      invoice_number: 'INV-2026-001',
      quantity_kg: 50,
      grade: 'A',
      total_amount: 12500,
      payment_status: 'paid',
      farmerName: 'Kiran Rao',
      farmerCode: 'FARM-2026-00012',
      seed: { id: 'seed-1', name: 'Kaveri Cotton', variety: 'BG-II', price_per_kg: 250, stock_kg: 100 },
    });

    expect(textMock).toHaveBeenCalledWith(
      expect.stringContaining('FARM-2026-00012'),
      expect.any(Number),
      expect.any(Number)
    );
    expect(saveMock).toHaveBeenCalledWith('INV-2026-001.pdf');
  });

  it('generates transaction ledger receipt PDF', () => {
    downloadTransactionReceiptPdf({
      id: 'txn-abcdef12',
      invoice_number: 'TXN-9988',
      reference_type: 'grain_sale',
      direction: 'credit',
      amount: 45000,
      status: 'completed',
      description: 'Paddy procurement settlement',
      created_at: '2026-12-01T10:00:00Z',
      farmerName: 'Kiran Rao',
      farmerCode: 'FARM-2026-00012',
    });

    expect(textMock).toHaveBeenCalledWith(
      expect.stringContaining('CREDIT'),
      expect.any(Number),
      expect.any(Number)
    );
    expect(saveMock).toHaveBeenCalledWith('TXN-9988-receipt.pdf');
  });

  it('generates grain settlement receipt PDF', () => {
    downloadGrainOfferReceiptPdf({
      id: '11223344-abcd-ef00',
      crop_type: 'Cotton',
      grade: 'A',
      quantity_kg: 1000,
      good_material_kg: 960,
      wastage_kg: 40,
      price_per_kg: 72,
      total_amount: 69120,
      status: 'paid',
      created_at: '2026-12-01T10:00:00Z',
      farmerCode: 'FARM-2026-00012',
    });

    expect(textMock).toHaveBeenCalledWith(
      expect.stringContaining('69120.00'),
      expect.any(Number),
      expect.any(Number)
    );
    expect(saveMock).toHaveBeenCalledWith('GS-11223344-settlement.pdf');
  });
});
