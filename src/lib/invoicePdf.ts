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
  if (order.farmerName) {
    doc.text(
      `Farmer: ${order.farmerName}${order.farmerPhone ? ` (+91 ${order.farmerPhone})` : ''}`,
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
