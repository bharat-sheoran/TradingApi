import { Router } from 'express';

import {
    seedSessions,
    fetchSessions,
    fetchSessionsByRange,
} from '../controllers/tradingSession.controller.js';

const router = Router();

router.post('/seed', seedSessions);

router.get('/:exchange/range', fetchSessionsByRange);

router.get('/:exchange', fetchSessions);

export default router;