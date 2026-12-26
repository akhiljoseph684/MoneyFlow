import mongoose from 'mongoose';
import { Category, ICategory } from '../models/Category';
import { TransactionType } from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { roundMoney } from '../utils/money';
import { CreateCategoryInput, UpdateCategoryInput } from '../validators/category.validator';

export interface CategoryDTO {
  id: string;
  name: string;
  defaultAmount: number;
  type: TransactionType;
  createdAt: string;
  updatedAt: string;
}

export function toCategoryDTO(cat: ICategory): CategoryDTO {
  return {
    id: cat._id.toString(),
    name: cat.name,
    defaultAmount: cat.defaultAmount,
    type: cat.type,
    createdAt: cat.createdAt.toISOString(),
    updatedAt: cat.updatedAt.toISOString(),
  };
}

export async function createCategory(
  userId: string,
  input: CreateCategoryInput
): Promise<CategoryDTO> {
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const duplicate = await Category.findOne({
    userId: userObjectId,
    type: input.type,
    name: input.name,
  })
    .collation({ locale: 'en', strength: 2 })
    .lean();

  if (duplicate) {
    throw new AppError(
      `A ${input.type === 'CREDIT' ? 'Credit' : 'Debit'} category named "${input.name}" already exists.`,
      409,
      'CATEGORY_EXISTS'
    );
  }

  const category = await Category.create({
    userId: userObjectId,
    name: input.name,
    defaultAmount: roundMoney(input.defaultAmount),
    type: input.type,
  });

  return toCategoryDTO(category);
}

export async function listCategories(
  userId: string,
  type?: TransactionType
): Promise<CategoryDTO[]> {
  const filter: { userId: mongoose.Types.ObjectId; type?: TransactionType } = {
    userId: new mongoose.Types.ObjectId(userId),
  };
  if (type) {
    filter.type = type;
  }

  const categories = await Category.find(filter).sort({ type: 1, name: 1 });
  return categories.map(toCategoryDTO);
}

export async function updateCategory(
  userId: string,
  categoryId: string,
  input: UpdateCategoryInput
): Promise<CategoryDTO> {
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const category = await Category.findOne({
    _id: categoryId,
    userId: userObjectId,
  });

  if (!category) {
    throw new AppError('Category not found.', 404, 'CATEGORY_NOT_FOUND');
  }

  const nextName = input.name ?? category.name;
  const nextType = input.type ?? category.type;

  const duplicate = await Category.findOne({
    _id: { $ne: category._id },
    userId: userObjectId,
    type: nextType,
    name: nextName,
  })
    .collation({ locale: 'en', strength: 2 })
    .lean();

  if (duplicate) {
    throw new AppError(
      `A ${nextType === 'CREDIT' ? 'Credit' : 'Debit'} category named "${nextName}" already exists.`,
      409,
      'CATEGORY_EXISTS'
    );
  }

  category.name = nextName;
  category.type = nextType;
  if (input.defaultAmount !== undefined) {
    category.defaultAmount = roundMoney(input.defaultAmount);
  }

  await category.save();
  // Note: Historical transactions intentionally retain their own categoryNameSnapshot and amount.
  return toCategoryDTO(category);
}

export async function deleteCategory(userId: string, categoryId: string): Promise<void> {
  const deleted = await Category.findOneAndDelete({
    _id: categoryId,
    userId: new mongoose.Types.ObjectId(userId),
  });

  if (!deleted) {
    throw new AppError('Category not found.', 404, 'CATEGORY_NOT_FOUND');
  }
  // Historical transactions remain intact with their saved categoryNameSnapshot.
}
