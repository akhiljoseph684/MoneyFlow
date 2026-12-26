import { Request, Response } from 'express';
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../services/category.service';
import { TransactionType } from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';

export const create = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  const category = await createCategory(req.user.id, req.body);
  sendSuccess(res, { category }, 'Category created successfully.', 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  const type = req.query.type as TransactionType | undefined;
  const categories = await listCategories(req.user.id, type);
  sendSuccess(res, { categories }, 'Categories retrieved.');
});

export const update = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  const category = await updateCategory(req.user.id, req.params.id as string, req.body);
  sendSuccess(res, { category }, 'Category updated successfully.');
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  await deleteCategory(req.user.id, req.params.id as string);
  sendSuccess(res, null, 'Category deleted successfully.');
});
