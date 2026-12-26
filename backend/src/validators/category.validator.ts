import { z } from 'zod';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const positiveMoneySchema = z.coerce
  .number({ invalid_type_error: 'Default amount must be a valid number' })
  .finite('Default amount must be a valid number')
  .positive('Default amount must be greater than 0')
  .max(999999999.99, 'Default amount cannot exceed ₹99,99,99,999.99')
  .refine((val) => /^\d+(\.\d{1,2})?$/.test(val.toString()), {
    message: 'Default amount can have at most 2 decimal places',
  });

export const transactionTypeSchema = z.enum(['CREDIT', 'DEBIT'], {
  errorMap: () => ({ message: 'Transaction type must be CREDIT or DEBIT' }),
});

export const categoryIdParamSchema = z.object({
  id: z.string().regex(objectIdRegex, 'Invalid category ID'),
});

export const createCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Category name is required')
    .max(50, 'Category name cannot exceed 50 characters'),
  defaultAmount: positiveMoneySchema,
  type: transactionTypeSchema,
});

export const updateCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Category name cannot be empty')
      .max(50, 'Category name cannot exceed 50 characters')
      .optional(),
    defaultAmount: positiveMoneySchema.optional(),
    type: transactionTypeSchema.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const listCategoriesQuerySchema = z.object({
  type: transactionTypeSchema.optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
