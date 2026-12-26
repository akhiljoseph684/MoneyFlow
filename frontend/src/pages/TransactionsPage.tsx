import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
  ReceiptText,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/Feedback';
import { getCategoriesApi } from '../services/categoryService';
import { deleteTransactionApi, getTransactionsApi } from '../services/transactionService';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { bumpTransactionsVersion, setCategories, setSummary } from '../store/moneySlice';
import { addToast } from '../store/uiSlice';
import { PaginationMeta } from '../types/api';
import { TransactionType } from '../types/category';
import { DateFilterPreset, Transaction } from '../types/transaction';
import { formatSignedINR } from '../utils/currency';
import { formatDisplayDate, formatDisplayDateTime } from '../utils/date';
import { getErrorMessage } from '../utils/error';

const DATE_FILTER_OPTIONS: Array<{ value: DateFilterPreset; label: string }> = [
  { value: 'all', label: 'All Time' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7days', label: 'Last 7 Days' },
  { value: 'last30days', label: 'Last 30 Days' },
  { value: 'thisMonth', label: 'This Month' },
  { value: 'custom', label: 'Custom Range' },
];

export const TransactionsPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const { categories, categoriesLoaded, transactionsVersion } = useAppSelector(
    (state) => state.money
  );

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [loading, setLoading] = useState(true);

  const [page, setPage] = useState(1);
  const [dateFilter, setDateFilter] = useState<DateFilterPreset>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [typeFilter, setTypeFilter] = useState<'' | TransactionType>('');
  const [categoryId, setCategoryId] = useState('');

  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!categoriesLoaded) {
      getCategoriesApi()
        .then((data) => dispatch(setCategories(data)))
        .catch(() => {});
    }
  }, [categoriesLoaded, dispatch]);

  const fetchTransactions = useCallback(async () => {
    if (dateFilter === 'custom' && !startDate && !endDate) {
      return;
    }

    setLoading(true);
    try {
      const res = await getTransactionsApi({
        page,
        limit: 10,
        dateFilter,
        startDate: dateFilter === 'custom' && startDate ? startDate : undefined,
        endDate: dateFilter === 'custom' && endDate ? endDate : undefined,
        type: typeFilter || undefined,
        categoryId: categoryId || undefined,
      });
      setTransactions(res.transactions);
      setMeta(res.meta);
    } catch (err) {
      dispatch(
        addToast({
          variant: 'error',
          message: getErrorMessage(err, 'Failed to load transactions.'),
        })
      );
    } finally {
      setLoading(false);
    }
  }, [page, dateFilter, startDate, endDate, typeFilter, categoryId, dispatch]);

  useEffect(() => {
    void fetchTransactions();
  }, [fetchTransactions, transactionsVersion]);

  const hasActiveFilters = dateFilter !== 'all' || typeFilter !== '' || categoryId !== '';

  const resetFilters = () => {
    setDateFilter('all');
    setStartDate('');
    setEndDate('');
    setTypeFilter('');
    setCategoryId('');
    setPage(1);
  };

  const handleConfirmDelete = async () => {
    if (!deletingTx) return;
    setIsDeleting(true);
    try {
      const res = await deleteTransactionApi(deletingTx.id);
      dispatch(setSummary(res.summary));
      dispatch(bumpTransactionsVersion());
      dispatch(addToast({ variant: 'success', message: 'Transaction deleted.' }));
      setDeletingTx(null);
    } catch (err) {
      dispatch(
        addToast({
          variant: 'error',
          message: getErrorMessage(err, 'Could not delete transaction.'),
        })
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500 font-medium">History</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Transactions
          </h1>
        </div>
        {hasActiveFilters && (
          <Button
            size="sm"
            variant="secondary"
            leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={resetFilters}
          >
            Reset
          </Button>
        )}
      </div>

      {/* Filters Card */}
      <section className="rounded-2xl bg-white border border-slate-200/80 shadow-soft p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <Filter className="w-3.5 h-3.5" />
          <span>Filters</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Date Preset */}
          <div>
            <label htmlFor="filter-date" className="block text-xs font-medium text-slate-600 mb-1">
              Date Range
            </label>
            <select
              id="filter-date"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value as DateFilterPreset);
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-100 focus:border-slate-400"
            >
              {DATE_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {/* Type Filter */}
          <div>
            <label htmlFor="filter-type" className="block text-xs font-medium text-slate-600 mb-1">
              Type
            </label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as '' | TransactionType);
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-100 focus:border-slate-400"
            >
              <option value="">All Types</option>
              <option value="CREDIT">Credit (Add Money)</option>
              <option value="DEBIT">Debit (Deduct Money)</option>
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <label
              htmlFor="filter-category"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Category
            </label>
            <select
              id="filter-category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-100 focus:border-slate-400"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.type === 'CREDIT' ? 'Credit' : 'Debit'})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Custom Range Inputs */}
        {dateFilter === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-slate-100">
            <div>
              <label htmlFor="custom-start" className="block text-xs font-medium text-slate-600 mb-1">
                Start Date
              </label>
              <input
                id="custom-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-100 focus:border-slate-400"
              />
            </div>
            <div>
              <label htmlFor="custom-end" className="block text-xs font-medium text-slate-600 mb-1">
                End Date
              </label>
              <input
                id="custom-end"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-100 focus:border-slate-400"
              />
            </div>
            {!startDate && !endDate && (
              <p className="sm:col-span-2 text-xs text-slate-500">
                Select a start date, end date, or both to filter transactions.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Transactions List / Table */}
      <section className="rounded-3xl bg-white border border-slate-200/80 shadow-soft overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={<ReceiptText className="w-6 h-6" />}
            title="No matching transactions"
            description={
              hasActiveFilters
                ? 'Try changing or clearing your filters to see more transactions.'
                : 'Transactions you add or deduct from the Dashboard will appear here.'
            }
            action={
              hasActiveFilters ? (
                <Button variant="secondary" size="sm" onClick={resetFilters}>
                  Clear Filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-6">Category</th>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4">Description</th>
                    <th className="py-3.5 px-4">Transaction Date</th>
                    <th className="py-3.5 px-4">Created</th>
                    <th className="py-3.5 px-4 text-right">Amount</th>
                    <th className="py-3.5 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {transactions.map((tx) => {
                    const isCredit = tx.type === 'CREDIT';
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3.5 px-6 font-semibold text-slate-900 whitespace-nowrap">
                          {tx.categoryName}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={[
                              'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold',
                              isCredit
                                ? 'bg-credit-light text-credit border border-credit-border'
                                : 'bg-debit-light text-debit border border-debit-border',
                            ].join(' ')}
                          >
                            {isCredit ? (
                              <ArrowDownLeft className="w-3 h-3" />
                            ) : (
                              <ArrowUpRight className="w-3 h-3" />
                            )}
                            {isCredit ? 'Credit' : 'Debit'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 max-w-[200px] truncate">
                          {tx.description || <span className="text-slate-300">—</span>}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                          {formatDisplayDate(tx.transactionDate)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-400 text-xs whitespace-nowrap">
                          {formatDisplayDateTime(tx.createdAt)}
                        </td>
                        <td
                          className={[
                            'py-3.5 px-4 text-right font-bold tabular-nums whitespace-nowrap',
                            isCredit ? 'text-credit' : 'text-debit',
                          ].join(' ')}
                        >
                          {formatSignedINR(tx.amount, tx.type)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setDeletingTx(tx)}
                            className="p-2 rounded-lg text-slate-400 hover:text-debit hover:bg-debit-light transition-colors"
                            aria-label={`Delete ${tx.categoryName} transaction`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <ul className="md:hidden divide-y divide-slate-100">
              {transactions.map((tx) => {
                const isCredit = tx.type === 'CREDIT';
                return (
                  <li key={tx.id} className="p-4 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={[
                            'w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5',
                            isCredit
                              ? 'bg-credit-light text-credit'
                              : 'bg-debit-light text-debit',
                          ].join(' ')}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="w-5 h-5" />
                          ) : (
                            <ArrowUpRight className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 truncate">
                            {tx.categoryName}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span
                              className={[
                                'text-[11px] font-semibold px-1.5 py-0.5 rounded-md',
                                isCredit
                                  ? 'bg-credit-light text-credit'
                                  : 'bg-debit-light text-debit',
                              ].join(' ')}
                            >
                              {isCredit ? 'Credit' : 'Debit'}
                            </span>
                            <span className="text-xs text-slate-500">
                              {formatDisplayDate(tx.transactionDate)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={[
                            'text-base font-bold tabular-nums',
                            isCredit ? 'text-credit' : 'text-debit',
                          ].join(' ')}
                        >
                          {formatSignedINR(tx.amount, tx.type)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pl-[52px]">
                      <div className="min-w-0">
                        {tx.description && (
                          <p className="text-xs text-slate-600 truncate">{tx.description}</p>
                        )}
                        <p className="text-[11px] text-slate-400">
                          Added {formatDisplayDateTime(tx.createdAt)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeletingTx(tx)}
                        className="p-2 rounded-lg text-slate-400 hover:text-debit hover:bg-debit-light transition-colors shrink-0"
                        aria-label={`Delete ${tx.categoryName} transaction`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>

            {/* Pagination Footer */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-t border-slate-100 bg-slate-50/50">
              <p className="text-xs font-medium text-slate-500">
                Page <span className="font-bold text-slate-800">{meta.page}</span> of{' '}
                <span className="font-bold text-slate-800">{meta.totalPages}</span>
                <span className="mx-1.5 text-slate-300">•</span>
                {meta.totalItems} {meta.totalItems === 1 ? 'transaction' : 'transactions'}
              </p>

              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!meta.hasPrevPage}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  leftIcon={<ChevronLeft className="w-4 h-4" />}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!meta.hasNextPage}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <span className="inline-flex items-center gap-1">
                    Next
                    <ChevronRight className="w-4 h-4" />
                  </span>
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      <ConfirmDialog
        isOpen={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Transaction"
        description={
          deletingTx
            ? `Are you sure you want to delete the ${deletingTx.type === 'CREDIT' ? 'Credit' : 'Debit'} transaction of ${formatSignedINR(deletingTx.amount, deletingTx.type)} (${deletingTx.categoryName})? Your balance will be recalculated immediately.`
            : ''
        }
        isLoading={isDeleting}
      />
    </div>
  );
};
