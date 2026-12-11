import { Router } from 'express';
import { importWeekController, initializeFirstWeekController } from '../Controllers/normalisation.controller.js';
import { getNormalisedHighLowsController } from '../Controllers/normalisedHighLow.controller.js';
import { getWeeklyExtremeDaysController } from '../Controllers/weeklyExtremeDays.controller.js';
import { getNormalizedHourlyCandlesController } from '../Controllers/normalizedHourlyCandles.controller.js';

const router = Router();
router.put('/assets/:symbol/weeks/:weekFrom', importWeekController);
router.put(
    '/assets/:symbol/weeks/:weekFrom/initialize',
    initializeFirstWeekController
);
router.get(
    '/normalized-highs-lows',
    getNormalisedHighLowsController
);
router.get(
    '/weekly-extreme-days',
    getWeeklyExtremeDaysController
);
router.get(
    '/normalized-hourly-candles',
    getNormalizedHourlyCandlesController
);
export default router;
