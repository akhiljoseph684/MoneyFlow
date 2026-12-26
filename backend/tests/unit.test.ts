import { describe, expect, it } from 'vitest';
import { buildDateRangeFilter } from '../src/utils/dateRange';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../src/utils/jwt';
import { fromPaise, roundMoney, toPaise } from '../src/utils/money';
import { registerSchema, loginSchema } from '../src/validators/auth.validator';
import { createCategorySchema, updateCategorySchema } from '../src/validators/category.validator';
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
} from '../src/validators/transaction.validator';

describe('Money arithmetic utilities', () => {
  it('avoids IEEE-754 floating-point drift using integer paise', () => {
    expect(fromPaise(toPaise(0.1) + toPaise(0.2))).toBe(0.3);
    expect(roundMoney(17000.456)).toBe(17000.46);
    expect(fromPaise(toPaise(17000) + toPaise(5000) - toPaise(2000) - toPaise(3000))).toBe(17000);
  });
});

describe('Date range filter builder', () => {
  it('returns null for all time', () => {
    expect(buildDateRangeFilter({ dateFilter: 'all' })).toBeNull();
  });

  it('builds exact IST-aligned boundaries for custom range', () => {
    const range = buildDateRangeFilter({
      dateFilter: 'custom',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
      tzOffset: -330, // IST UTC+05:30
    });
    expect(range).not.toBeNull();
    // 2026-12-01 00:00:00.000 IST === 2026-11-30T18:30:00.000Z
    expect(range?.$gte?.toISOString()).toBe('2026-11-30T18:30:00.000Z');
    // 2026-12-01 23:59:59.999 IST === 2026-12-01T18:29:59.999Z
    expect(range?.$lte?.toISOString()).toBe('2026-12-01T18:29:59.999Z');
  });

  it('builds ranges for today, yesterday, last7days, last30days, thisMonth', () => {
    for (const preset of ['today', 'yesterday', 'last7days', 'last30days', 'thisMonth'] as const) {
      const range = buildDateRangeFilter({ dateFilter: preset, tzOffset: -330 });
      expect(range?.$gte).toBeInstanceOf(Date);
      expect(range?.$lte).toBeInstanceOf(Date);
      expect(range!.$gte!.getTime()).toBeLessThan(range!.$lte!.getTime());
    }
  });

  it('rejects reversed or empty custom date ranges', () => {
    expect(() => buildDateRangeFilter({ dateFilter: 'custom' })).toThrow();
    expect(() =>
      buildDateRangeFilter({
        dateFilter: 'custom',
        startDate: '2026-12-20',
        endDate: '2026-12-10',
      })
    ).toThrow();
    expect(() =>
      buildDateRangeFilter({
        dateFilter: 'custom',
        startDate: '2026-02-31',
      })
    ).toThrow();
  });
});

describe('JWT & hashing utilities', () => {
  it('signs and verifies access tokens with type isolation', () => {
    const token = signAccessToken('507f1f77bcf86cd799439011', 'user@example.com');
    const decoded = verifyAccessToken(token);
    expect(decoded.sub).toBe('507f1f77bcf86cd799439011');
    expect(decoded.email).toBe('user@example.com');
    expect(decoded.type).toBe('access');
    expect(() => verifyRefreshToken(token)).toThrow();
  });

  it('signs unique 120-day refresh tokens and hashes deterministically', () => {
    const first = signRefreshToken('507f1f77bcf86cd799439011');
    const second = signRefreshToken('507f1f77bcf86cd799439011');

    expect(first.token).not.toBe(second.token);
    expect(hashToken(first.token)).toBe(hashToken(first.token));
    expect(hashToken(first.token)).not.toBe(hashToken(second.token));
    expect(hashToken(first.token)).toHaveLength(64);

    const daysUntilExpiry = (first.expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    expect(daysUntilExpiry).toBeGreaterThan(119.9);
    expect(daysUntilExpiry).toBeLessThanOrEqual(120.1);

    const decoded = verifyRefreshToken(first.token);
    expect(decoded.type).toBe('refresh');
    expect(() => verifyAccessToken(first.token)).toThrow();
  });
});

describe('Zod validation schemas', () => {
  it('validates registration and login payloads', () => {
    expect(
      registerSchema.safeParse({
        name: 'Akhil Kumar',
        email: 'AKHIL@Example.com ',
        password: 'Password1',
        confirmPassword: 'Password1',
      }).success
    ).toBe(true);

    expect(
      registerSchema.safeParse({
        name: 'Akhil',
        email: 'akhil@example.com',
        password: 'Password1',
        confirmPassword: 'Password2',
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        name: 'Akhil',
        email: 'akhil@example.com',
        password: 'short',
        confirmPassword: 'short',
      }).success
    ).toBe(false);

    expect(loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'bad-email', password: 'x' }).success).toBe(false);
  });

  it('validates category amounts and types', () => {
    expect(
      createCategorySchema.safeParse({ name: 'Salary', defaultAmount: 17000, type: 'CREDIT' })
        .success
    ).toBe(true);
    expect(
      createCategorySchema.safeParse({ name: 'Bad', defaultAmount: 0, type: 'CREDIT' }).success
    ).toBe(false);
    expect(
      createCategorySchema.safeParse({ name: 'Bad', defaultAmount: -50, type: 'DEBIT' }).success
    ).toBe(false);
    expect(
      createCategorySchema.safeParse({ name: 'Bad', defaultAmount: 10.123, type: 'DEBIT' }).success
    ).toBe(false);
    expect(updateCategorySchema.safeParse({}).success).toBe(false);
    expect(updateCategorySchema.safeParse({ defaultAmount: 2500 }).success).toBe(true);
  });

  it('validates transaction creation and list queries', () => {
    expect(
      createTransactionSchema.safeParse({
        categoryId: '507f1f77bcf86cd799439011',
        type: 'CREDIT',
        amount: 17000,
        transactionDate: '2026-12-26T00:00:00.000Z',
      }).success
    ).toBe(true);

    expect(
      createTransactionSchema.safeParse({
        categoryId: 'invalid-id',
        type: 'CREDIT',
        amount: 100,
        transactionDate: '2026-12-26T00:00:00.000Z',
      }).success
    ).toBe(false);

    const parsedQuery = listTransactionsQuerySchema.parse({});
    expect(parsedQuery.page).toBe(1);
    expect(parsedQuery.limit).toBe(10);
    expect(parsedQuery.dateFilter).toBe('all');
  });
});
