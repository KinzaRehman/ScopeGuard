import mongoose from 'mongoose';
import { env } from './env.js';

let connected = false;

export function isMongoConnected() {
  return connected && mongoose.connection.readyState === 1;
}

export async function connectDb() {
  if (!env.mongodbUri) {
    console.log('Demo mode: MONGODB_URI is not set, using in-memory seeded data.');
    return null;
  }
  try {
    await mongoose.connect(env.mongodbUri);
    connected = true;
    console.log('Connected to MongoDB.');
    return mongoose.connection;
  } catch (err) {
    connected = false;
    console.log(
      'Demo mode: MongoDB connection failed, using in-memory seeded data. Reason:',
      err.message,
    );
    return null;
  }
}

export async function disconnectDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  connected = false;
}

export default { connectDb, disconnectDb, isMongoConnected };
