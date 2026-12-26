import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Tags,
  Trash2,
} from 'lucide-react';
import { CategoryModal } from '../components/categories/CategoryModal';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/Feedback';
import { logoutApi } from '../services/authService';
import { deleteCategoryApi, getCategoriesApi } from '../services/categoryService';
import { clearCredentials } from '../store/authSlice';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { removeCategory, resetMoneyState, setCategories } from '../store/moneySlice';
import { addToast } from '../store/uiSlice';
import { Category, TransactionType } from '../types/category';
import { formatINR } from '../utils/currency';
import { getErrorMessage } from '../utils/error';

type TabFilter = 'ALL' | TransactionType;

export const SettingsPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.auth.user);
  const { categories, categoriesLoaded } = useAppSelector((state) => state.money);

  const [loading, setLoading] = useState(!categoriesLoaded);
  const [activeTab, setActiveTab] = useState<TabFilter>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [defaultModalType, setDefaultModalType] = useState<TransactionType>('CREDIT');

  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const data = await getCategoriesApi();
      dispatch(setCategories(data));
    } catch (err) {
      dispatch(
        addToast({
          variant: 'error',
          message: getErrorMessage(err, 'Failed to load categories.'),
        })
      );
    } finally {
      setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const counts = useMemo(() => {
    const credit = categories.filter((c) => c.type === 'CREDIT').length;
    const debit = categories.filter((c) => c.type === 'DEBIT').length;
    return { all: categories.length, credit, debit };
  }, [categories]);

  const visibleCategories = useMemo(() => {
    if (activeTab === 'ALL') return categories;
    return categories.filter((c) => c.type === activeTab);
  }, [categories, activeTab]);

  const openCreateModal = (type: TransactionType = activeTab === 'DEBIT' ? 'DEBIT' : 'CREDIT') => {
    setEditingCategory(null);
    setDefaultModalType(type);
    setModalOpen(true);
  };

  const openEditModal = (cat: Category) => {
    setEditingCategory(cat);
    setDefaultModalType(cat.type);
    setModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;
    setIsDeleting(true);
    try {
      await deleteCategoryApi(deletingCategory.id);
      dispatch(removeCategory(deletingCategory.id));
      dispatch(
        addToast({
          variant: 'success',
          message: `Category "${deletingCategory.name}" deleted.`,
        })
      );
      setDeletingCategory(null);
    } catch (err) {
      dispatch(
        addToast({
          variant: 'error',
          message: getErrorMessage(err, 'Could not delete category.'),
        })
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logoutApi();
    } catch {
      // Clear local session regardless
    } finally {
      dispatch(clearCredentials());
      dispatch(resetMoneyState());
      dispatch(addToast({ variant: 'info', message: 'You have been logged out.' }));
      setLoggingOut(false);
      navigate('/login', { replace: true });
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500 font-medium">Configuration</p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
            Settings
          </h1>
        </div>
        <Button
          variant="primary"
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => openCreateModal()}
        >
          Add Category
        </Button>
      </div>

      {/* Category Management Card */}
      <section className="rounded-3xl bg-white border border-slate-200/80 shadow-soft overflow-hidden">
        <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Transaction Categories</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Editing default amounts will never affect previously saved transactions.
            </p>
          </div>

          <div className="inline-flex p-1 rounded-xl bg-slate-100 self-start sm:self-auto">
            {(
              [
                { id: 'ALL', label: `All (${counts.all})` },
                { id: 'CREDIT', label: `Credit (${counts.credit})` },
                { id: 'DEBIT', label: `Debit (${counts.debit})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={[
                  'px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap',
                  activeTab === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800',
                ].join(' ')}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 text-slate-400 animate-spin" />
          </div>
        ) : visibleCategories.length === 0 ? (
          <EmptyState
            icon={<Tags className="w-6 h-6" />}
            title={
              activeTab === 'ALL'
                ? 'No categories created yet'
                : `No ${activeTab === 'CREDIT' ? 'Credit' : 'Debit'} categories`
            }
            description="Create categories with default amounts so adding or deducting money is quick and effortless."
            action={
              <Button
                variant={activeTab === 'DEBIT' ? 'debit' : activeTab === 'CREDIT' ? 'credit' : 'primary'}
                size="sm"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() => openCreateModal(activeTab === 'DEBIT' ? 'DEBIT' : 'CREDIT')}
              >
                Add Category
              </Button>
            }
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-6">Category Name</th>
                    <th className="py-3.5 px-4 text-right">Default Amount</th>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {visibleCategories.map((cat) => {
                    const isCredit = cat.type === 'CREDIT';
                    return (
                      <tr key={cat.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3.5 px-6 font-semibold text-slate-900">{cat.name}</td>
                        <td className="py-3.5 px-4 text-right font-semibold text-slate-800 tabular-nums">
                          {formatINR(cat.defaultAmount)}
                        </td>
                        <td className="py-3.5 px-4">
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
                        <td className="py-3.5 px-6 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(cat)}
                              className="p-2 rounded-lg text-slate-500 hover:text-navy-800 hover:bg-slate-100 transition-colors"
                              aria-label={`Edit ${cat.name}`}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingCategory(cat)}
                              className="p-2 rounded-lg text-slate-400 hover:text-debit hover:bg-debit-light transition-colors"
                              aria-label={`Delete ${cat.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <ul className="sm:hidden divide-y divide-slate-100">
              {visibleCategories.map((cat) => {
                const isCredit = cat.type === 'CREDIT';
                return (
                  <li key={cat.id} className="p-4 flex items-center justify-between gap-3">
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
                        <p className="text-sm font-bold text-slate-900 truncate">{cat.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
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
                          <span className="text-xs font-semibold text-slate-600 tabular-nums">
                            {formatINR(cat.defaultAmount)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(cat)}
                        className="p-2 rounded-lg text-slate-500 hover:text-navy-800 hover:bg-slate-100 transition-colors"
                        aria-label={`Edit ${cat.name}`}
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeletingCategory(cat)}
                        className="p-2 rounded-lg text-slate-400 hover:text-debit hover:bg-debit-light transition-colors"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      {/* Account Card (especially helpful for mobile logout) */}
      <section className="rounded-3xl bg-white border border-slate-200/80 shadow-soft p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Account</p>
          <p className="text-base font-bold text-slate-900 mt-1 truncate">{user?.name}</p>
          <p className="text-sm text-slate-500 truncate">{user?.email}</p>
        </div>
        <Button
          variant="secondary"
          onClick={handleLogout}
          isLoading={loggingOut}
          leftIcon={<LogOut className="w-4 h-4" />}
        >
          Logout
        </Button>
      </section>

      <CategoryModal
        isOpen={modalOpen}
        editingCategory={editingCategory}
        defaultType={defaultModalType}
        onClose={() => setModalOpen(false)}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingCategory)}
        onClose={() => setDeletingCategory(null)}
        onConfirm={handleConfirmDelete}
        title="Delete Category"
        description={
          deletingCategory
            ? `Delete "${deletingCategory.name}"? Past transactions using this category will stay safely intact in your history.`
            : ''
        }
        isLoading={isDeleting}
      />
    </div>
  );
};
