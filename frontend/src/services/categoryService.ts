import { ApiSuccessResponse } from '../types/api';
import { Category, CategoryInput, TransactionType } from '../types/category';
import { api } from './api';

export async function getCategoriesApi(type?: TransactionType): Promise<Category[]> {
  const res = await api.get<ApiSuccessResponse<{ categories: Category[] }>>('/categories', {
    params: type ? { type } : undefined,
  });
  return res.data.data.categories;
}

export async function createCategoryApi(payload: CategoryInput): Promise<Category> {
  const res = await api.post<ApiSuccessResponse<{ category: Category }>>('/categories', payload);
  return res.data.data.category;
}

export async function updateCategoryApi(
  id: string,
  payload: Partial<CategoryInput>
): Promise<Category> {
  const res = await api.put<ApiSuccessResponse<{ category: Category }>>(
    `/categories/${id}`,
    payload
  );
  return res.data.data.category;
}

export async function deleteCategoryApi(id: string): Promise<void> {
  await api.delete(`/categories/${id}`);
}
