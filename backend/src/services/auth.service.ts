import bcrypt from 'bcrypt';
import { User, IUser } from '../models/User';
import { RefreshToken } from '../models/RefreshToken';
import { AuthUserDTO } from '../types/auth.types';
import { AppError } from '../utils/AppError';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

const BCRYPT_SALT_ROUNDS = 12;

export function toUserDTO(user: IUser): AuthUserDTO {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
  };
}

async function issueAuthTokens(user: IUser): Promise<{
  accessToken: string;
  refreshToken: string;
}> {
  const userId = user._id.toString();
  const accessToken = signAccessToken(userId, user.email);
  const { token: refreshToken, expiresAt } = signRefreshToken(userId);

  await RefreshToken.create({
    userId: user._id,
    hashedToken: hashToken(refreshToken),
    expiresAt,
  });

  return { accessToken, refreshToken };
}

export async function registerUser(input: RegisterInput): Promise<{
  user: AuthUserDTO;
  accessToken: string;
  refreshToken: string;
}> {
  const existing = await User.findOne({ email: input.email }).lean();
  if (existing) {
    throw new AppError(
      'An account with this email already exists.',
      409,
      'EMAIL_ALREADY_EXISTS'
    );
  }

  const hashedPassword = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  const user = await User.create({
    name: input.name,
    email: input.email,
    password: hashedPassword,
  });

  const tokens = await issueAuthTokens(user);

  return {
    user: toUserDTO(user),
    ...tokens,
  };
}

export async function loginUser(input: LoginInput): Promise<{
  user: AuthUserDTO;
  accessToken: string;
  refreshToken: string;
}> {
  const user = await User.findOne({ email: input.email }).select('+password');
  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const isPasswordMatch = await bcrypt.compare(input.password, user.password);
  if (!isPasswordMatch) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const tokens = await issueAuthTokens(user);

  return {
    user: toUserDTO(user),
    ...tokens,
  };
}

export async function rotateRefreshToken(rawRefreshToken: string | undefined): Promise<{
  user: AuthUserDTO;
  accessToken: string;
  refreshToken: string;
}> {
  if (!rawRefreshToken) {
    throw new AppError('Refresh token missing.', 401, 'REFRESH_TOKEN_MISSING');
  }

  let payload;
  try {
    payload = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError('Refresh token is invalid or expired.', 401, 'INVALID_REFRESH_TOKEN');
  }

  const hashed = hashToken(rawRefreshToken);

  // Atomically find and delete the presented refresh token to enforce single-use rotation
  const storedToken = await RefreshToken.findOneAndDelete({
    hashedToken: hashed,
    userId: payload.sub,
  });

  if (!storedToken || storedToken.expiresAt.getTime() <= Date.now()) {
    throw new AppError('Refresh token has been revoked or expired.', 401, 'INVALID_REFRESH_TOKEN');
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    throw new AppError('Account no longer exists.', 401, 'USER_NOT_FOUND');
  }

  const tokens = await issueAuthTokens(user);

  return {
    user: toUserDTO(user),
    ...tokens,
  };
}

export async function logoutUser(rawRefreshToken: string | undefined): Promise<void> {
  if (!rawRefreshToken) return;
  const hashed = hashToken(rawRefreshToken);
  await RefreshToken.deleteOne({ hashedToken: hashed });
}

export async function getCurrentUser(userId: string): Promise<AuthUserDTO> {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found.', 404, 'USER_NOT_FOUND');
  }
  return toUserDTO(user);
}
