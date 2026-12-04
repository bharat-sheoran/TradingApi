import { Router } from 'express';
import { importWeekController } from '../Controllers/normalisation.controller.js';

const router = Router();
router.put('/assets/:symbol/weeks/:weekFrom', importWeekController);
export default router;
