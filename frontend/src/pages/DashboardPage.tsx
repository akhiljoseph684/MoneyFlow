import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Loader2,
  Minus,
  Plus,
  ReceiptText,
  Settings,
} from 'lucide-react';
import { TransactionModal } from '../components/transactions/TransactionModal';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/Feedback';
import { getCategoriesApi } from '../services/categoryService';
import {
  getTransactionsApi,
  getTransactionSummaryApi,
} from '../services/transactionService';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { setCategories, setSummary } from '../store/moneySlice';
import { addToast } from '../store/uiSlice';
import { TransactionType } from '../types/category';
import { Transaction } from '../types/transaction';
import { formatINR, formatSignedINR } from '../utils/currency';
import { formatDisplayDate } from '../utils/date';
import { getErrorMessage } from '../utils/error';

export const DashboardPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const { summary, categories, categoriesLoaded, transactionsVersion } = useAppSelector(
    (state) => state.money
  );

  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalState, setModalState] = useState<{ open: boolean; type: TransactionType }>({
    open: false,
    type: 'CREDIT',
  });

  const loadDashboard = useCallback(async () => {
    try {
      const [summaryRes, txRes, catRes] = await Promise.all([
        getTransactionSummaryApi(),
        getTransactionsApi({ page: 1, limit: 5, dateFilter: 'all' }),
        categoriesLoaded ? Promise.resolve(categories) : getCategoriesApi(),
      ]);

      dispatch(setSummary(summaryRes));
      setRecentTransactions(txRes.transactions);
      if (!categoriesLoaded) {
        dispatch(setCategories(catRes));
      }
    } catch (err) {
      dispatch(
        addToast({
          variant: 'error',
          message: getErrorMessage(err, 'Failed to load dashboard data.'),
        })
      );
    } finally {
      setLoading(false);
    }
  }, [dispatch, categoriesLoaded, categories]);

  useEffect(() => {
    void loadDashboard();
  }, [transactionsVersion, loadDashboard]);

  const firstName = user?.name?.split(' ')[0] || 'there';

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Greeting */}
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500 font-medium">Hello, {firstName}</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Dashboard
          </h1>
        </div>
        <Link
          to="/settings"
          className="hidden sm:inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-800 transition-colors"
        >
          <Settings className="w-4 h-4" />
          <span>Manage Categories</span>
        </Link>
      </div>

      {/* Main Balance Hero Card */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-navy-800 via-navy-800 to-slate-900 text-white p-6 sm:p-8 shadow-card">
        <div
          aria-hidden="true"
          className="absolute -top-16 -right-16 w-48 h-48 rounded-full bg-white/5 blur-2xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-20 -left-10 w-44 h-44 rounded-full bg-emerald-500/10 blur-2xl pointer-events-none"
        />

        <div className="relative">
          <p className="text-xs sm:text-sm font-medium text-slate-300 uppercase tracking-wider">
            Total Balance
          </p>
          <div className="mt-2 flex items-baseline gap-2">
            {loading ? (
              <div className="h-11 w-44 rounded-xl bg-white/10 animate-pulse" />
            ) : (
              <p className="text-4xl sm:text-5xl font-extrabold tracking-tight tabular-nums">
                {formatINR(summary.balance)}
              </p>
            )}
          </div>

          <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                <ArrowDownLeft className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Total Added</p>
                <p className="text-sm sm:text-base font-bold text-emerald-400 tabular-nums truncate">
                  {formatINR(summary.totalCredit)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-red-500/15 text-red-400 flex items-center justify-center shrink-0">
                <ArrowUpRight className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-slate-400">Total Deducted</p>
                <p className="text-sm sm:text-base font-bold text-red-400 tabular-nums truncate">
                  {formatINR(summary.totalDebit)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Primary Action Buttons */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setModalState({ open: true, type: 'CREDIT' })}
          className="group flex items-center justify-center gap-2.5 h-14 sm:h-16 px-4 rounded-2xl bg-credit hover:bg-credit-hover active:scale-[0.98] text-white font-bold text-base sm:text-lg shadow-card transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-credit focus-visible:ring-offset-2"
        >
          <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <Plus className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.8} />
          </span>
          <span>Add Money</span>
        </button>

        <button
          type="button"
          onClick={() => setModalState({ open: true, type: 'DEBIT' })}
          className="group flex items-center justify-center gap-2.5 h-14 sm:h-16 px-4 rounded-2xl bg-debit hover:bg-debit-hover active:scale-[0.98] text-white font-bold text-base sm:text-lg shadow-card transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-debit focus-visible:ring-offset-2"
        >
          <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <Minus className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.8} />
          </span>
          <span>Deduct Money</span>
        </button>
      </section>

      {/* Helpful prompt if no categories configured yet */}
      {categoriesLoaded && categories.length === 0 && (
        <section className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-soft flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-navy-800 flex items-center justify-center shrink-0">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Set up your categories first</h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Add categories like Salary (Credit) or Food (Debit) with default amounts to record
                transactions in seconds.
              </p>
            </div>
          </div>
          <Link to="/settings" className="shrink-0">
            <Button size="sm" variant="primary" fullWidth>
              Go to Settings
            </Button>
          </Link>
        </section>
      )}

      {/* Recent Transactions */}
      <section className="rounded-3xl bg-white border border-slate-200/80 shadow-soft overflow-hidden">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Recent Transactions</h2>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 text-sm font-semibold text-navy-800 hover:text-slate-600 transition-colors"
          >
            <span>View all</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
          </div>
        ) : recentTransactions.length === 0 ? (
          <EmptyState
            icon={<ReceiptText className="w-6 h-6" />}
            title="No transactions yet"
            description="Tap Add Money to record your first entry and watch your balance update live."
          />
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentTransactions.map((tx) => {
              const isCredit = tx.type === 'CREDIT';
              return (
                <li
                  key={tx.id}
                  className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={[
                        'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                        isCredit ? 'bg-credit-light text-credit' : 'bg-debit-light text-debit',
                      ].join(' ')}
                    >
                      {isCredit ? (
                        <ArrowDownLeft className="w-5 h-5" />
                      ) : (
                        <ArrowUpRight className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {tx.categoryName}
                      </p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {tx.description || formatDisplayDate(tx.transactionDate)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={[
                        'text-sm sm:text-base font-bold tabular-nums',
                        isCredit ? 'text-credit' : 'text-debit',
                      ].join(' ')}
                    >
                      {formatSignedINR(tx.amount, tx.type)}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {formatDisplayDate(tx.transactionDate)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <TransactionModal
        isOpen={modalState.open}
        type={modalState.type}
        onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
      />
    </div>
  );
};
