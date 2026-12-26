import { z } from 'zod';
import { transactionTypeSchema } from './category.validator';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const positiveMoneySchema = z.coerce
  .number({ invalid_type_error: 'Amount must be a valid number' })
  .finite('Amount must be a valid number')
  .positive('Amount must be greater than 0')
  .max(999999999.99, 'Amount cannot exceed ₹99,99,99,999.99')
  .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), {
    message: 'Amount can have at most 2 decimal places',
  });

export const transactionIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid transaction ID'),
});

export const createTransactionSchema = z.object({
  categoryId: z.string().regex(objectIdRegex, 'Please select a valid category'),
  type: transactionTypeSchema,
  amount: positiveMoneySchema,
  description: z
    .string()
    .trim()
    .max(250, 'Description cannot exceed 250 characters')
    .optional()
    .default(''),
  transactionDate: z
    .string()
    .min(1, 'Transaction date is required')
    .refine((val) => !Number.isNaN(Date.parse(val)), {
      message: 'Please provide a valid transaction date',
    }),
});

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  type: transactionTypeSchema.optional(),
  categoryId: z.string().regex(objectIdRegex, 'Invalid category ID').optional(),
  dateFilter: z
    .enum(['all', 'today', 'yesterday', 'last7days', 'last30days', 'thisMonth', 'custom'])
    .default('all'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  tzOffset: z.coerce.number().finite().optional(),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
