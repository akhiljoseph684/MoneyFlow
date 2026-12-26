import { Request, Response } from 'express';
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  rotateRefreshToken,
} from '../services/auth.service';
import { AppError } from '../utils/AppError';
import { sendSuccess } from '../utils/apiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import {
  clearRefreshTokenCookie,
  REFRESH_COOKIE_NAME,
  setRefreshTokenCookie,
} from '../utils/cookies';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { user, accessToken, refreshToken } = await registerUser(req.body);
  setRefreshTokenCookie(res, refreshToken);
  sendSuccess(res, { user, accessToken }, 'Account created successfully.', 201);
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { user, accessToken, refreshToken } = await loginUser(req.body);
  setRefreshTokenCookie(res, refreshToken);
  sendSuccess(res, { user, accessToken }, 'Logged in successfully.');
});

export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  try {
    const { user, accessToken, refreshToken } = await rotateRefreshToken(incomingToken);
    setRefreshTokenCookie(res, refreshToken);
    sendSuccess(res, { user, accessToken }, 'Token refreshed.');
  } catch (err) {
    clearRefreshTokenCookie(res);
    throw err;
  }
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  const incomingToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  await logoutUser(incomingToken);
  clearRefreshTokenCookie(res);
  sendSuccess(res, null, 'Logged out successfully.');
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
  }
  const user = await getCurrentUser(req.user.id);
  sendSuccess(res, { user }, 'User profile retrieved.');
});
