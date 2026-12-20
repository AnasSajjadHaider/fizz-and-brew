import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import apiRouter from './routes/api.js';

const uploadsDir = path.resolve(__dirname, '../uploads');
const hasExplicitCors = Boolean(process.env.CORS_ORIGIN?.trim());
const allowedOrigins = hasExplicitCors
  ? process.env.CORS_ORIGIN!.split(',').map((o) => o.trim()).filter(Boolean)
  : ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:5173'];

const corsOriginCheck = (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
  if (!origin || allowedOrigins.includes(origin)) {
    callback(null, true);
    return;
  }
  if (!hasExplicitCors && (origin.endsWith('.vercel.app') || origin.endsWith('.tmp.now'))) {
    callback(null, true);
    return;
  }
  callback(null, false);
};

export const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(cors({ origin: corsOriginCheck, credentials: true }));
app.use('/api/admin/backup/restore', express.json({ limit: '4mb' }));
app.use(express.json());

// Serve uploaded static assets from backend/uploads regardless of cwd
app.use('/uploads', express.static(uploadsDir));

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    service: 'Fizz & Brew POS Backend API',
    status: 'ONLINE',
    posAppUrl: 'http://localhost:3000',
    endpoints: {
      health: '/health',
      api: '/api',
      uploads: '/uploads',
    },
  });
});

// Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'Fizz & Brew API', timestamp: new Date().toISOString() });
});

// Mount API Router
app.use('/api', apiRouter);

// Global Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({ error: 'Request payload exceeds 4 MB limit' });
  }
  if (err?.name === 'MulterError' || err?.message === 'Only image files are allowed') {
    return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'Uploaded file is too large' : err.message });
  }
  console.error('API Error:', err);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Internal Server Error' });
  }
});
