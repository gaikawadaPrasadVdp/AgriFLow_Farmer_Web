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
  Skeleton,
  TableSkeleton,
  Alert,
  PaginationBar,
  SortableTh,
} from '@/components/ui';
import { formatCurrency, formatDateTime, parseApiError, safeArray } from '@/lib/utils';
import { useDelayedLoading } from '@/lib/useDelayedLoading';
import { downloadTransactionReceiptPdf } from '@/lib/invoicePdf';
import { ReceiptText, ArrowDownLeft, ArrowUpRight, RefreshCw, Search, FileDown, Download } from 'lucide-react';

export default function FarmerTransactionsPage() {
  const { profile } = useAuth();
  const { t, tStatus, locale } = useLocale();
  const [transactions, setTransactions] = useState<TransactionOut[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const showSkeleton = useDelayedLoading(loading && transactions.length === 0, 300);
  const [error, setError] = useState<string | null>(null);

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
  }, [page, pageSize, fromDate, toDate, directionFilter, search, sortBy, sortOrder]);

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

  const handleExportCsv = () => {
    if (visibleTransactions.length === 0) return;
    const escapeCsv = (val: unknown) => {
      const s = String(val ?? '').replace(/\r?\n/g, ' ');
      return `"${s.replace(/"/g, '""')}"`;
    };
    const headers = ['Reference', 'Type', 'Description', 'Direction', 'Amount', 'Status', 'Date'];
    const rows = visibleTransactions.map((txn) => [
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

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="md"
            onClick={handleExportCsv}
            disabled={visibleTransactions.length === 0}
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
              label={t('transactionTypeCol')}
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
            label={t('dateCol')}
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
          />
          <Input
            label={t('dateCol')}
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
          <ReceiptText className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="font-bold text-slate-800">{t('noTransactionsTitle')}</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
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
                    <tr key={txn.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-4">
                        <span className="font-bold text-xs text-slate-900 block">
                          {txn.invoice_number || txn.transaction_id || `#${txn.id.slice(0, 8)}`}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {t(`type_${txn.reference_type}`) !== `type_${txn.reference_type}`
                            ? t(`type_${txn.reference_type}`)
                            : txn.reference_type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-medium text-slate-800">
                        {txn.description || txn.reference_type}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500">
                        {formatDateTime(txn.created_at, locale)}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`font-black text-base flex items-center gap-1 ${
                            isCredit ? 'text-emerald-700' : 'text-slate-900'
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
                      <td className="px-6 py-4 text-right">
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
    </div>
  );
}
