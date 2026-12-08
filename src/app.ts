import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import normalizationRouter from './Modules/NormalisationAPI/routes/normalisation.routes.js';
import assetRouter from './Modules/AssetAPI/routes/asset.routes.js';
import tradingSessionRoutes from './Modules/TradingSessionAPI/routes/tradingSession.routes.js';
import { ErrorHandler } from './Shared/Errors/errorHandler.js';

const app = express();

app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use((req: Request, _res: Response, next: NextFunction) => {
  console.log(`[REQUEST] ${req.method} ${req.originalUrl}`);
  next();
});

app.get('/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

app.use('/api/v1/market-data', normalizationRouter);
app.use('/api/v1/assets', assetRouter);
app.use('/api/v1/sessions', tradingSessionRoutes);

app.use(ErrorHandler);

export default app;