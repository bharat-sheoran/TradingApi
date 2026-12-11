import type { Request, Response, NextFunction } from 'express';
import { getNormalizedHourlyCandles } from '../services/normalizedHourlyCandles.service.js';

export async function getNormalizedHourlyCandlesController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const specId = req.query.spec_id !== undefined
            ? Number(req.query.spec_id)
            : undefined;

        if (
            specId !== undefined &&
            (!Number.isInteger(specId) || specId <= 0)
        ) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_SPEC_ID',
                    message: 'spec_id must be a positive integer'
                }
            });
        }

        const data = await getNormalizedHourlyCandles({
            specId
        });

        return res.status(200).json({
            success: true,
            count: data.length,
            data
        });

    } catch (error) {
        next(error);
    }
}