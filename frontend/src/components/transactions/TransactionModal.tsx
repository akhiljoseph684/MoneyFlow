import React, { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowDownLeft, ArrowUpRight, IndianRupee, Plus } from 'lucide-react';
import { TransactionFormValues, transactionSchema } from '../../features/validationSchemas';
import { createTransactionApi } from '../../services/transactionService';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { bumpTransactionsVersion, setSummary } from '../../store/moneySlice';
import { addToast } from '../../store/uiSlice';
import { TransactionType } from '../../types/category';
import { formatINR } from '../../utils/currency';
import { getTodayInputValue, toTransactionISO } from '../../utils/date';
import { getErrorMessage } from '../../utils/error';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface TransactionModalProps {
  isOpen: boolean;
  type: TransactionType;
  onClose: () => void;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({ isOpen, type, onClose }) => {
  const dispatch = useAppDispatch();
  const { categories, summary } = useAppSelector((state) => state.money);
  const [serverError, setServerError] = useState<string | null>(null);

  const isCredit = type === 'CREDIT';

  // Strictly filter categories by matching transaction type
  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      categoryId: '',
      amount: '',
      description: '',
      transactionDate: getTodayInputValue(),
    },
  });

  const watchedAmount = watch('amount');
  const numericAmount = Number(watchedAmount);
  const exceedsBalance =
    !isCredit &&
    Number.isFinite(numericAmount) &&
    numericAmount > 0 &&
    numericAmount > summary.balance;

  useEffect(() => {
    if (isOpen) {
      setServerError(null);
      reset({
        categoryId: '',
        amount: '',
        description: '',
        transactionDate: getTodayInputValue(),
      });
    }
  }, [isOpen, type, reset]);

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedId = e.target.value;
    setValue('categoryId', selectedId, { shouldValidate: true });
    setServerError(null);

    const matched = filteredCategories.find((c) => c.id === selectedId);
    if (matched) {
      // Auto-populate the amount field with the category's default amount
      setValue('amount', String(matched.defaultAmount), { shouldValidate: true });
    }
  };

  const onSubmit = async (values: TransactionFormValues) => {
    setServerError(null);
    const amount = Number(values.amount);

    if (!isCredit && amount > summary.balance) {
      setServerError(
        `Insufficient balance. Available balance is ${formatINR(summary.balance)}.`
      );
      return;
    }

    try {
      const result = await createTransactionApi({
        categoryId: values.categoryId,
        type,
        amount,
        description: values.description?.trim() || '',
        transactionDate: toTransactionISO(values.transactionDate),
      });

      dispatch(setSummary(result.summary));
      dispatch(bumpTransactionsVersion());
      dispatch(
        addToast({
          variant: 'success',
          message: isCredit
            ? `${formatINR(amount)} added to your balance.`
            : `${formatINR(amount)} deducted from your balance.`,
        })
      );
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, 'Failed to save transaction.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isCredit ? 'Add Money' : 'Deduct Money'}
      subtitle={`Current balance: ${formatINR(summary.balance)}`}
    >
      {filteredCategories.length === 0 ? (
        <div className="py-6 text-center">
          <div
            className={[
              'w-12 h-12 rounded-2xl mx-auto flex items-center justify-center mb-3',
              isCredit ? 'bg-credit-light text-credit' : 'bg-debit-light text-debit',
            ].join(' ')}
          >
            {isCredit ? <ArrowDownLeft className="w-6 h-6" /> : <ArrowUpRight className="w-6 h-6" />}
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            No {isCredit ? 'Credit' : 'Debit'} categories yet
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-xs mx-auto">
            Create a {isCredit ? 'Credit' : 'Debit'} category in Settings with a default amount first.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Link to="/settings" onClick={onClose}>
              <Button variant={isCredit ? 'credit' : 'debit'} leftIcon={<Plus className="w-4 h-4" />}>
                Add Category in Settings
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          <div>
            <label htmlFor="tx-category" className="block text-sm font-medium text-slate-700 mb-1.5">
              {isCredit ? 'Credit Category' : 'Debit Category'}
            </label>
            <select
              id="tx-category"
              {...register('categoryId')}
              onChange={handleCategoryChange}
              className={[
                'w-full h-11 px-3.5 rounded-xl border bg-white text-slate-900',
                'transition-colors focus:outline-none focus:ring-2',
                errors.categoryId
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                  : 'border-slate-200 focus:border-slate-400 focus:ring-slate-100',
              ].join(' ')}
            >
              <option value="">Select a category...</option>
              {filteredCategories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} (Default: {formatINR(cat.defaultAmount)})
                </option>
              ))}
            </select>
            {errors.categoryId && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{errors.categoryId.message}</p>
            )}
          </div>

          <Input
            label="Amount (₹)"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            leftAdornment={<IndianRupee className="w-4 h-4" />}
            error={
              errors.amount?.message ||
              (exceedsBalance
                ? `Exceeds available balance (${formatINR(summary.balance)})`
                : undefined)
            }
            hint={
              !errors.amount && !exceedsBalance
                ? 'Auto-filled from category default. You can edit it anytime.'
                : undefined
            }
            {...register('amount')}
          />

          <Input
            label="Transaction Date"
            type="date"
            error={errors.transactionDate?.message}
            {...register('transactionDate')}
          />

          <div>
            <label
              htmlFor="tx-description"
              className="block text-sm font-medium text-slate-700 mb-1.5"
            >
              Description <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="tx-description"
              rows={2}
              placeholder={isCredit ? 'e.g. Monthly salary credit' : 'e.g. Dinner with friends'}
              {...register('description')}
              className={[
                'w-full px-3.5 py-2.5 rounded-xl border bg-white text-slate-900 placeholder:text-slate-400 resize-none',
                'transition-colors focus:outline-none focus:ring-2',
                errors.description
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-100'
                  : 'border-slate-200 focus:border-slate-400 focus:ring-slate-100',
              ].join(' ')}
            />
            {errors.description && (
              <p className="mt-1 text-xs font-medium text-red-600">{errors.description.message}</p>
            )}
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button variant="secondary" fullWidth onClick={onClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant={isCredit ? 'credit' : 'debit'}
              fullWidth
              isLoading={isSubmitting}
              disabled={exceedsBalance}
            >
              {isCredit ? 'Add Money' : 'Deduct Money'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
