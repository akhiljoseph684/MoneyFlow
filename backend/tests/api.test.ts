import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

// Configure required test environment before importing app
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/pmm-test-placeholder';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_key_that_is_at_least_32_characters_long';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_key_that_is_at_least_32_characters_long';
process.env.ACCESS_TOKEN_EXPIRY = '15m';
process.env.REFRESH_TOKEN_EXPIRY_DAYS = '120';
process.env.CORS_ORIGIN = 'http://localhost:5173';

import app from '../src/app';
import { Category } from '../src/models/Category';
import { RefreshToken } from '../src/models/RefreshToken';
import { Transaction } from '../src/models/Transaction';
import { User } from '../src/models/User';

let replSet: MongoMemoryReplSet;

beforeAll(async () => {
  replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  const uri = replSet.getUri();
  await mongoose.connect(uri);
  await Promise.all([
    User.syncIndexes(),
    Category.syncIndexes(),
    Transaction.syncIndexes(),
    RefreshToken.syncIndexes(),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Transaction.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
});

async function registerAndGetAuth(email: string, name = 'Test User') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name,
    email,
    password: 'Password123',
    confirmPassword: 'Password123',
  });
  expect(res.status).toBe(201);
  return {
    agent,
    accessToken: res.body.data.accessToken as string,
    user: res.body.data.user,
    setCookie: res.headers['set-cookie'] as string[],
  };
}

