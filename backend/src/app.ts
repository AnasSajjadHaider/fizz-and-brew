import express from 'express';
import cors from 'cors';
import path from 'path';
import apiRouter from './routes/api.js';

export const app = express();

app.use(cors());
app.use(express.json());

// Serve uploaded static assets from backend/uploads
app.use('/uploads', express.static(path.resolve(process.cwd(), 'backend/uploads')));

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
  console.error('API Error:', err.message || err);
  if (!res.headersSent) {
    res.status(500).json({ error: err.message || 'Internal Server Error' });
  }
});
