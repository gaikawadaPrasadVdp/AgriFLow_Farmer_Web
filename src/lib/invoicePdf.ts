import { jsPDF } from 'jspdf';
import { SeedPublic } from '@/types';
import {
  getIntlLocale,
  translateCrop,
  translateGrade,
  translateKey,
  translateStatus,
  type LocaleCode,
} from '@/locales';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openUnicodeReceiptPdf(
  locale: LocaleCode,
  title: string,
  subtitle: string,
  metaRows: Array<[string, string]>,
  detailRows: Array<[string, string]>,
  totalLabel: string,
  totalValue: string,
  filename: string
) {
  if (typeof window === 'undefined') return;
  const brand = translateKey(locale, 'brandName');
  const html = `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(filename)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;700&family=Noto+Sans+Telugu:wght@400;700&family=Inter:wght@400;600;700&display=swap" />
<style>
  body { font-family: 'Noto Sans Telugu', 'Noto Sans Devanagari', 'Inter', sans-serif; color: #1c2a21; margin: 0; padding: 32px; background: #fff; }
  .header { background: #15302a; color: #fff; padding: 20px 24px; border-bottom: 4px solid #e39a3b; border-radius: 10px 10px 0 0; }
  .header h1 { margin: 0; font-size: 22px; }
  .header p { margin: 4px 0 0; font-size: 13px; opacity: .9; }
  .card { border: 1px solid #e1e8d8; border-top: none; padding: 24px; border-radius: 0 0 10px 10px; }
  .section { background: #f3f6ec; border: 1px solid #e1e8d8; border-radius: 8px; padding: 16px; margin-top: 16px; }
  .row { display: flex; justify-content: space-between; gap: 16px; padding: 6px 0; border-bottom: 1px dashed #dce5d1; font-size: 13px; }
  .row:last-child { border-bottom: none; }
  .label { color: #657268; font-weight: 600; }
  .value { font-weight: 700; text-align: right; }
  .total { background: #e9f0dd; border-radius: 8px; padding: 14px 18px; margin-top: 16px; display: flex; justify-content: space-between; font-size: 16px; font-weight: 700; color: #15302a; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(brand)}</h1>
    <p>${escapeHtml(subtitle)}</p>
  </div>
  <div class="card">
    <h2 style="margin:0 0 12px;font-size:17px;color:#15302a;">${escapeHtml(title)}</h2>
    ${metaRows.map(([k, v]) => `<div class="row"><span class="label">${escapeHtml(k)}</span><span class="value">${escapeHtml(v)}</span></div>`).join('')}
    <div class="section">
      ${detailRows.map(([k, v]) => `<div class="row"><span class="label">${escapeHtml(k)}</span><span class="value">${escapeHtml(v)}</span></div>`).join('')}
    </div>
    <div class="total"><span>${escapeHtml(totalLabel)}</span><span>${escapeHtml(totalValue)}</span></div>
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 300); };</script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=840,height=900');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  } else {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filename}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }
}

export interface SeedInvoiceInput {
  locale?: LocaleCode;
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
  locale?: LocaleCode;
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
  locale?: LocaleCode;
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
  const locale: LocaleCode = order.locale || 'en';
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
    ? new Date(order.created_at).toLocaleString(getIntlLocale(locale))
    : new Date().toLocaleString(getIntlLocale(locale));

  if (locale !== 'en') {
    const farmerLine = [order.farmerName, order.farmerCode ? `[${order.farmerCode}]` : '', order.farmerPhone ? `(+91 ${order.farmerPhone})` : '']
      .filter(Boolean)
      .join(' ');
    openUnicodeReceiptPdf(
      locale,
      translateKey(locale, 'orderConfirmed'),
      translateKey(locale, 'brandSub'),
      [
        [translateKey(locale, 'invoiceCol'), invoiceNum],
        [translateKey(locale, 'dateCol'), dateStr],
        [translateKey(locale, 'paymentCol'), translateStatus(locale, order.payment_status || statusLabel)],
        ...(farmerLine ? [[translateKey(locale, 'fullNameLabel'), farmerLine] as [string, string]] : []),
      ],
      [
        [translateKey(locale, 'seedVarietyCol'), `${seedName} (${variety})`],
        [translateKey(locale, 'seedQualityGrade'), translateGrade(locale, grade)],
        [translateKey(locale, 'quantityCol'), `${qty} ${translateKey(locale, 'kg')} @ ₹${pricePerKg.toFixed(2)}${translateKey(locale, 'perKg')}`],
        [translateKey(locale, 'pickupWarehouse'), warehouseName],
        ...(order.pickup_date ? [[translateKey(locale, 'preferredPickupDate'), order.pickup_date] as [string, string]] : []),
      ],
      translateKey(locale, 'totalPayable'),
      `₹${total.toFixed(2)}`,
      invoiceNum
    );
    return;
  }

  const doc = new jsPDF();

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
  const locale: LocaleCode = txn.locale || 'en';
  const receiptRef =
    txn.invoice_number || txn.transaction_id || `TXN-${txn.id.slice(0, 8).toUpperCase()}`;
  const isCredit = txn.direction === 'credit';
  const dateStr = txn.created_at
    ? new Date(txn.created_at).toLocaleString(getIntlLocale(locale))
    : new Date().toLocaleString(getIntlLocale(locale));

  if (locale !== 'en') {
    const farmerLine = [txn.farmerName, txn.farmerCode ? `[${txn.farmerCode}]` : '', txn.farmerPhone ? `(+91 ${txn.farmerPhone})` : '']
      .filter(Boolean)
      .join(' ');
    openUnicodeReceiptPdf(
      locale,
      translateKey(locale, 'financialLedger'),
      translateKey(locale, 'brandSub'),
      [
        [translateKey(locale, 'referenceCol'), receiptRef],
        [translateKey(locale, 'dateCol'), dateStr],
        [translateKey(locale, 'transactionTypeCol'), isCredit ? translateKey(locale, 'totalCredits') : translateKey(locale, 'totalDebits')],
        [translateKey(locale, 'statusCol'), translateStatus(locale, txn.status)],
        ...(farmerLine ? [[translateKey(locale, 'fullNameLabel'), farmerLine] as [string, string]] : []),
      ],
      [
        [translateKey(locale, 'descriptionCol'), txn.description || txn.reference_type],
        ...(txn.transaction_id ? [[translateKey(locale, 'referenceCol'), txn.transaction_id] as [string, string]] : []),
      ],
      translateKey(locale, 'amountCol'),
      `₹${Number(txn.amount || 0).toFixed(2)}`,
      `${receiptRef}-receipt`
    );
    return;
  }

  const doc = new jsPDF();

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
  const locale: LocaleCode = offer.locale || 'en';
  const refCode = `GS-${offer.id.slice(0, 8).toUpperCase()}`;
  const rate = Number(offer.price_per_kg || offer.offered_price_per_kg || 0);
  const dateStr = offer.created_at
    ? new Date(offer.created_at).toLocaleString(getIntlLocale(locale))
    : new Date().toLocaleString(getIntlLocale(locale));

  if (locale !== 'en') {
    const farmerLine = [offer.farmerName, offer.farmerCode ? `[${offer.farmerCode}]` : '', offer.farmerPhone ? `(+91 ${offer.farmerPhone})` : '']
      .filter(Boolean)
      .join(' ');
    openUnicodeReceiptPdf(
      locale,
      translateKey(locale, 'grainSalesTitle'),
      translateKey(locale, 'brandSub'),
      [
        [translateKey(locale, 'referenceCol'), refCode],
        [translateKey(locale, 'dateCol'), dateStr],
        [translateKey(locale, 'statusCol'), translateStatus(locale, offer.status)],
        ...(farmerLine ? [[translateKey(locale, 'fullNameLabel'), farmerLine] as [string, string]] : []),
      ],
      [
        [translateKey(locale, 'cropTypeLabel'), `${translateCrop(locale, offer.crop_type)} (${translateGrade(locale, offer.grade)})`],
        [translateKey(locale, 'quantityCol'), `${Number(offer.quantity_kg || 0)} ${translateKey(locale, 'kg')}`],
        [translateKey(locale, 'approvedPriceCol'), `₹${rate.toFixed(2)}${translateKey(locale, 'perKg')}`],
      ],
      translateKey(locale, 'offeredTotalCol'),
      `₹${Number(offer.total_amount || 0).toFixed(2)}`,
      `${refCode}-settlement`
    );
    return;
  }

  const doc = new jsPDF();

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

export interface TransactionStatementInput {
  locale?: LocaleCode;
  farmerName?: string;
  farmerCode?: string | null;
  farmerPhone?: string;
  farmerVillage?: string | null;
  farmerDistrict?: string | null;
  totalEarned: number;
  totalSpent: number;
  transactions: Array<{
    id: string;
    reference_type: string;
    amount: number;
    direction: string;
    status: string;
    description?: string | null;
    invoice_number?: string | null;
    transaction_id?: string | null;
    created_at: string;
  }>;
}

/**
 * Generates a full multi-page Financial Transaction Statement PDF
 * matching SriSivaSaiSeeds-FarmerApp's NativePdfGenerator statement.
 */
export function downloadTransactionStatementPdf(input: TransactionStatementInput) {
  const {
    locale = 'en',
    farmerName = 'Registered Farmer',
    farmerCode,
    farmerPhone,
    farmerVillage,
    farmerDistrict,
    totalEarned,
    totalSpent,
    transactions,
  } = input;

  if (locale !== 'en' && typeof window !== 'undefined') {
    const brand = translateKey(locale, 'brandName');
    const title = translateKey(locale, 'financialLedger');
    const subtitle = translateKey(locale, 'brandSub');
    const timestamp = new Date().toLocaleString(getIntlLocale(locale));
    const farmerLine = [farmerName, farmerCode ? `[${farmerCode}]` : '', farmerPhone ? `(+91 ${farmerPhone})` : '']
      .filter(Boolean)
      .join(' ');
    const loc = [farmerVillage, farmerDistrict].filter(Boolean).join(', ');
    const rowsHtml = transactions
      .map((txn) => {
        const d = txn.created_at ? txn.created_at.slice(0, 10) : '—';
        const desc = escapeHtml((txn.description || txn.reference_type || 'entry').slice(0, 60));
        const st = escapeHtml(translateStatus(locale, txn.status || 'completed'));
        const sign = txn.direction === 'credit' ? '+' : '-';
        const color = txn.direction === 'credit' ? '#1f5c42' : '#1c2a21';
        return `<tr><td>${escapeHtml(d)}</td><td>${desc}</td><td>${st}</td><td style="text-align:right;font-weight:700;color:${color};">${sign}₹${Number(txn.amount || 0).toFixed(2)}</td></tr>`;
      })
      .join('');

    const html = `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8" />
<title>AgriFlow_Statement_${new Date().toISOString().slice(0, 10)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;700&family=Noto+Sans+Telugu:wght@400;700&family=Inter:wght@400;600;700&display=swap" />
<style>
  body { font-family: 'Noto Sans Telugu', 'Noto Sans Devanagari', 'Inter', sans-serif; color: #1c2a21; margin: 0; padding: 32px; background: #fff; }
  .header { background: #15302a; color: #fff; padding: 20px 24px; border-bottom: 4px solid #e39a3b; border-radius: 10px 10px 0 0; }
  .header h1 { margin: 0; font-size: 22px; }
  .header p { margin: 4px 0 0; font-size: 13px; opacity: .9; }
  .card { border: 1px solid #e1e8d8; border-top: none; padding: 24px; border-radius: 0 0 10px 10px; }
  .summary { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; background: #f3f6ec; border: 1px solid #e1e8d8; border-radius: 8px; padding: 14px; margin: 16px 0; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 12.5px; }
  th { background: #e9f0dd; color: #15302a; text-align: left; padding: 8px 10px; }
  td { padding: 8px 10px; border-bottom: 1px solid #ebf0e4; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <div class="header">
    <h1>${escapeHtml(brand)}</h1>
    <p>${escapeHtml(subtitle)}</p>
  </div>
  <div class="card">
    <h2 style="margin:0 0 8px;font-size:17px;color:#15302a;">${escapeHtml(title)}</h2>
    <div style="font-size:12.5px;color:#657268;line-height:1.6;">
      <div><strong>${escapeHtml(translateKey(locale, 'fullNameLabel'))}:</strong> ${escapeHtml(farmerLine)}</div>
      ${loc ? `<div>${escapeHtml(loc)}</div>` : ''}
      <div>${escapeHtml(timestamp)}</div>
    </div>
    <div class="summary">
      <div><strong>${escapeHtml(translateKey(locale, 'totalCredits'))}:</strong><br/>₹${totalEarned.toFixed(2)}</div>
      <div><strong>${escapeHtml(translateKey(locale, 'totalDebits'))}:</strong><br/>₹${totalSpent.toFixed(2)}</div>
      <div><strong>${escapeHtml(translateKey(locale, 'entriesLabel'))}:</strong><br/>${transactions.length}</div>
    </div>
    <table>
      <thead>
        <tr>
          <th>${escapeHtml(translateKey(locale, 'dateCol'))}</th>
          <th>${escapeHtml(translateKey(locale, 'descriptionCol'))}</th>
          <th>${escapeHtml(translateKey(locale, 'statusCol'))}</th>
          <th style="text-align:right;">${escapeHtml(translateKey(locale, 'amountCol'))}</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>
  <script>window.onload = function(){ setTimeout(function(){ window.print(); }, 300); };</script>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=900,height=900');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
    } else {
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AgriFlow_Statement_${new Date().toISOString().slice(0, 10)}.html`;
      a.click();
      URL.revokeObjectURL(url);
    }
    return;
  }

  const doc = new jsPDF();
  const timestamp = new Date().toLocaleString('en-IN');

  const drawHeader = () => {
    doc.setFillColor(21, 48, 42);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text('Sri Siva Sai Seeds', 16, 15);
    doc.setFontSize(10);
    doc.text('AgriFlow Farmer Financial Statement', 16, 23);
    doc.setFillColor(227, 154, 59);
    doc.rect(0, 32, 210, 2, 'F');
  };

  drawHeader();

  doc.setTextColor(28, 42, 33);
  doc.setFontSize(10);
  const farmerLine = [farmerName, farmerCode ? `[${farmerCode}]` : '', farmerPhone ? `(+91 ${farmerPhone})` : '']
    .filter(Boolean)
    .join(' ');
  doc.text(`Farmer: ${farmerLine}`, 16, 44);
  const loc = [farmerVillage, farmerDistrict].filter(Boolean).join(', ');
  if (loc) {
    doc.text(`Location: ${loc}`, 16, 51);
  }
  doc.text(`Generated: ${timestamp}`, 16, loc ? 58 : 51);

  // Summary block
  const summaryY = loc ? 65 : 58;
  doc.setDrawColor(225, 232, 216);
  doc.setFillColor(243, 246, 236);
  doc.roundedRect(16, summaryY, 178, 22, 3, 3, 'FD');
  doc.setFontSize(10);
  doc.setTextColor(21, 48, 42);
  doc.text(`Total Earned: Rs. ${totalEarned.toFixed(2)}`, 22, summaryY + 9);
  doc.text(`Total Spent: Rs. ${totalSpent.toFixed(2)}`, 86, summaryY + 9);
  doc.text(`Entries: ${transactions.length}`, 152, summaryY + 9);
  doc.setFontSize(9);
  doc.setTextColor(101, 114, 104);
  doc.text(
    `Net Position: Rs. ${(totalEarned - totalSpent).toFixed(2)}`,
    22,
    summaryY + 17
  );

  // Table header
  let y = summaryY + 32;
  const drawTableHead = (yPos: number) => {
    doc.setFillColor(233, 240, 221);
    doc.rect(16, yPos - 5, 178, 8, 'F');
    doc.setFontSize(9);
    doc.setTextColor(21, 48, 42);
    doc.text('Date', 18, yPos);
    doc.text('Type / Description', 48, yPos);
    doc.text('Status', 130, yPos);
    doc.text('Amount', 160, yPos);
  };

  drawTableHead(y);
  y += 8;

  transactions.forEach((txn) => {
    if (y > 268) {
      doc.addPage();
      drawHeader();
      y = 44;
      drawTableHead(y);
      y += 8;
    }

    const d = txn.created_at ? txn.created_at.slice(0, 10) : '—';
    const typeText = (txn.description || txn.reference_type || 'entry').slice(0, 42);
    const sign = txn.direction === 'credit' ? '+' : '-';
    const amtText = `${sign}Rs. ${Number(txn.amount || 0).toFixed(2)}`;

    doc.setFontSize(8.5);
    doc.setTextColor(28, 42, 33);
    doc.text(d, 18, y);
    doc.text(typeText, 48, y);
    doc.text((txn.status || 'completed').toUpperCase().slice(0, 12), 130, y);
    doc.setTextColor(txn.direction === 'credit' ? 31 : 28, txn.direction === 'credit' ? 92 : 42, txn.direction === 'credit' ? 66 : 33);
    doc.text(amtText, 160, y);

    doc.setDrawColor(235, 240, 228);
    doc.line(16, y + 2.5, 194, y + 2.5);
    y += 7;
  });

  doc.setFontSize(8.5);
  doc.setTextColor(101, 114, 104);
  doc.text(
    'This is an electronically generated farmer ledger statement from Sri Siva Sai Seeds (AgriFlow).',
    16,
    284
  );

  doc.save(`AgriFlow_Statement_${new Date().toISOString().slice(0, 10)}.pdf`);
}
