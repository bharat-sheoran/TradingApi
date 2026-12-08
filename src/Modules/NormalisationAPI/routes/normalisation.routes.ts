import { Router } from 'express';
import { importWeekController, initializeFirstWeekController } from '../Controllers/normalisation.controller.js';

const router = Router();
router.put('/assets/:symbol/weeks/:weekFrom', importWeekController);
router.put(
    '/assets/:symbol/weeks/:weekFrom/initialize',
    initializeFirstWeekController
);
export default router;
