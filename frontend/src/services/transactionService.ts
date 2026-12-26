import { ApiSuccessResponse, PaginationMeta } from '../types/api';
import {
  CreateTransactionInput,
  Transaction,
  TransactionFilterParams,
  TransactionSummary,
} from '../types/transaction';
import { getClientTimezoneOffset } from '../utils/date';
import { api } from './api';

export async function getTransactionSummaryApi(): Promise<TransactionSummary> {
  const res = await api.get<ApiSuccessResponse<TransactionSummary>>('/transactions/summary');
  return res.data.data;
}

export async function getTransactionsApi(
  params: TransactionFilterParams
): Promise<{ transactions: Transaction[]; meta: PaginationMeta }> {
  const res = await api.get<ApiSuccessResponse<{ transactions: Transaction[] }>>('/transactions', {
    params: {
      ...params,
      tzOffset: params.tzOffset ?? getClientTimezoneOffset(),
    },
  });

  return {
    transactions: res.data.data.transactions,
    meta: res.data.meta ?? {
      page: 1,
      limit: params.limit ?? 10,
      totalItems: res.data.data.transactions.length,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
}

export async function createTransactionApi(
  payload: CreateTransactionInput
): Promise<{ transaction: Transaction; summary: TransactionSummary }> {
  const res = await api.post<
    ApiSuccessResponse<{ transaction: Transaction; summary: TransactionSummary }>
  >('/transactions', payload);
  return res.data.data;
}

export async function deleteTransactionApi(id: string): Promise<{ summary: TransactionSummary }> {
  const res = await api.delete<ApiSuccessResponse<{ summary: TransactionSummary }>>(
    `/transactions/${id}`
  );
  return res.data.data;
}
