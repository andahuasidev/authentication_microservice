import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';

import { config } from './config';
import { prisma } from './config/database';
import { redis } from './config/redis';

import authRoutes      from './routes/auth.routes';
import appsRoutes      from './routes/apps.routes';
import tokenRoutes     from './routes/token.routes';
import wellKnownRoutes from './routes/wellKnown.routes';
import { generalLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';
import { seedAdmin } from './scripts/seedAdmin';

const app = express();

// ─── Security & parsing ───────────────────────────────────────────────────────
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(morgan(config.env === 'production' ? 'combined' : 'dev'));
app.use(generalLimiter);

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/.well-known', wellKnownRoutes);
app.use('/v1/auth',     authRoutes);
app.use('/v1/apps',     appsRoutes);
app.use('/v1/token',    tokenRoutes);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', version: '1.0.0' });
});

// ─── Error handler (must be last) ────────────────────────────────────────────
app.use(errorHandler);

// ─── Bootstrap ────────────────────────────────────────────────────────────────
async function bootstrap(): Promise<void> {
  await redis.connect();
  await prisma.$connect();
  await seedAdmin();

  app.listen(config.port, () => {
    console.log(`[Auth Service] Running on port ${config.port} (${config.env})`);
    console.log(`[Auth Service] JWKS → http://localhost:${config.port}/.well-known/jwks.json`);
  });
}

bootstrap().catch((err) => {
  console.error('[Auth Service] Failed to start:', err);
  process.exit(1);
});

export default app;
