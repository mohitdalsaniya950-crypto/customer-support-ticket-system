import mongoose from 'mongoose';

export default async function connectDB() {
  if (!process.env.MONGO_URI?.trim()) {
    throw new Error('MONGO_URI is missing. Set it in backend/.env before starting the API.');
  }
  await mongoose.connect(process.env.MONGO_URI);
  console.log('MongoDB connected');
}
