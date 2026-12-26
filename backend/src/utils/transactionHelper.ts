import mongoose, { ClientSession } from 'mongoose';

const userLocks = new Map<string, Promise<unknown>>();
let warnedStandaloneFallback = false;

/**
 * Serializes operations per user within a single Node process.
 * Used only as a fallback when MongoDB runs as a standalone instance without replica-set transactions.
 */
async function withUserMutex<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = userLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  userLocks.set(key, chained);

  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (userLocks.get(key) === chained) {
      userLocks.delete(key);
    }
  }
}

function isUnsupportedTransactionError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: number; message?: string };
  return (
    e.code === 20 ||
    (typeof e.message === 'string' &&
      e.message.includes('Transaction numbers are only allowed on a replica set member or mongos'))
  );
}

/**
 * Executes `work` inside a MongoDB ACID transaction when supported (Atlas / replica set / mongos).
 * If connected to a standalone MongoDB server during local dev, falls back to a per-user mutex
 * so balance integrity checks still execute safely and sequentially.
 */
export async function runWithUserTransaction<T>(
  userId: string,
  work: (session: ClientSession | undefined) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (err) {
    if (isUnsupportedTransactionError(err)) {
      if (!warnedStandaloneFallback) {
        warnedStandaloneFallback = true;
        console.warn(
          '[DB] Standalone MongoDB detected (no replica set). Falling back to per-user lock for balance operations. Use a replica set or MongoDB Atlas in production for native transactions.'
        );
      }
      return withUserMutex(userId, () => work(undefined));
    }
    throw err;
  } finally {
    await session.endSession();
  }
}
