import { Response } from "express";
import { env } from "../config/env";

export const REFRESH_COOKIE_NAME = "pmm_refresh_token";

const cookieBaseOptions = {
  httpOnly: true,
  secure: env.isProduction,
  sameSite: env.isProduction ? ("none" as const) : ("lax" as const),
  path: "/api/auth",
  ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
};

export function setRefreshTokenCookie(res: Response, token: string): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...cookieBaseOptions,
    maxAge: env.refreshTokenExpiryMs,
  });
}

export function clearRefreshTokenCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, cookieBaseOptions);
}
