export type TransactionType = 'CREDIT' | 'DEBIT';

export interface AuthUserDTO {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AccessTokenPayload {
  sub: string;
  email: string;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  type: 'refresh';
}
