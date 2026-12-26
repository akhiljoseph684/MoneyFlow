import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, ArrowDownLeft, ArrowUpRight, IndianRupee } from 'lucide-react';
import { CategoryFormValues, categorySchema } from '../../features/validationSchemas';
import { createCategoryApi, updateCategoryApi } from '../../services/categoryService';
import { useAppDispatch } from '../../store/hooks';
import { upsertCategory } from '../../store/moneySlice';
import { addToast } from '../../store/uiSlice';
import { Category, TransactionType } from '../../types/category';
import { getErrorMessage } from '../../utils/error';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface CategoryModalProps {
  isOpen: boolean;
  editingCategory: Category | null;
  defaultType?: TransactionType;
  onClose: () => void;
}

export const CategoryModal: React.FC<CategoryModalProps> = ({
  isOpen,
  editingCategory,
  defaultType = 'CREDIT',
  onClose,
}) => {
  const dispatch = useAppDispatch();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      defaultAmount: '',
      type: defaultType,
    },
  });

  const selectedType = watch('type');

  useEffect(() => {
    if (isOpen) {
      setServerError(null);
      if (editingCategory) {
        reset({
          name: editingCategory.name,
          defaultAmount: String(editingCategory.defaultAmount),
          type: editingCategory.type,
        });
      } else {
        reset({
          name: '',
          defaultAmount: '',
          type: defaultType,
        });
      }
    }
  }, [isOpen, editingCategory, defaultType, reset]);

  const onSubmit = async (values: CategoryFormValues) => {
    setServerError(null);
    const payload = {
      name: values.name.trim(),
      defaultAmount: Number(values.defaultAmount),
      type: values.type,
    };

    try {
      const category = editingCategory
        ? await updateCategoryApi(editingCategory.id, payload)
        : await createCategoryApi(payload);

      dispatch(upsertCategory(category));
      dispatch(
        addToast({
          variant: 'success',
          message: editingCategory
            ? `Category "${category.name}" updated.`
            : `Category "${category.name}" created.`,
        })
      );
      onClose();
    } catch (err) {
      setServerError(getErrorMessage(err, 'Failed to save category.'));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingCategory ? 'Edit Category' : 'New Category'}
      subtitle={
        editingCategory
          ? 'Changes will only apply to future transactions.'
          : 'Set a default amount for faster transaction entry.'
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <div>
          <span className="block text-sm font-medium text-slate-700 mb-1.5">Transaction Type</span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setValue('type', 'CREDIT')}
              className={[
                'flex items-center justify-center gap-2 h-11 rounded-xl border text-sm font-semibold transition-all',
                selectedType === 'CREDIT'
                  ? 'bg-credit-light border-credit text-credit ring-1 ring-credit'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50',
              ].join(' ')}
            >
              <ArrowDownLeft className="w-4 h-4" />
              Credit (Add)
            </button>
            <button
              type="button"
              onClick={() => setValue('type', 'DEBIT')}
              className={[
                'flex items-center justify-center gap-2 h-11 rounded-xl border text-sm font-semibold transition-all',
                selectedType === 'DEBIT'
                  ? 'bg-debit-light border-debit text-debit ring-1 ring-debit'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50',
              ].join(' ')}
            >
              <ArrowUpRight className="w-4 h-4" />
              Debit (Deduct)
            </button>
          </div>
        </div>

        <Input
          label="Category Name"
          placeholder={selectedType === 'CREDIT' ? 'e.g. Salary, Freelance' : 'e.g. Food, Transport'}
          error={errors.name?.message}
          {...register('name')}
        />

        <Input
          label="Default Amount (₹)"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0.01"
          placeholder={selectedType === 'CREDIT' ? 'e.g. 17000' : 'e.g. 2000'}
          leftAdornment={<IndianRupee className="w-4 h-4" />}
          error={errors.defaultAmount?.message}
          hint="Auto-fills whenever you select this category."
          {...register('defaultAmount')}
        />

        <div className="flex items-center gap-3 pt-2">
          <Button variant="secondary" fullWidth onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant={selectedType === 'CREDIT' ? 'credit' : 'debit'}
            fullWidth
            isLoading={isSubmitting}
          >
            {editingCategory ? 'Save Changes' : 'Create Category'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
