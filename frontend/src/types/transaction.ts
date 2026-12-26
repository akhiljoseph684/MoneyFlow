import { TransactionType } from './category';

export type DateFilterPreset =
  | 'all'
  | 'today'
  | 'yesterday'
  | 'last7days'
  | 'last30days'
  | 'thisMonth'
  | 'custom';

export interface Transaction {
  id: string;
  categoryId: string;
  categoryName: string;
  type: TransactionType;
  amount: number;
  description: string;
  transactionDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionSummary {
  balance: number;
  totalCredit: number;
  totalDebit: number;
  transactionCount: number;
}

export interface CreateTransactionInput {
  categoryId: string;
  type: TransactionType;
  amount: number;
  description?: string;
  transactionDate: string;
}

export interface TransactionFilterParams {
  page?: number;
  limit?: number;
  type?: TransactionType;
  categoryId?: string;
  dateFilter?: DateFilterPreset;
  startDate?: string;
  endDate?: string;
  tzOffset?: number;
}