describe('Personal Money Management API', () => {
  it('handles health check', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('registers, prevents duplicate email, logs in, rotates refresh token, and logs out', async () => {
    const { agent, accessToken, setCookie } = await registerAndGetAuth('akhil@example.com', 'Akhil');

    // Refresh cookie should be HttpOnly and scoped to /api/auth
    expect(setCookie.some((c) => c.includes('pmm_refresh_token') && c.includes('HttpOnly'))).toBe(
      true
    );

    // Duplicate email rejected
    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Duplicate',
      email: 'akhil@example.com',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    expect(dupRes.status).toBe(409);

    // Initial balance is 0
    const summaryRes = await agent
      .get('/api/transactions/summary')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.balance).toBe(0);

    // /me works with valid access token
    const meRes = await agent.get('/api/auth/me').set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('akhil@example.com');

    // Refresh rotates cookie and returns new access token
    const oldCookie = setCookie[0].split(';')[0];
    const refreshRes = await agent.post('/api/auth/refresh');
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();

    // Reusing old rotated refresh token fails
    const reuseRes = await request(app).post('/api/auth/refresh').set('Cookie', oldCookie);
    expect(reuseRes.status).toBe(401);

    // Logout revokes current refresh token
    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    const afterLogoutRefresh = await agent.post('/api/auth/refresh');
    expect(afterLogoutRefresh.status).toBe(401);
  });

  it('enforces category CRUD, uniqueness, type rules, balance math, snapshots, and user isolation', async () => {
    const userA = await registerAndGetAuth('usera@example.com', 'User A');
    const userB = await registerAndGetAuth('userb@example.com', 'User B');

    // Create Credit & Debit categories for User A
    const salaryRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ name: 'Salary', defaultAmount: 17000, type: 'CREDIT' });
    expect(salaryRes.status).toBe(201);
    const salaryId = salaryRes.body.data.category.id;

    // Duplicate case-insensitive category rejected
    const dupCat = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ name: 'salary', defaultAmount: 1000, type: 'CREDIT' });
    expect(dupCat.status).toBe(409);

    const freelanceRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ name: 'Freelance', defaultAmount: 5000, type: 'CREDIT' });
    const freelanceId = freelanceRes.body.data.category.id;

    const foodRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ name: 'Food', defaultAmount: 2000, type: 'DEBIT' });
    const foodId = foodRes.body.data.category.id;

    const shoppingRes = await request(app)
      .post('/api/categories')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ name: 'Shopping', defaultAmount: 3000, type: 'DEBIT' });
    const shoppingId = shoppingRes.body.data.category.id;

    // User B cannot modify or use User A's category
    const crossUpdate = await request(app)
      .put(`/api/categories/${salaryId}`)
      .set('Authorization', `Bearer ${userB.accessToken}`)
      .send({ name: 'Hacked' });
    expect(crossUpdate.status).toBe(404);

    const crossTx = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userB.accessToken}`)
      .send({
        categoryId: salaryId,
        type: 'CREDIT',
        amount: 1000,
        transactionDate: new Date().toISOString(),
      });
    expect(crossTx.status).toBe(404);

    // Cannot use CREDIT category for DEBIT
    const mismatchRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({
        categoryId: salaryId,
        type: 'DEBIT',
        amount: 100,
        transactionDate: new Date().toISOString(),
      });
    expect(mismatchRes.status).toBe(400);

    // Cannot deduct when balance is 0
    const negRes = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({
        categoryId: foodId,
        type: 'DEBIT',
        amount: 500,
        transactionDate: new Date().toISOString(),
      });
    expect(negRes.status).toBe(400);
    expect(negRes.body.code).toBe('INSUFFICIENT_BALANCE');

    // Follow exact balance example from requirements
    const tx1 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({
        categoryId: salaryId,
        type: 'CREDIT',
        amount: 17000,
        description: 'Monthly salary',
        transactionDate: '2026-12-01T10:00:00.000Z',
      });
    expect(tx1.status).toBe(201);
    expect(tx1.body.data.summary.balance).toBe(17000);

    const tx2 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({
        categoryId: freelanceId,
        type: 'CREDIT',
        amount: 5000,
        transactionDate: '2026-12-05T10:00:00.000Z',
      });
    expect(tx2.body.data.summary.balance).toBe(22000);

    const tx3 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({
        categoryId: foodId,
        type: 'DEBIT',
        amount: 2000,
        transactionDate: '2026-12-10T10:00:00.000Z',
      });
    expect(tx3.body.data.summary.balance).toBe(20000);

    const tx4 = await request(app)
      .post('/api/transactions')
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({
        categoryId: shoppingId,
        type: 'DEBIT',
        amount: 3000,
        transactionDate: '2026-12-15T10:00:00.000Z',
      });
    expect(tx4.body.data.summary.balance).toBe(17000);

    // Updating Salary default amount & name must NOT alter historical transaction
    const updateCat = await request(app)
      .put(`/api/categories/${salaryId}`)
      .set('Authorization', `Bearer ${userA.accessToken}`)
      .send({ name: 'Primary Salary', defaultAmount: 25000 });
    expect(updateCat.status).toBe(200);

    const tx1Fetched = await request(app)
      .get(`/api/transactions/${tx1.body.data.transaction.id}`)
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(tx1Fetched.body.data.transaction.categoryName).toBe('Salary');
    expect(tx1Fetched.body.data.transaction.amount).toBe(17000);

    // Deleting a credit that would make balance negative is blocked
    const badDelete = await request(app)
      .delete(`/api/transactions/${tx1.body.data.transaction.id}`)
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(badDelete.status).toBe(400);
    expect(badDelete.body.code).toBe('NEGATIVE_BALANCE_NOT_ALLOWED');

    // Deleting a debit succeeds and restores balance
    const goodDelete = await request(app)
      .delete(`/api/transactions/${tx4.body.data.transaction.id}`)
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(goodDelete.status).toBe(200);
    expect(goodDelete.body.data.summary.balance).toBe(20000);

    // Server-side filters & pagination
    const listRes = await request(app)
      .get('/api/transactions?type=CREDIT&page=1&limit=1')
      .set('Authorization', `Bearer ${userA.accessToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.transactions).toHaveLength(1);
    expect(listRes.body.meta.totalItems).toBe(2);
    expect(listRes.body.meta.totalPages).toBe(2);
    expect(listRes.body.meta.hasNextPage).toBe(true);
  });
});
