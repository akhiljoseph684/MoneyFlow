import mongoose from 'mongoose';
import { env } from './env';

export async function connectDB(uri: string = env.MONGO_URI): Promise<void> {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err);
  });

  mongoose.connection.on('disconnected', () => {
    if (!env.isTest) {
      console.warn('MongoDB disconnected');
    }
  });

  await mongoose.connect(uri);

  if (!env.isTest) {
    console.log(`MongoDB connected: ${mongoose.connection.host}`);
  }
}

export async function disconnectDB(): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
