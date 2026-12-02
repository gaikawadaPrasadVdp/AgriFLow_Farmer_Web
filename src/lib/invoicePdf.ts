import { jsPDF } from 'jspdf';
import { SeedPublic } from '@/types';

export interface SeedInvoiceInput {
  id?: string;
  order_id?: string;
  invoice_number?: string | null;
  seed_name?: string;
  seed?: SeedPublic | null;
  quantity_kg?: number;
  price_per_kg?: number;
  total_amount?: number;
  grade?: string | null;
  warehouse_name?: string | null;
  warehouseName?: string;
  pickup_date?: string | null;
  payment_status?: string | null;
  payment_status_label?: string | null;
  created_at?: string;
  farmerName?: string;
  farmerPhone?: string;
  farmerCode?: string | null;
}

export interface TransactionReceiptInput {
  id: string;
  reference_type: string;
  amount: number;
  direction: string;
  status: string;
  description?: string | null;
  invoice_number?: string | null;
  transaction_id?: string | null;
  created_at: string;
  farmerName?: string;
  farmerPhone?: string;
  farmerCode?: string | null;
}

export interface GrainOfferReceiptInput {
  id: string;
  crop_type: string;
  grade: string;
  quantity_kg: number;
  good_material_kg: number;
  wastage_kg: number;
  price_per_kg?: number | null;
  offered_price_per_kg?: number | null;
  total_amount: number;
  status: string;
  created_at: string;
  farmerName?: string;
  farmerPhone?: string;
  farmerCode?: string | null;
}

export function downloadSeedInvoicePdf(order: SeedInvoiceInput) {
  const doc = new jsPDF();
  const invoiceNum =
    order.invoice_number || `INV-${(order.order_id || order.id || '00000000').slice(0, 8)}`;
  const seedName = order.seed_name || order.seed?.name || 'Certified Seed';
  const variety = order.seed?.variety || 'Certified Hybrid';
  const qty = Number(order.quantity_kg || 0);
  const pricePerKg = Number(order.price_per_kg || 0);
  const total = Number(order.total_amount || qty * pricePerKg);
  const grade = order.grade || 'A';
  const warehouseName =
    order.warehouse_name || order.warehouseName || 'Sri Siva Sai Seeds Regional Hub';
  const statusLabel =
    order.payment_status_label || order.payment_status || 'Pending at Warehouse';
  const dateStr = order.created_at
    ? new Date(order.created_at).toLocaleString('en-IN')
    : new Date().toLocaleString('en-IN');

  // Header band
  doc.setFillColor(21, 48, 42); // #15302A forest
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text('Sri Siva Sai Seeds', 16, 16);
  doc.setFontSize(10);
  doc.text('AgriFlow Farmer Portal - Official Seed Order Invoice', 16, 24);

  // Amber accent stripe
  doc.setFillColor(227, 154, 59); // #E39A3B
  doc.rect(0, 34, 210, 2, 'F');

  // Metadata
  doc.setTextColor(28, 42, 33);
  doc.setFontSize(10);
  doc.text(`Invoice Number: ${invoiceNum}`, 16, 48);
  doc.text(`Date: ${dateStr}`, 16, 55);
  doc.text(`Payment Status: ${statusLabel}`, 16, 62);
  if (order.farmerName || order.farmerCode) {
    const idPart = order.farmerCode ? ` [${order.farmerCode}]` : '';
    const phonePart = order.farmerPhone ? ` (+91 ${order.farmerPhone})` : '';
    doc.text(
      `Farmer: ${order.farmerName || 'Registered Farmer'}${idPart}${phonePart}`,
      16,
      69
    );
  }

  // Order box
  doc.setDrawColor(225, 232, 216);
  doc.setFillColor(243, 246, 236);
  doc.roundedRect(16, 78, 178, 62, 3, 3, 'FD');

  doc.setFontSize(12);
  doc.setTextColor(21, 48, 42);
  doc.text('Order Breakdown', 22, 89);

  doc.setFontSize(10);
  doc.setTextColor(28, 42, 33);
  doc.text(`Seed Product: ${seedName} (${variety})`, 22, 100);
  doc.text(`Quality Grade: Grade ${grade}`, 22, 108);
  doc.text(`Quantity: ${qty} kg @ Rs. ${pricePerKg.toFixed(2)} / kg`, 22, 116);
  doc.text(`Collection Hub: ${warehouseName}`, 22, 124);
  if (order.pickup_date) {
    doc.text(`Preferred Pickup Date: ${order.pickup_date}`, 22, 132);
  }

  // Total highlight
  doc.setFillColor(233, 240, 221);
  doc.roundedRect(16, 148, 178, 22, 3, 3, 'F');
  doc.setFontSize(13);
  doc.setTextColor(21, 48, 42);
  doc.text(`Total Payable Amount: Rs. ${total.toFixed(2)}`, 22, 162);

  // Footer
  doc.setFontSize(9);
  doc.setTextColor(101, 114, 104);
  doc.text(
    'Sri Siva Sai Seeds, Kurnool, Andhra Pradesh 518004 - Toll-Free Helpline: 1800-425-7890',
    16,
    275
  );

  doc.save(`${invoiceNum}.pdf`);
}

