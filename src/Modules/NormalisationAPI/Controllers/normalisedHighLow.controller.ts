import type { Request, Response, NextFunction } from 'express';
import { getNormalisedHighLows } from '../services/normalisedHighLow.service.js';

export async function getNormalisedHighLowsController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const data = await getNormalisedHighLows();

        return res.status(200).json({
            success: true,
            count: data.length,
            data
        });
    } catch (error) {
        next(error);
    }
}