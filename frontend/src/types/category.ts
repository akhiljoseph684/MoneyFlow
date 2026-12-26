export type TransactionType = 'CREDIT' | 'DEBIT';

export interface Category {
  id: string;
  name: string;
  defaultAmount: number;
  type: TransactionType;
  createdAt: string;
  updatedAt: string;
}

export interface CategoryInput {
  name: string;
  defaultAmount: number;
  type: TransactionType;
}
