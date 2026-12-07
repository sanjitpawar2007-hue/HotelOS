import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { apiEnv } from './config/env.js';
import { createApiRouter } from './routes/apiRouter.js';
import { ApiError } from './services/errors.js';
import type { SmartServeStore } from './services/storeTypes.js';

export function createApp(store: SmartServeStore) {
  const app = express();

  app.use(
    cors({
      origin: apiEnv.FRONTEND_ORIGIN.split(',').map((s) => s.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/v1', createApiRouter(store));

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({
        error: { code: err.code, message: err.message, details: err.details },
      });
      return;
    }

    const message = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({
      error: { code: 'INTERNAL_ERROR', message },
    });
  });

  return app;
}
