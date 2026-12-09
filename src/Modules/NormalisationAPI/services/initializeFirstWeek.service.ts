import { db } from '../../../prisma/db.js';
import { AppError } from '../../../Shared/Errors/AppError.js';
import { dateKey, parseDateOnly } from '../../../Shared/Utils/date.js';
import { decimalString } from '../../../Shared/Utils/decimal.js';
import type { FirstWeekRequest } from '../interfaces/normalisation.interface.js';

export async function initializeFirstWeek(
    symbol: string,
    input: FirstWeekRequest
) {
    const weekFrom = parseDateOnly(input.week.week_from, 'week.week_from');
    const weekTo = parseDateOnly(input.week.week_to, 'week.week_to');

    return db.transaction(async (tx) => {
        // 1. Find asset
        const asset = await tx.orm.public.Asset
            .where({ symbol })
            .first();

        if (!asset)
            throw new AppError(`Asset ${symbol} was not found`, 404, 'ASSET_NOT_FOUND');

        // 2. Ensure this is the asset's first week.
        // Retrying the same week is allowed.

        const requestedWeekFrom = dateKey(weekFrom);

        const anotherWeekExists = await tx.orm.public.Week
            .where((w) => w.assetId.eq(asset.id))
            .where((w) => w.weekFrom.neq(requestedWeekFrom))
            .first();

        if (anotherWeekExists) {
            throw new AppError(
                'First week can only be initialized when no other week exists for this asset',
                409,
                'FIRST_WEEK_ALREADY_EXISTS'
            );
        }

        // 3. Load exchange-level trading sessions
        const sessions = await tx.orm.public.TradingSession
            .where((s) => s.exchange.eq(asset.exchange))
            .where((s) => s.sessionDate.gte(input.week.week_from))
            .where((s) => s.sessionDate.lte(input.week.week_to))
            .orderBy((s) => s.sessionDate.asc())
            .all();

        if (!sessions.length) {
            throw new AppError(
                'Trading sessions for this week have not been seeded',
                422,
                'SESSIONS_MISSING'
            );
        }

        const sessionMap = new Map(
            sessions.map((session) => [session.sessionDate, session])
        );

        // 4. Validate selected normalization specs
        const selectedSpecs = await tx.orm.public.NormSpec
            .where((s) => s.id.in(input.normalization.spec_ids))
            .all();

        if (selectedSpecs.length !== input.normalization.spec_ids.length) {
            throw new AppError(
                'One or more normalization spec IDs do not exist',
                422,
                'SPEC_NOT_FOUND'
            );
        }

        for (const spec of selectedSpecs) {
            if (spec.atrTf !== '1D' || spec.atrPeriod !== 14) {
                throw new AppError(
                    `Spec ${spec.id}: importer currently requires 1D ATR14`,
                    422,
                    'UNSUPPORTED_ATR_SPEC'
                );
            }
        }

        // 5. Daily candles and ATR14 are mandatory for the next week's import
        const dailyCandles = input.timeframes['1D'];

        if (!dailyCandles?.length) {
            throw new AppError(
                'First-week data must include daily candles',
                422,
                'DAILY_CANDLES_REQUIRED'
            );
        }

        if (dailyCandles.some((candle) => candle.indicators?.atr_14 == null)) {
            throw new AppError(
                'Every 1D candle must include atr14 for the next week’s normalization',
                422,
                'DAILY_ATR_REQUIRED'
            );
        }

        // Ensure every expected trading session has a daily candle
        const dailySessionDates = new Set(
            dailyCandles.map((candle) => candle.session_date)
        );

        if (
            dailySessionDates.size !== sessions.length ||
            sessions.some((session) => !dailySessionDates.has(session.sessionDate))
        ) {
            throw new AppError(
                'First-week daily candles must cover every seeded trading session',
                422,
                'DAILY_BARS_INCOMPLETE'
            );
        }

        // 6. Create the Week record first because WeeklyImport references it
        await tx.orm.public.Week.upsert({
            create: {
                assetId: asset.id,
                weekFrom: requestedWeekFrom,
                weekTo: dateKey(weekTo),
                firstSessionDate: sessions[0]!.sessionDate,
                lastSessionDate: sessions[sessions.length - 1]!.sessionDate,
                tradingDays: sessions.length,
                isShortened: sessions.length < 5,
                isComplete: false,
                priorWeekId: null,
                anchorDate: null,
                anchorPrice: null,
                prevWeekHigh: null,
                prevWeekLow: null,
                prevWeekMidpoint: null
            },
            update: {
                weekTo: dateKey(weekTo),
                firstSessionDate: sessions[0]!.sessionDate,
                lastSessionDate: sessions[sessions.length - 1]!.sessionDate,
                tradingDays: sessions.length,
                isShortened: sessions.length < 5,
                isComplete: false,
                priorWeekId: null,
                anchorDate: null,
                anchorPrice: null,
                prevWeekHigh: null,
                prevWeekLow: null,
                prevWeekMidpoint: null
            },
            conflictOn: {
                assetId: asset.id,
                weekFrom: requestedWeekFrom
            }
        });

        // 7. Mark weekly import as processing
        await tx.orm.public.WeeklyImport.upsert({
            create: {
                assetId: asset.id,
                weekFrom: requestedWeekFrom,
                status: 'PROCESSING',
                receivedAt: new Date(),
                timeframeCounts: {}
            },
            update: {
                status: 'PROCESSING',
                completedAt: null,
                errors: null
            },
            conflictOn: {
                assetId: asset.id,
                weekFrom: requestedWeekFrom
            }
        });

        // 8. Import raw bars and ATR14
        const importedBars: Record<string, number> = {};

        for (const [tf, candles] of Object.entries(input.timeframes)) {
            const sorted = [...candles].sort(
                (a, b) => a.timestamp.localeCompare(b.timestamp)
            );

            importedBars[tf] = sorted.length;

            for (const candle of sorted) {
                const ts = new Date(candle.timestamp);
                const sessionInfo = sessionMap.get(candle.session_date);

                if (!sessionInfo) {
                    throw new AppError(
                        `No TradingSession found for ${candle.session_date}`,
                        422,
                        'SESSION_NOT_FOUND'
                    );
                }

                if (
                    tf !== '1D' &&
                    (
                        ts < sessionInfo.sessionOpen ||
                        ts > sessionInfo.sessionClose
                    )
                ) {
                    throw new AppError(
                        `Candle ${candle.timestamp} falls outside the configured trading session`,
                        422,
                        'CANDLE_OUTSIDE_SESSION'
                    );
                }

                const barCreate = {
                    assetId: asset.id,
                    tf,
                    ts,
                    sessionDate: sessionInfo.sessionDate,
                    o: decimalString(candle.open, 'open', 4),
                    h: decimalString(candle.high, 'high', 4),
                    l: decimalString(candle.low, 'low', 4),
                    c: decimalString(candle.close, 'close', 4),
                    v: candle.volume == null ? null : BigInt(candle.volume),
                    buyVolume:
                        candle.buy_volume == null
                            ? null
                            : decimalString(candle.buy_volume, 'buy_volume', 4)
                };

                await tx.orm.public.Bar.upsert({
                    create: barCreate,
                    update: {
                        sessionDate: barCreate.sessionDate,
                        o: barCreate.o,
                        h: barCreate.h,
                        l: barCreate.l,
                        c: barCreate.c,
                        v: barCreate.v,
                        buyVolume: barCreate.buyVolume
                    },
                    conflictOn: {
                        assetId: asset.id,
                        tf,
                        ts
                    }
                });

                // Store source-provided daily ATR14 for every selected spec method
                if (tf === '1D' && candle.indicators?.atr_14 != null) {
                    for (const spec of selectedSpecs) {
                        const atrValue = decimalString(
                            candle.indicators.atr_14,
                            'atr14',
                            6
                        );

                        await tx.orm.public.AtrValue.upsert({
                            create: {
                                assetId: asset.id,
                                tf: '1D',
                                period: 14,
                                method: spec.atrMethod,
                                ts,
                                value: atrValue
                            },
                            update: {
                                value: atrValue
                            },
                            conflictOn: {
                                assetId: asset.id,
                                tf: '1D',
                                period: 14,
                                method: spec.atrMethod,
                                ts
                            }
                        });
                    }
                }
            }
        }

        // 9. Create the first completed Week.
        // No previous-week anchor or normalization values exist yet.
        const week = await tx.orm.public.Week.upsert({
            create: {
                assetId: asset.id,
                weekFrom: requestedWeekFrom,
                weekTo: dateKey(weekTo),
                firstSessionDate: sessions[0]!.sessionDate,
                lastSessionDate: sessions[sessions.length - 1]!.sessionDate,
                tradingDays: sessions.length,
                isShortened: sessions.length < 5,
                isComplete: true,
                priorWeekId: null,
                anchorDate: null,
                anchorPrice: null,
                prevWeekHigh: null,
                prevWeekLow: null,
                prevWeekMidpoint: null
            },
            update: {
                weekTo: dateKey(weekTo),
                firstSessionDate: sessions[0]!.sessionDate,
                lastSessionDate: sessions[sessions.length - 1]!.sessionDate,
                tradingDays: sessions.length,
                isShortened: sessions.length < 5,
                isComplete: true,
                priorWeekId: null,
                anchorDate: null,
                anchorPrice: null,
                prevWeekHigh: null,
                prevWeekLow: null,
                prevWeekMidpoint: null
            },
            conflictOn: {
                assetId: asset.id,
                weekFrom: requestedWeekFrom
            }
        });

        // 10. Mark import as completed
        await tx.orm.public.WeeklyImport
            .whereUnique({
                assetId: asset.id,
                weekFrom: requestedWeekFrom
            })
            .update({
                status: 'COMPLETED',
                completedAt: new Date(),
                timeframeCounts: importedBars,
                errors: null
            });

        return {
            asset: symbol,
            weekFrom: input.week.week_from,
            weekTo: input.week.week_to,
            weekId: week.id.toString(),
            initialized: true,
            importedBars
        };
    }, {
        isolationLevel: 'Serializable',
        timeout: 120_000
    });
}