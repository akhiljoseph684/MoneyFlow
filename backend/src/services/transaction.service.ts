import mongoose, { ClientSession, FilterQuery } from 'mongoose';
import { Category } from '../models/Category';
import { ITransaction, Transaction } from '../models/Transaction';
import { User } from '../models/User';
import { TransactionType } from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { PaginationMeta } from '../utils/apiResponse';
import { buildDateRangeFilter } from '../utils/dateRange';
import { fromPaise, roundMoney, toPaise } from '../utils/money';
import { runWithUserTransaction } from '../utils/transactionHelper';
import { CreateTransactionInput, ListTransactionsQuery } from '../validators/transaction.validator';

export interface TransactionDTO {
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

export interface TransactionSummaryDTO {
  balance: number;
  totalCredit: number;
  totalDebit: number;
  transactionCount: number;
}

export function toTransactionDTO(tx: ITransaction): TransactionDTO {
  return {
    id: tx._id.toString(),
    categoryId: tx.categoryId.toString(),
    categoryName: tx.categoryNameSnapshot,
    type: tx.type,
    amount: tx.amount,
    description: tx.description,
    transactionDate: tx.transactionDate.toISOString(),
    createdAt: tx.createdAt.toISOString(),
    updatedAt: tx.updatedAt.toISOString(),
  };
}

/**
 * Calculates exact balance, total credits, total debits, and count directly
 * from saved transactions in integer paise (zero floating-point drift).
 */
async function calculateUserTotalsPaise(
  userObjectId: mongoose.Types.ObjectId,
  session?: ClientSession
): Promise<{
  balancePaise: number;
  totalCreditPaise: number;
  totalDebitPaise: number;
  transactionCount: number;
}> {
  const agg = Transaction.aggregate<{
    _id: TransactionType;
    totalPaise: number;
    count: number;
  }>([
    { $match: { userId: userObjectId } },
    {
      $group: {
        _id: '$type',
        totalPaise: {
          $sum: { $round: [{ $multiply: ['$amount', 100] }, 0] },
        },
        count: { $sum: 1 },
      },
    },
  ]);

  if (session) {
    agg.session(session);
  }

  const rows = await agg;
  let totalCreditPaise = 0;
  let totalDebitPaise = 0;
  let transactionCount = 0;

  for (const row of rows) {
    transactionCount += row.count;
    if (row._id === 'CREDIT') {
      totalCreditPaise = Math.round(row.totalPaise);
    } else if (row._id === 'DEBIT') {
      totalDebitPaise = Math.round(row.totalPaise);
    }
  }

  return {
    balancePaise: totalCreditPaise - totalDebitPaise,
    totalCreditPaise,
    totalDebitPaise,
    transactionCount,
  };
}

function formatSummary(totals: {
  balancePaise: number;
  totalCreditPaise: number;
  totalDebitPaise: number;
  transactionCount: number;
}): TransactionSummaryDTO {
  return {
    balance: fromPaise(totals.balancePaise),
    totalCredit: fromPaise(totals.totalCreditPaise),
    totalDebit: fromPaise(totals.totalDebitPaise),
    transactionCount: totals.transactionCount,
  };
}

export async function getTransactionSummary(userId: string): Promise<TransactionSummaryDTO> {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const totals = await calculateUserTotalsPaise(userObjectId);
  return formatSummary(totals);
}

export async function createTransaction(
  userId: string,
  input: CreateTransactionInput
): Promise<{ transaction: TransactionDTO; summary: TransactionSummaryDTO }> {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const roundedAmount = roundMoney(input.amount);
  const amountPaise = toPaise(roundedAmount);
  const txDate = new Date(input.transactionDate);

  return runWithUserTransaction(userId, async (session) => {
    // Acquire write lock on the user document inside the transaction so concurrent
    // debit requests for the same user cannot race past the balance check.
    const lockQuery = User.findByIdAndUpdate(
      userObjectId,
      { $inc: { balanceVersion: 1 } },
      { new: false }
    );
    if (session) lockQuery.session(session);
    const userExists = await lockQuery;
    if (!userExists) {
      throw new AppError('User account not found.', 404, 'USER_NOT_FOUND');
    }

    // Verify category exists and belongs to the authenticated user
    const categoryQuery = Category.findOne({
      _id: input.categoryId,
      userId: userObjectId,
    });
    if (session) categoryQuery.session(session);
    const category = await categoryQuery;

    if (!category) {
      throw new AppError('Selected category not found.', 404, 'CATEGORY_NOT_FOUND');
    }

    if (category.type !== input.type) {
      throw new AppError(
        `Category "${category.name}" is a ${category.type} category and cannot be used for a ${input.type} transaction.`,
        400,
        'CATEGORY_TYPE_MISMATCH'
      );
    }

    const currentTotals = await calculateUserTotalsPaise(userObjectId, session);

    if (input.type === 'DEBIT' && amountPaise > currentTotals.balancePaise) {
      throw new AppError(
        `Insufficient balance. Available balance is ₹${fromPaise(currentTotals.balancePaise).toLocaleString('en-IN')}.`,
        400,
        'INSUFFICIENT_BALANCE'
      );
    }

    const txDocs = await Transaction.create(
      [
        {
          userId: userObjectId,
          categoryId: category._id,
          categoryNameSnapshot: category.name,
          type: input.type,
          amount: roundedAmount,
          description: input.description ?? '',
          transactionDate: txDate,
        },
      ],
      session ? { session } : undefined
    );

    const createdTx = txDocs[0];
    const nextTotals = {
      balancePaise:
        input.type === 'CREDIT'
          ? currentTotals.balancePaise + amountPaise
          : currentTotals.balancePaise - amountPaise,
      totalCreditPaise:
        input.type === 'CREDIT'
          ? currentTotals.totalCreditPaise + amountPaise
          : currentTotals.totalCreditPaise,
      totalDebitPaise:
        input.type === 'DEBIT'
          ? currentTotals.totalDebitPaise + amountPaise
          : currentTotals.totalDebitPaise,
      transactionCount: currentTotals.transactionCount + 1,
    };

    return {
      transaction: toTransactionDTO(createdTx),
      summary: formatSummary(nextTotals),
    };
  });
}

export async function listTransactions(
  userId: string,
  query: ListTransactionsQuery
): Promise<{ transactions: TransactionDTO[]; meta: PaginationMeta }> {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const filter: FilterQuery<ITransaction> = {
    userId: userObjectId,
  };

  if (query.type) {
    filter.type = query.type;
  }

  if (query.categoryId) {
    filter.categoryId = new mongoose.Types.ObjectId(query.categoryId);
  }

  const dateRange = buildDateRangeFilter({
    dateFilter: query.dateFilter,
    startDate: query.startDate,
    endDate: query.endDate,
    tzOffset: query.tzOffset,
  });

  if (dateRange) {
    filter.transactionDate = dateRange;
  }

  const totalItems = await Transaction.countDocuments(filter);
  const totalPages = Math.max(1, Math.ceil(totalItems / query.limit));
  const safePage = Math.min(query.page, totalPages);
  const skip = (safePage - 1) * query.limit;

  const items = await Transaction.find(filter)
    .sort({ transactionDate: -1, createdAt: -1 })
    .skip(skip)
    .limit(query.limit);

  const meta: PaginationMeta = {
    page: totalItems === 0 ? 1 : safePage,
    limit: query.limit,
    totalItems,
    totalPages,
    hasNextPage: totalItems > 0 && safePage < totalPages,
    hasPrevPage: totalItems > 0 && safePage > 1,
  };

  return {
    transactions: items.map(toTransactionDTO),
    meta,
  };
}

export async function getTransactionById(
  userId: string,
  transactionId: string
): Promise<TransactionDTO> {
  const tx = await Transaction.findOne({
    _id: transactionId,
    userId: new mongoose.Types.ObjectId(userId),
  });

  if (!tx) {
    throw new AppError('Transaction not found.', 404, 'TRANSACTION_NOT_FOUND');
  }

  return toTransactionDTO(tx);
}

export async function deleteTransaction(
  userId: string,
  transactionId: string
): Promise<{ summary: TransactionSummaryDTO }> {
  const userObjectId = new mongoose.Types.ObjectId(userId);

  return runWithUserTransaction(userId, async (session) => {
    const lockQuery = User.findByIdAndUpdate(
      userObjectId,
      { $inc: { balanceVersion: 1 } },
      { new: false }
    );
    if (session) lockQuery.session(session);
    await lockQuery;

    const txQuery = Transaction.findOne({
      _id: transactionId,
      userId: userObjectId,
    });
    if (session) txQuery.session(session);
    const tx = await txQuery;

    if (!tx) {
      throw new AppError('Transaction not found.', 404, 'TRANSACTION_NOT_FOUND');
    }

    const currentTotals = await calculateUserTotalsPaise(userObjectId, session);
    const amountPaise = toPaise(tx.amount);

    // Deleting a credit must never leave the account with a negative balance
    if (tx.type === 'CREDIT' && currentTotals.balancePaise - amountPaise < 0) {
      throw new AppError(
        'Cannot delete this credit transaction because it would make your balance negative.',
        400,
        'NEGATIVE_BALANCE_NOT_ALLOWED'
      );
    }

    const delQuery = Transaction.deleteOne({ _id: tx._id, userId: userObjectId });
    if (session) delQuery.session(session);
    await delQuery;

    const nextTotals = {
      balancePaise:
        tx.type === 'CREDIT'
          ? currentTotals.balancePaise - amountPaise
          : currentTotals.balancePaise + amountPaise,
      totalCreditPaise:
        tx.type === 'CREDIT'
          ? currentTotals.totalCreditPaise - amountPaise
          : currentTotals.totalCreditPaise,
      totalDebitPaise:
        tx.type === 'DEBIT'
          ? currentTotals.totalDebitPaise - amountPaise
          : currentTotals.totalDebitPaise,
      transactionCount: Math.max(0, currentTotals.transactionCount - 1),
    };

    return {
      summary: formatSummary(nextTotals),
    };
  });
}
