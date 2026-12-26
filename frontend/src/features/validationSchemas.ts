import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(80, 'Full name cannot exceed 80 characters'),
    email: z.string().trim().toLowerCase().email('Please enter a valid email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password cannot exceed 72 characters')
      .regex(/[A-Za-z]/, 'Password must include at least one letter')
      .regex(/\d/, 'Password must include at least one number'),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Category name is required')
    .max(50, 'Category name cannot exceed 50 characters'),
  defaultAmount: z
    .string()
    .trim()
    .min(1, 'Default amount is required')
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val) && Number(val) > 0, {
      message: 'Enter a valid amount greater than ₹0 (max 2 decimals)',
    })
    .refine((val) => Number(val) <= 999999999.99, {
      message: 'Amount is too large',
    }),
  type: z.enum(['CREDIT', 'DEBIT']),
});

export const transactionSchema = z.object({
  categoryId: z.string().min(1, 'Please select a category'),
  amount: z
    .string()
    .trim()
    .min(1, 'Amount is required')
    .refine((val) => /^\d+(\.\d{1,2})?$/.test(val) && Number(val) > 0, {
      message: 'Enter a valid amount greater than ₹0 (max 2 decimals)',
    })
    .refine((val) => Number(val) <= 999999999.99, {
      message: 'Amount is too large',
    }),
  description: z.string().trim().max(250, 'Description cannot exceed 250 characters').optional(),
  transactionDate: z.string().min(1, 'Transaction date is required'),
});

export type LoginFormValues = z.infer<typeof loginSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
export type CategoryFormValues = z.infer<typeof categorySchema>;
export type TransactionFormValues = z.infer<typeof transactionSchema>;
