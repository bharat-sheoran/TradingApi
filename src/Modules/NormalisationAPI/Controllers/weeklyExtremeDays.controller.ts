import type { Request, Response, NextFunction } from 'express';
import { getWeeklyExtremeDays } from '../services/weeklyExtremeDays.service.js';

export async function getWeeklyExtremeDaysController(
    req: Request,
    res: Response,
    next: NextFunction
) {
    try {
        const parseFilter = (value: unknown, name: string) => {
            if (value === undefined) return undefined;

            const parsed = Number(value);

            if (!Number.isFinite(parsed)) {
                throw new Error(`${name} must be a valid number`);
            }

            return parsed;
        };

        const filters = {
            minMaxUp: parseFilter(req.query.min_max_up, 'min_max_up'),
            maxMaxUp: parseFilter(req.query.max_max_up, 'max_max_up'),
            minMaxDown: parseFilter(req.query.min_max_down, 'min_max_down'),
            maxMaxDown: parseFilter(req.query.max_max_down, 'max_max_down')
        };

        const data = await getWeeklyExtremeDays(filters);

        return res.status(200).json({
            success: true,
            count: data.length,
            data
        });

    } catch (error) {
        if (error instanceof Error && error.message.includes('must be a valid number')) {
            return res.status(400).json({
                success: false,
                error: {
                    code: 'INVALID_FILTER',
                    message: error.message
                }
            });
        }

        next(error);
    }
}