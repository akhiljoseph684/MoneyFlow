import { ApiSuccessResponse } from '../types/api';
import { AuthPayload, LoginRequest, RegisterRequest, User } from '../types/auth';
import { api, performRefresh } from './api';

export async function registerApi(payload: RegisterRequest): Promise<AuthPayload> {
  const res = await api.post<ApiSuccessResponse<AuthPayload>>('/auth/register', payload);
  return res.data.data;
}

export async function loginApi(payload: LoginRequest): Promise<AuthPayload> {
  const res = await api.post<ApiSuccessResponse<AuthPayload>>('/auth/login', payload);
  return res.data.data;
}

export async function logoutApi(): Promise<void> {
  await api.post('/auth/logout');
}

export async function getMeApi(): Promise<User> {
  const res = await api.get<ApiSuccessResponse<{ user: User }>>('/auth/me');
  return res.data.data.user;
}

export { performRefresh as refreshSessionApi };
