import type { RequestHandler } from 'express';

import {
    seedTradingSessionsSchema,
    getTradingSessionsSchema,
    getTradingSessionsRangeSchema,
} from '../validation/tradingSession.schema.js';

import {
    seedTradingSessions,
    getTradingSessions,
    getTradingSessionsByRange,
} from '../services/tradingSession.service.js';


export const seedSessions: RequestHandler = async (req, res, next) => {
    try {
        const input = seedTradingSessionsSchema.parse(req.body);

        const result = await seedTradingSessions(input);

        res.status(200).json({
            success: true,
            message: 'Trading sessions seeded successfully',
            data: result,
        });

    } catch (error) {
        next(error);
    }
};


export const fetchSessions: RequestHandler = async (req, res, next) => {
    try {
        const { exchange } = getTradingSessionsSchema.parse(req.params);

        const sessions = await getTradingSessions(exchange);

        res.status(200).json({
            success: true,
            count: sessions.length,
            data: sessions,
        });

    } catch (error) {
        next(error);
    }
};


export const fetchSessionsByRange: RequestHandler = async (
    req,
    res,
    next
) => {
    try {
        const input = getTradingSessionsRangeSchema.parse({
            ...req.params,
            ...req.query,
        });

        const sessions = await getTradingSessionsByRange(
            input.exchange,
            input.from,
            input.to
        );

        res.status(200).json({
            success: true,
            exchange: input.exchange,
            range: {
                from: input.from,
                to: input.to,
            },
            count: sessions.length,
            data: sessions,
        });

    } catch (error) {
        next(error);
    }
};