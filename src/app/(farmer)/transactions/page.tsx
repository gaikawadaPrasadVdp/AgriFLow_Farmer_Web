'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useAuth, useLocale } from '@/context';
import { transactionService } from '@/services';
import { TransactionOut } from '@/types';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  Modal,
  Skeleton,
  TableSkeleton,
  Alert,
  PaginationBar,
  SortableTh,
} from '@/components/ui';
import { formatCurrency, formatDateTime, parseApiError, safeArray } from '@/lib/utils';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import { downloadTransactionReceiptPdf, downloadTransactionStatementPdf } from '@/lib/invoicePdf';
import { ReceiptText, ArrowDownLeft, ArrowUpRight, RefreshCw, Search, FileDown, Download } from 'lucide-react';

export default function FarmerTransactionsPage() {
  const { profile } = useAuth();
  const { t, tStatus, locale } = useLocale();
  const [transactions, setTransactions] = useState<TransactionOut[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [exporting, setExporting] = useState<boolean>(false);
  const showSkeleton = useDelayedLoading(loading && transactions.length === 0, 300);
  const [error, setError] = useState<string | null>(null);
  const [selectedTxn, setSelectedTxn] = useState<TransactionOut | null>(null);

  // Filters, sorting, pagination
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'credit' | 'debit'>('all');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await transactionService.getTransactions({
        page,
        pageSize,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        direction: directionFilter !== 'all' ? directionFilter : undefined,
        search,
        sortBy,
        sortOrder,
      });
      setTransactions(safeArray(res.data));
      setTotal(res.pagination?.total || 0);
      setTotalPages(res.pagination?.total_pages || 1);
    } catch (err: unknown) {
      setError(parseApiError(err) || t('unexpectedError'));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, fromDate, toDate, directionFilter, search, sortBy, sortOrder, t]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  const handleSort = (col: string) => {
    if (sortBy === col) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const visibleTransactions =
    directionFilter === 'all'
      ? transactions
      : transactions.filter((t) => t.direction === directionFilter);

  const pageInflow = visibleTransactions
    .filter((t) => t.direction === 'credit')
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  const pageOutflow = visibleTransactions
    .filter((t) => t.direction === 'debit')
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);

  const fetchAllMatchingTransactions = async (): Promise<TransactionOut[]> => {
    if (totalPages <= 1) return visibleTransactions;
    const all: TransactionOut[] = [];
    const maxPages = Math.min(totalPages, 20);
    for (let p = 1; p <= maxPages; p++) {
      const res = await transactionService.getTransactions({
        page: p,
        pageSize: 50,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        direction: directionFilter !== 'all' ? directionFilter : undefined,
        search,
        sortBy,
        sortOrder,
      });
      const chunk = safeArray<TransactionOut>(res.data);
      all.push(...chunk);
      if (chunk.length < 50) break;
    }
    return directionFilter === 'all'
      ? all
      : all.filter((item) => item.direction === directionFilter);
  };

  const handleExportCsv = async () => {
    if (visibleTransactions.length === 0 || exporting) return;
    setExporting(true);
    try {
      const allRows = await fetchAllMatchingTransactions();
      const escapeCsv = (val: unknown) => {
        const s = String(val ?? '').replace(/\r?\n/g, ' ');
        return `"${s.replace(/"/g, '""')}"`;
      };
      const headers = ['Reference', 'Type', 'Description', 'Direction', 'Amount', 'Status', 'Date'];
      const rows = allRows.map((txn) => [
        txn.invoice_number || txn.transaction_id || txn.id,
        txn.reference_type,
        txn.description || txn.reference_type,
        txn.direction,
        txn.amount,
        txn.status,
        txn.created_at,
      ]);
      const csv = [headers.map(escapeCsv).join(','), ...rows.map((r) => r.map(escapeCsv).join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `AgriFlow_Transactions_${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setExporting(false);
    }
  };

  const handleExportStatementPdf = async () => {
    if (visibleTransactions.length === 0 || exporting) return;
    setExporting(true);
    try {
      const allRows = await fetchAllMatchingTransactions();
      const earned = allRows
        .filter((x) => x.direction === 'credit')
        .reduce((acc, c) => acc + (Number(c.amount) || 0), 0);
      const spent = allRows
        .filter((x) => x.direction === 'debit')
        .reduce((acc, c) => acc + (Number(c.amount) || 0), 0);
      downloadTransactionStatementPdf({
        locale,
        farmerName: profile?.name,
        farmerCode: profile?.farmer_code,
        farmerPhone: profile?.phone,
        farmerVillage: profile?.village,
        farmerDistrict: profile?.district,
        totalEarned: earned,
        totalSpent: spent,
        transactions: allRows,
      });
    } catch (err: unknown) {
      setError(parseApiError(err));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-forest tracking-tight flex items-center gap-2.5">
            <ReceiptText className="w-7 h-7 text-canopy" />
            {t('financialLedger')}
          </h1>
          <p className="text-xs sm:text-sm text-botanical-muted">
            {t('transactionsSubtitle')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="md"
            onClick={handleExportStatementPdf}
            disabled={visibleTransactions.length === 0 || exporting}
            leftIcon={<FileDown className="w-4 h-4" />}
          >
            {t('downloadStatementPdf')}
          </Button>
          <Button
            variant="outline"
            size="md"
            onClick={handleExportCsv}
            disabled={visibleTransactions.length === 0 || exporting}
            leftIcon={<Download className="w-4 h-4" />}
          >
            CSV
          </Button>
          <Button
            variant="outline"
            size="md"
            onClick={fetchTransactions}
            isLoading={loading}
            leftIcon={<RefreshCw className="w-4 h-4" />}
          >
            {t('refresh')}
          </Button>
        </div>
      </div>

      {error && <Alert variant="error" onDismiss={() => setError(null)}>{error}</Alert>}

      {/* Summary Cards (Scoped explicitly to current page/filter) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <Card className="p-6">
          <span className="text-xs font-bold uppercase tracking-wider text-botanical-muted block">
            {t('totalCredits')}
          </span>
          <div className="font-mono text-3xl font-bold tabular-nums text-canopy-deep mt-2 flex items-center gap-2">
            <ArrowDownLeft className="w-6 h-6 text-canopy" aria-hidden="true" />
            {showSkeleton ? <Skeleton className="h-8 w-28" /> : formatCurrency(pageInflow, locale)}
          </div>
          <p className="text-xs text-botanical-faint mt-1">{t('type_grain_sale')}</p>
        </Card>

        <Card className="p-6">
          <span className="text-xs font-bold uppercase tracking-wider text-botanical-muted block">
            {t('totalDebits')}
          </span>
          <div className="font-mono text-3xl font-bold tabular-nums text-forest mt-2 flex items-center gap-2">
            <ArrowUpRight className="w-6 h-6 text-botanical-muted" aria-hidden="true" />
            {showSkeleton ? <Skeleton className="h-8 w-28" /> : formatCurrency(pageOutflow, locale)}
          </div>
          <p className="text-xs text-botanical-faint mt-1">{t('type_seed_purchase')}</p>
        </Card>

        <Card className="p-6">
          <span className="text-xs font-bold uppercase tracking-wider text-botanical-muted block">
            {t('netBalance')}
          </span>
          <div className="font-mono text-3xl font-bold tabular-nums text-forest mt-2">
            {showSkeleton ? <Skeleton className="h-8 w-28" /> : formatCurrency(pageInflow - pageOutflow, locale)}
          </div>
          <p className="text-xs text-botanical-faint mt-1">{total}</p>
        </Card>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-botanical-line shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-end justify-between">
        <div className="w-full md:w-72">
          <Input
            placeholder={t('search')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            leftIcon={<Search className="w-4 h-4" />}
          />
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="w-36">
            <Select
              label={locale === 'en' ? 'Entry Type' : t('transactionTypeCol')}
              value={directionFilter}
              onChange={(e) => {
                setDirectionFilter(e.target.value as 'all' | 'credit' | 'debit');
                setPage(1);
              }}
            >
              <option value="all">{t('all')}</option>
              <option value="credit">{t('totalCredits')} (+)</option>
              <option value="debit">{t('totalDebits')} (-)</option>
            </Select>
          </div>
          <Input
            label={t('fromDateLabel')}
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
          />
          <Input
            label={t('toDateLabel')}
            type="date"
            min={fromDate || undefined}
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
          />
          {(search || fromDate || toDate || directionFilter !== 'all') && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch('');
                setFromDate('');
                setToDate('');
                setDirectionFilter('all');
                setPage(1);
              }}
            >
              {t('clearFilters')}
            </Button>
          )}
        </div>
      </div>

      {/* Transactions Table */}
      {showSkeleton ? (
        <TableSkeleton rows={5} />
      ) : visibleTransactions.length === 0 ? (
        <Card className="p-12 text-center space-y-3">
          <ReceiptText className="w-12 h-12 text-botanical-faint mx-auto" />
          <h3 className="font-bold text-forest">{t('noTransactionsTitle')}</h3>
          <p className="text-xs text-botanical-muted max-w-sm mx-auto">
            {t('noTransactionsDesc')}
          </p>
        </Card>
      ) : (
        <div className="overflow-hidden bg-white rounded-2xl border border-botanical-line shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-botanical-ink">
              <thead className="sticky top-0 z-10 bg-canvas border-b border-botanical-line text-xs font-bold uppercase tracking-wider text-botanical-muted">
                <tr>
                  <th className="px-6 py-4">{t('referenceCol')}</th>
                  <th className="px-6 py-4">{t('descriptionCol')}</th>
                  <SortableTh
                    label={t('dateCol')}
                    column="created_at"
                    currentSort={sortBy}
                    currentOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableTh
                    label={t('amountCol')}
                    column="amount"
                    currentSort={sortBy}
                    currentOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableTh
                    label={t('statusCol')}
                    column="status"
                    currentSort={sortBy}
                    currentOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <th className="px-6 py-4 text-right">{t('downloadReceipt')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-botanical-line">
                {visibleTransactions.map((txn) => {
                  const isCredit = txn.direction === 'credit';
                  return (
                    <tr
                      key={txn.id}
                      onClick={() => setSelectedTxn(txn)}
                      className="hover:bg-canvas/70 transition-colors cursor-pointer"
                    >
                      <td className="px-6 py-4">
                        <span className="font-mono font-bold text-xs text-forest block">
                          {txn.invoice_number || txn.transaction_id || `#${txn.id.slice(0, 8)}`}
                        </span>
                        <span className="text-[11px] text-botanical-faint">
                          {t(`type_${txn.reference_type}`) !== `type_${txn.reference_type}`
                            ? t(`type_${txn.reference_type}`)
                            : txn.reference_type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium text-forest">
                        {txn.description || txn.reference_type}
                      </td>
                      <td className="px-6 py-4 text-xs text-botanical-muted">
                        {formatDateTime(txn.created_at, locale)}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`font-mono font-bold text-base tabular-nums flex items-center gap-1 ${
                            isCredit ? 'text-canopy-deep' : 'text-forest'
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {formatCurrency(txn.amount, locale)}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant={
                            txn.status === 'completed'
                              ? 'success'
                              : txn.status === 'failed'
                              ? 'error'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {tStatus(txn.status)}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            downloadTransactionReceiptPdf({
                              ...txn,
                              locale,
                              farmerName: profile?.name,
                              farmerPhone: profile?.phone,
                              farmerCode: profile?.farmer_code,
                            })
                          }
                          leftIcon={<FileDown className="w-3.5 h-3.5" />}
                          aria-label={`Download PDF receipt for ${txn.invoice_number || txn.transaction_id || txn.id}`}
                        >
                          PDF
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={page}
            pageSize={pageSize}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setPage(1);
            }}
            isFetching={loading}
          />
        </div>
      )}

      {/* Transaction Details Modal (matches account_screen.dart) */}
      <Modal
        isOpen={Boolean(selectedTxn)}
        onClose={() => setSelectedTxn(null)}
        title={t('transactionDetailsTitle')}
        description={
          selectedTxn
            ? selectedTxn.invoice_number || selectedTxn.transaction_id || `#${selectedTxn.id.slice(0, 8)}`
            : undefined
        }
        maxWidth="md"
      >
        {selectedTxn && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-forest text-white flex items-center justify-between">
              <div>
                <span className="text-meadow/75 block uppercase text-[10px] font-bold">
                  {selectedTxn.direction === 'credit' ? t('totalCredits') : t('totalDebits')}
                </span>
                <span className="font-mono text-2xl font-bold">
                  {selectedTxn.direction === 'credit' ? '+' : '-'}
                  {formatCurrency(selectedTxn.amount, locale)}
                </span>
              </div>
              <Badge variant={selectedTxn.status === 'completed' ? 'success' : 'warning'}>
                {tStatus(selectedTxn.status)}
              </Badge>
            </div>

            <div className="space-y-2.5 p-4 rounded-2xl bg-canvas border border-botanical-line">
              <div className="flex justify-between gap-4">
                <span className="text-botanical-muted">{t('transactionTypeCol')}</span>
                <strong className="text-forest">
                  {t(`type_${selectedTxn.reference_type}`) !== `type_${selectedTxn.reference_type}`
                    ? t(`type_${selectedTxn.reference_type}`)
                    : selectedTxn.reference_type}
                </strong>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-botanical-muted">{t('dateCol')}</span>
                <strong className="font-mono text-forest">{formatDateTime(selectedTxn.created_at, locale)}</strong>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-botanical-muted">{t('descriptionCol')}</span>
                <strong className="text-forest text-right">{selectedTxn.description || '—'}</strong>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-botanical-line">
              <Button variant="outline" size="sm" onClick={() => setSelectedTxn(null)}>
                {t('close')}
              </Button>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<FileDown className="w-4 h-4" />}
                onClick={() =>
                  downloadTransactionReceiptPdf({
                    ...selectedTxn,
                    locale,
                    farmerName: profile?.name,
                    farmerPhone: profile?.phone,
                    farmerCode: profile?.farmer_code,
                  })
                }
              >
                {t('downloadReceipt')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
