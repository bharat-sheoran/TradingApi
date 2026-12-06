import { Router } from 'express';

import {
    createAssetController,
    getAssetsController,
    getAssetBySymbolController,
} from '../controllers/asset.controller.js';

const router = Router();

router.post('/', createAssetController);
router.get('/', getAssetsController);
router.get('/:symbol', getAssetBySymbolController);

export default router;