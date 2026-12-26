import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { ApiSuccessResponse } from '../types/api';
import { AuthPayload } from '../types/auth';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Separate axios instance without interceptors for refresh calls
const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

interface AuthBridge {
  getAccessToken: () => string | null;
  onTokenRefreshed: (payload: AuthPayload) => void;
  onAuthFailure: () => void;
}

let authBridge: AuthBridge | null = null;
let inflightRefresh: Promise<AuthPayload | null> | null = null;

export function configureApiAuth(bridge: AuthBridge): void {
  authBridge = bridge;
}

/**
 * Single-flight refresh token request so concurrent 401s (or React StrictMode double mounts)
 * share one HTTP call and never trigger refresh-token rotation collisions.
 */
export async function performRefresh(): Promise<AuthPayload | null> {
  if (!inflightRefresh) {
    inflightRefresh = refreshClient
      .post<ApiSuccessResponse<AuthPayload>>('/auth/refresh')
      .then((res) => {
        const payload = res.data.data;
        authBridge?.onTokenRefreshed(payload);
        return payload;
      })
      .catch(() => {
        authBridge?.onAuthFailure();
        return null;
      })
      .finally(() => {
        inflightRefresh = null;
      });
  }
  return inflightRefresh;
}

const SKIP_REFRESH_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/logout'];

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

api.interceptors.request.use((config) => {
  const token = authBridge?.getAccessToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableConfig | undefined;
    const status = error.response?.status;
    const url = originalRequest?.url ?? '';

    const shouldSkip = SKIP_REFRESH_PATHS.some((path) => url.includes(path));

    if (status === 401 && originalRequest && !originalRequest._retry && !shouldSkip) {
      originalRequest._retry = true;
      const refreshed = await performRefresh();

      if (refreshed?.accessToken) {
        originalRequest.headers = originalRequest.headers ?? {};
        originalRequest.headers.Authorization = `Bearer ${refreshed.accessToken}`;
        return api(originalRequest);
      }
    }

    return Promise.reject(error);
  }
);
