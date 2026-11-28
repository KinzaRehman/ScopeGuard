import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { isDevJwtSecret } from './config/auth.js';
import { initStore } from './store.js';
import healthRoutes from './routes/health.js';
import authRoutes from './routes/auth.js';
import auditRoutes from './routes/audit.js';
import contractRoutes from './routes/contracts.js';
import notesRoutes from './routes/notes.js';
import invoicesRoutes from './routes/invoices.js';
import flagsRoutes from './routes/flags.js';
import kpisRoutes from './routes/kpis.js';
import simulatorRoutes from './routes/simulator.js';
import reportsRoutes from './routes/reports.js';
import forecastsRoutes from './routes/forecasts.js';
import explainRoutes from './routes/explain.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  initStore();
  if (isDevJwtSecret()) {
    console.log('Auth warning: JWT_SECRET is not set, using a demo-only dev secret. Set JWT_SECRET before any real deployment.');
  }
  const app = express();
  // Credentials (the httpOnly auth cookie) must be allowed for the client origin.
  app.use(cors({ origin: [env.clientUrl, 'http://localhost:5173', 'http://localhost:3000'], credentials: true }));
  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/audit-log', auditRoutes);
  app.use('/api/contract', contractRoutes);
  app.use('/api/notes', notesRoutes);
  app.use('/api/invoices', invoicesRoutes);
  app.use('/api/flags', flagsRoutes);
  app.use('/api/kpis', kpisRoutes);
  app.use('/api/simulator', simulatorRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api/forecasts', forecastsRoutes);
  app.use('/api/explain', explainRoutes);

  // In production (Render single web service) serve the built client, if present.
  const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export default createApp;
