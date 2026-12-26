import mongoose, { Document, Schema } from 'mongoose';
import { TransactionType } from '../types/auth.types';

export interface ICategory extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  defaultAmount: number;
  type: TransactionType;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Category name is required'],
      trim: true,
      minlength: [1, 'Category name cannot be empty'],
      maxlength: [50, 'Category name cannot exceed 50 characters'],
    },
    defaultAmount: {
      type: Number,
      required: [true, 'Default amount is required'],
      min: [0.01, 'Default amount must be greater than 0'],
      max: [999999999.99, 'Default amount is too large'],
    },
    type: {
      type: String,
      enum: {
        values: ['CREDIT', 'DEBIT'],
        message: 'Type must be CREDIT or DEBIT',
      },
      required: [true, 'Transaction type is required'],
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate category names (case-insensitive) per user and type
categorySchema.index(
  { userId: 1, type: 1, name: 1 },
  {
    unique: true,
    collation: { locale: 'en', strength: 2 },
  }
);

export const Category = mongoose.model<ICategory>('Category', categorySchema);
