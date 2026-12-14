import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';

import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import noteRoutes from './routes/noteRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, cb) {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        /^http:\/\/localhost:\d+$/.test(origin) ||
        /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)
      ) {
        cb(null, true);
      } else {
        cb(new Error('CORS origin blocked'));
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts. Please wait a few minutes and try again.' },
});

async function ensureDb(_req, res, next) {
  try {
    await connectDB();
    return next();
  } catch (err) {
    console.error('Database connection error:', err.message);
    return res.status(503).json({ message: 'Database connection unavailable.' });
  }
}

app.get('/api/health', async (_req, res) => {
  try {
    if (process.env.MONGO_URI && mongoose.connection.readyState !== 1) {
      await Promise.race([
        connectDB(),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    }
  } catch {
    // Report degraded DB status cleanly
  }

  res.json({
    ok: true,
    dbConnected: mongoose.connection.readyState === 1,
    database: mongoose.connection.name || null,
  });
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth', ensureDb, authRoutes);
app.use('/api/notes', ensureDb, noteRoutes);

const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath) && !process.env.VERCEL) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    return res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  const status = err.status || (err.name === 'ValidationError' ? 400 : 500);
  const message = err.message || 'An unexpected server error occurred.';
  if (status >= 500) {
    console.error(err);
  }
  res.status(status).json({ message });
});

export default app;
