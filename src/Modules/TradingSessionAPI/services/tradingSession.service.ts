import { db } from '../../../Shared/Database/prisma.js';
import { AppError } from '../../../Shared/Errors/AppError.js';

import type {
    SeedTradingSessionsInput,
} from '../validation/tradingSession.schema.js';


export async function seedTradingSessions(
    input: SeedTradingSessionsInput
) {
    return db.transaction(async (tx) => {

        // Confirm that the exchange is configured in Assets.
        const exchangeAsset = await tx.orm.public.Asset
            .where((asset) => asset.exchange.eq(input.exchange))
            .first();

        if (!exchangeAsset) {
            throw new AppError(
                `No assets are configured for exchange ${input.exchange}`,
                404,
                'EXCHANGE_NOT_FOUND'
            );
        }

        let inserted = 0;
        let updated = 0;

        for (const session of input.sessions) {

            const existing = await tx.orm.public.TradingSession
                .where({
                    exchange: input.exchange,
                    sessionDate: session.session_date,
                })
                .first();

            const sessionData = {
                exchange: input.exchange,
                sessionDate: session.session_date,
                sessionOpen: new Date(session.session_open),
                sessionClose: new Date(session.session_close),
                sessionType: session.session_type,
            };

            await tx.orm.public.TradingSession.upsert({
                create: sessionData,

                update: {
                    sessionOpen: sessionData.sessionOpen,
                    sessionClose: sessionData.sessionClose,
                    sessionType: sessionData.sessionType,
                },

                conflictOn: {
                    exchange: input.exchange,
                    sessionDate: session.session_date,
                },
            });

            if (existing) {
                updated++;
            } else {
                inserted++;
            }
        }

        return {
            exchange: input.exchange,
            total: input.sessions.length,
            inserted,
            updated,
        };

    }, {
        isolationLevel: 'Serializable',
        timeout: 120_000,
    });
}


export async function getTradingSessions(exchange: string) {

    const exchangeAsset = await db.orm.public.Asset
        .where((asset) => asset.exchange.eq(exchange))
        .first();

    if (!exchangeAsset) {
        throw new AppError(
            `No assets are configured for exchange ${exchange}`,
            404,
            'EXCHANGE_NOT_FOUND'
        );
    }

    return db.orm.public.TradingSession
        .where((session) => session.exchange.eq(exchange))
        .orderBy((session) => session.sessionDate.asc())
        .all();
}


export async function getTradingSessionsByRange(
    exchange: string,
    from: string,
    to: string
) {

    const exchangeAsset = await db.orm.public.Asset
        .where((asset) => asset.exchange.eq(exchange))
        .first();

    if (!exchangeAsset) {
        throw new AppError(
            `No assets are configured for exchange ${exchange}`,
            404,
            'EXCHANGE_NOT_FOUND'
        );
    }

    return db.orm.public.TradingSession
        .where((session) => session.exchange.eq(exchange))
        .where((session) => session.sessionDate.gte(from))
        .where((session) => session.sessionDate.lte(to))
        .orderBy((session) => session.sessionDate.asc())
        .all();
}