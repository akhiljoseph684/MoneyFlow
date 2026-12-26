export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthPayload {
  user: User;
  accessToken: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}
