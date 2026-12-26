import { Request, Response } from 'express';
import {
  createTransaction,
  deleteTransaction,
  getTransactionById,
  getTransactionSummary,
  listTransactions,
} from '../services/transaction.service';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import { ListTransactionsQuery } from '../validators/transaction.validator';

export const create = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  const result = await createTransaction(req.user.id, req.body);
  const label = result.transaction.type === 'CREDIT' ? 'Money added' : 'Money deducted';
  sendSuccess(res, result, `${label} successfully.`, 201);
});

export const list = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  const query = req.query as unknown as ListTransactionsQuery;
  const { transactions, meta } = await listTransactions(req.user.id, query);
  sendSuccess(res, { transactions }, 'Transactions retrieved.', 200, meta);
});

export const summary = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  const data = await getTransactionSummary(req.user.id);
  sendSuccess(res, data, 'Balance summary retrieved.');
});

export const getById = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  const transaction = await getTransactionById(req.user.id, req.params.id as string);
  sendSuccess(res, { transaction }, 'Transaction retrieved.');
});

export const remove = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  const result = await deleteTransaction(req.user.id, req.params.id as string);
  sendSuccess(res, result, 'Transaction deleted successfully.');
});
