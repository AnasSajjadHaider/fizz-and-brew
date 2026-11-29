import 'dotenv/config';
import { app } from './app.js';
import { startBackupScheduler } from './services/backup.service';

const PORT = process.env.PORT || 5000;

process.on('unhandledRejection', (reason) => {
  console.error('⚠️ Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('⚠️ Uncaught Exception:', err);
});

app.listen(PORT, () => {
  console.log(`☕ Fizz & Brew API Server listening on http://localhost:${PORT}`);
  startBackupScheduler();
});

