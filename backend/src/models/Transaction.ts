import mongoose, { Document, Schema } from 'mongoose';
import { TransactionType } from '../types/auth.types';

export interface ITransaction extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  categoryId: mongoose.Types.ObjectId;
  categoryNameSnapshot: string;
  type: TransactionType;
  amount: number;
  description: string;
  transactionDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
      index: true,
    },
    categoryNameSnapshot: {
      type: String,
      required: [true, 'Category snapshot is required'],
      trim: true,
      maxlength: [50, 'Category snapshot cannot exceed 50 characters'],
    },
    type: {
      type: String,
      enum: {
        values: ['CREDIT', 'DEBIT'],
        message: 'Type must be CREDIT or DEBIT',
      },
      required: [true, 'Transaction type is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
      max: [999999999.99, 'Amount is too large'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [250, 'Description cannot exceed 250 characters'],
      default: '',
    },
    transactionDate: {
      type: Date,
      required: [true, 'Transaction date is required'],
    },
  },
  {
    timestamps: true,
  }
);

transactionSchema.index({ userId: 1, transactionDate: -1, createdAt: -1 });
transactionSchema.index({ userId: 1, type: 1, transactionDate: -1 });
transactionSchema.index({ userId: 1, categoryId: 1, transactionDate: -1 });

export const Transaction = mongoose.model<ITransaction>('Transaction', transactionSchema);
