import mongoose from 'mongoose';

const cached = globalThis.__notesAppMongo || { conn: null, promise: null };
globalThis.__notesAppMongo = cached;

export async function connectDB() {
  if (mongoose.connection.readyState === 1 && cached.conn) {
    return cached.conn;
  }

  const uri = process.env.MONGO_URI;
  const dbName = process.env.MONGO_DB_NAME || 'notes_app';

  if (!uri) {
    throw new Error('MONGO_URI is missing in environment configuration.');
  }

  mongoose.set('strictQuery', true);

  if (mongoose.connection.readyState !== 2 || !cached.promise) {
    cached.promise = mongoose
      .connect(uri, {
        dbName,
        serverSelectionTimeoutMS: 10000,
        maxPoolSize: 5,
      })
      .then((m) => {
        console.log(`MongoDB connected (database: ${m.connection.name})`);
        return m;
      })
      .catch((err) => {
        cached.promise = null;
        cached.conn = null;
        throw err;
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