export function downloadTransactionReceiptPdf(txn: TransactionReceiptInput) {
  const doc = new jsPDF();
  const receiptRef =
    txn.invoice_number || txn.transaction_id || `TXN-${txn.id.slice(0, 8).toUpperCase()}`;
  const isCredit = txn.direction === 'credit';
  const dateStr = txn.created_at
    ? new Date(txn.created_at).toLocaleString('en-IN')
    : new Date().toLocaleString('en-IN');

  doc.setFillColor(21, 48, 42);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text('Sri Siva Sai Seeds', 16, 16);
  doc.setFontSize(10);
  doc.text('AgriFlow Farmer Portal - Official Payment & Ledger Receipt', 16, 24);

  doc.setFillColor(227, 154, 59);
  doc.rect(0, 34, 210, 2, 'F');

  doc.setTextColor(28, 42, 33);
  doc.setFontSize(10);
  doc.text(`Receipt / Invoice Reference: ${receiptRef}`, 16, 48);
  doc.text(`Timestamp: ${dateStr}`, 16, 55);
  doc.text(`Entry Direction: ${isCredit ? 'CREDIT (Payout / Inflow)' : 'DEBIT (Purchase / Outflow)'}`, 16, 62);
  doc.text(`Settlement Status: ${txn.status.toUpperCase()}`, 16, 69);
  if (txn.farmerName || txn.farmerCode) {
    const idPart = txn.farmerCode ? ` [${txn.farmerCode}]` : '';
    const phonePart = txn.farmerPhone ? ` (+91 ${txn.farmerPhone})` : '';
    doc.text(`Farmer: ${txn.farmerName || 'Registered Farmer'}${idPart}${phonePart}`, 16, 76);
  }

  doc.setDrawColor(225, 232, 216);
  doc.setFillColor(243, 246, 236);
  doc.roundedRect(16, 86, 178, 46, 3, 3, 'FD');
  doc.setFontSize(12);
  doc.setTextColor(21, 48, 42);
  doc.text('Transaction Details', 22, 97);

  doc.setFontSize(10);
  doc.setTextColor(28, 42, 33);
  doc.text(`Category: ${txn.reference_type.replace(/_/g, ' ').toUpperCase()}`, 22, 108);
  doc.text(`Description: ${txn.description || 'AgriFlow Digital Ledger Entry'}`, 22, 116);
  if (txn.transaction_id) {
    doc.text(`Bank / Gateway Reference: ${txn.transaction_id}`, 22, 124);
  }

  doc.setFillColor(233, 240, 221);
  doc.roundedRect(16, 140, 178, 22, 3, 3, 'F');
  doc.setFontSize(13);
  doc.setTextColor(21, 48, 42);
  doc.text(
    `${isCredit ? 'Credited' : 'Debited'} Amount: Rs. ${Number(txn.amount || 0).toFixed(2)}`,
    22,
    154
  );

  doc.setFontSize(9);
  doc.setTextColor(101, 114, 104);
  doc.text(
    'Sri Siva Sai Seeds, Kurnool, Andhra Pradesh 518004 - Digitally Verified Ledger Receipt',
    16,
    275
  );

  doc.save(`${receiptRef}-receipt.pdf`);
}

export function downloadGrainOfferReceiptPdf(offer: GrainOfferReceiptInput) {
  const doc = new jsPDF();
  const refCode = `GS-${offer.id.slice(0, 8).toUpperCase()}`;
  const rate = Number(offer.price_per_kg || offer.offered_price_per_kg || 0);
  const dateStr = offer.created_at
    ? new Date(offer.created_at).toLocaleString('en-IN')
    : new Date().toLocaleString('en-IN');

  doc.setFillColor(21, 48, 42);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text('Sri Siva Sai Seeds', 16, 16);
  doc.setFontSize(10);
  doc.text('AgriFlow Farmer Portal - Grain Settlement & Procurement Receipt', 16, 24);

  doc.setFillColor(227, 154, 59);
  doc.rect(0, 34, 210, 2, 'F');

  doc.setTextColor(28, 42, 33);
  doc.setFontSize(10);
  doc.text(`Procurement Reference: ${refCode}`, 16, 48);
  doc.text(`Date: ${dateStr}`, 16, 55);
  doc.text(`Status: ${offer.status.toUpperCase()}`, 16, 62);
  if (offer.farmerName || offer.farmerCode) {
    const idPart = offer.farmerCode ? ` [${offer.farmerCode}]` : '';
    const phonePart = offer.farmerPhone ? ` (+91 ${offer.farmerPhone})` : '';
    doc.text(`Farmer: ${offer.farmerName || 'Registered Farmer'}${idPart}${phonePart}`, 16, 69);
  }

  doc.setDrawColor(225, 232, 216);
  doc.setFillColor(243, 246, 236);
  doc.roundedRect(16, 78, 178, 60, 3, 3, 'FD');
  doc.setFontSize(12);
  doc.setTextColor(21, 48, 42);
  doc.text('Quality Grading & Weight Breakdown', 22, 89);

  doc.setFontSize(10);
  doc.setTextColor(28, 42, 33);
  doc.text(`Commodity: ${offer.crop_type} (Grade ${offer.grade})`, 22, 100);
  doc.text(`Gross Offered Quantity: ${Number(offer.quantity_kg || 0)} kg`, 22, 108);
  doc.text(`Accepted Good Material: ${Number(offer.good_material_kg || 0)} kg`, 22, 116);
  doc.text(`Winnowing Wastage Deducted: ${Number(offer.wastage_kg || 0)} kg`, 22, 124);
  doc.text(`Procurement Rate: Rs. ${rate.toFixed(2)} / kg`, 22, 132);

  doc.setFillColor(233, 240, 221);
  doc.roundedRect(16, 146, 178, 22, 3, 3, 'F');
  doc.setFontSize(13);
  doc.setTextColor(21, 48, 42);
  doc.text(`Total Settlement Payout: Rs. ${Number(offer.total_amount || 0).toFixed(2)}`, 22, 160);

  doc.setFontSize(9);
  doc.setTextColor(101, 114, 104);
  doc.text(
    'Sri Siva Sai Seeds, Kurnool, Andhra Pradesh 518004 - Procurement & Payout Record',
    16,
    275
  );

  doc.save(`${refCode}-settlement.pdf`);
}
