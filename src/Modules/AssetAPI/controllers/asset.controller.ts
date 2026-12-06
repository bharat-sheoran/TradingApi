import type { Request, Response, NextFunction } from 'express';

import {
    createAssetSchema,
} from '../validation/asset.schema.js';

import {
    createAsset,
    getAssets,
    getAssetBySymbol,
} from '../services/asset.service.js';

export async function createAssetController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const parsed = createAssetSchema.safeParse(req.body);

        if (!parsed.success) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    issues: parsed.error.issues,
                },
            });
        }

        const asset = await createAsset(parsed.data);

        return res.status(201).json({
            success: true,
            data: asset,
        });
    } catch (error) {
        next(error);
    }
}

export async function getAssetsController(
    _req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const assets = await getAssets();

        return res.status(200).json({
            success: true,
            data: assets,
        });
    } catch (error) {
        next(error);
    }
}

export async function getAssetBySymbolController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const asset = await getAssetBySymbol(req.params.symbol as string);

        return res.status(200).json({
            success: true,
            data: asset,
        });
    } catch (error) {
        next(error);
    }
}