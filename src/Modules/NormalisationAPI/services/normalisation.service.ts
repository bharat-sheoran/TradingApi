import { db } from '../../../Shared/Database/prisma.js';
import { AppError } from '../../../Shared/Errors/AppError.js';
import { decimalString, mean } from '../../../Shared/Utils/decimal.js';
import { dateKey, minutesFromOpen, parseDateOnly } from '../../../Shared/Utils/date.js';
import type { CandleInput, NormalisationRequest } from '../interfaces/normalisation.interface.js';

type RawPoint = { tf: string; candle: CandleInput; ts: Date; sessionDate: string; sessionNo: number; sessionOpen: Date };

export async function importCompletedWeek(symbol: string, input: NormalisationRequest) {
    const weekFrom = parseDateOnly(input.week.week_from, 'week.week_from');
    const weekTo = parseDateOnly(input.week.week_to, 'week.week_to');

    return db.transaction(async (tx) => {
        const asset = await tx.orm.public.Asset
            .where({ symbol })
            .first();

        if (!asset) throw new AppError(`Asset ${symbol} was not found`, 404, 'ASSET_NOT_FOUND');

        const sessions = await tx.orm.public.TradingSession
            .where((s) => s.exchange.eq(asset.exchange))
            .where((s) => s.sessionDate.gte(input.week.week_from))
            .where((s) => s.sessionDate.lte(input.week.week_to))
            .orderBy((s) => s.sessionDate.asc())
            .all();

        if (!sessions.length) throw new AppError('Trading sessions for this week have not been seeded', 422, 'SESSIONS_MISSING');

        const sessionMap = new Map(
            sessions.map((s, i) => [
                s.sessionDate,
                { session: s, no: i + 1 }
            ])
        );

        const previousWeek = await tx.orm.public.Week
            .where((w) => w.assetId.eq(asset.id))
            .where((w) => w.isComplete.eq(true))
            .where((w) => w.weekTo.lt(dateKey(weekFrom)))
            .orderBy((w) => w.weekTo.desc())
            .limit(1)
            .first();

        if (!previousWeek) throw new AppError('Previous completed week is missing; import weeks chronologically', 409, 'PREVIOUS_WEEK_MISSING');


        const selectedSpecs = await tx.orm.public.NormSpec
            .where((s) => s.id.in(input.normalization.spec_ids))
            .all();
        if (selectedSpecs.length !== input.normalization.spec_ids.length)
            throw new AppError('One or more normalization spec IDs do not exist', 422, 'SPEC_NOT_FOUND');

        const priorSessions = await tx.orm.public.TradingSession
            .where((s) => s.exchange.eq(asset.exchange))
            .where((s) => s.sessionDate.gte(previousWeek.firstSessionDate))
            .where((s) => s.sessionDate.lte(previousWeek.lastSessionDate))
            .orderBy((s) => s.sessionDate.asc())
            .all();

        if (!priorSessions.length)
            throw new AppError('Previous week session records are missing', 422, 'PREVIOUS_SESSIONS_MISSING');

        await tx.orm.public.Week.upsert({
            create: {
                assetId: asset.id,
                weekFrom: dateKey(weekFrom),
                weekTo: dateKey(weekTo),
                firstSessionDate: sessions[0]!.sessionDate,
                lastSessionDate: sessions[sessions.length - 1]!.sessionDate,
                tradingDays: sessions.length,
                isShortened: sessions.length < 5,
                isComplete: false,
                priorWeekId: previousWeek.id,
                anchorDate: null,
                anchorPrice: null,
                prevWeekHigh: null,
                prevWeekLow: null,
                prevWeekMidpoint: null,

            },
            update: {},
            conflictOn: {
                assetId: asset.id,
                weekFrom: dateKey(weekFrom)
            }
        });

        await tx.orm.public.WeeklyImport.upsert({
            create: {
                assetId: asset.id,
                weekFrom: dateKey(weekFrom),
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
                weekFrom: dateKey(weekFrom)
            },
        });


        const points: RawPoint[] = [];
        const importedBars: Record<string, number> = {};

        for (const [tf, candles] of Object.entries(input.timeframes)) {
            const sorted = [...candles]
                .sort((a, b) =>
                    a.timestamp.localeCompare(b.timestamp)
                );

            importedBars[tf] = sorted.length;
            if (tf === '1D' && sorted.some(c => c.indicators?.atr_14 == null)) { // TODO: Important distinction: This checks that ATR14 exists, not that it is a valid positive number. We should eventually validate that as well.
                throw new AppError('Every 1D candle must include atr14 for the next week’s normalization', 422, 'DAILY_ATR_REQUIRED');
            }
            for (const candle of sorted) {
                const ts = new Date(candle.timestamp);
                
                const sessionInfo = sessionMap.get(candle.session_date);

                if (!sessionInfo)
                    throw new AppError(`No TradingSession found for ${candle.session_date}`, 422, 'SESSION_NOT_FOUND');
                if (
                    tf !== '1D' &&
                    (
                        ts < sessionInfo.session.sessionOpen ||
                        ts > sessionInfo.session.sessionClose
                    )
                ) {
                    throw new AppError(`Candle ${candle.timestamp} falls outside the configured trading session`, 422, 'CANDLE_OUTSIDE_SESSION');
                }
                points.push(
                    {
                        tf: tf,
                        candle: candle,
                        ts: ts,
                        sessionDate: sessionInfo.session.sessionDate,
                        sessionNo: sessionInfo.no,
                        sessionOpen: sessionInfo.session.sessionOpen
                    }
                );
            }
        }

        for (const p of points) {
            const barCreate = {
                assetId: asset.id,
                tf: p.tf,
                ts: p.ts,
                sessionDate: p.sessionDate,
                o: decimalString(p.candle.open, 'open', 4),
                h: decimalString(p.candle.high, 'high', 4),
                l: decimalString(p.candle.low, 'low', 4),
                c: decimalString(p.candle.close, 'close', 4),
                v: p.candle.volume == null ? null : BigInt(p.candle.volume),
                buyVolume: p.candle.buy_volume == null ? null : decimalString(p.candle.buy_volume, 'buy_volume', 4),
            };

            await tx.orm.public.Bar.upsert({
                create: barCreate,
                update: { sessionDate: barCreate.sessionDate, o: barCreate.o, h: barCreate.h, l: barCreate.l, c: barCreate.c, v: barCreate.v, buyVolume: barCreate.buyVolume },
                conflictOn: { assetId: asset.id, tf: p.tf, ts: p.ts },
            });

            if (p.tf === '1D' && p.candle.indicators?.atr_14 != null) {
                for (const spec of selectedSpecs.filter(s => s.atrTf === '1D' && s.atrPeriod === 14)) {
                    await tx.orm.public.AtrValue.upsert({
                        create: { assetId: asset.id, tf: '1D', period: 14, method: spec.atrMethod, ts: p.ts, value: decimalString(p.candle.indicators.atr_14, 'atr14', 6) },
                        update: { value: decimalString(p.candle.indicators.atr_14, 'atr14', 6) },
                        conflictOn: { assetId: asset.id, tf: '1D', period: 14, method: spec.atrMethod, ts: p.ts },
                    });
                }
            }
        }

        // TODO: Add Batching update for DB

        const previousDaily = await tx.orm.public.Bar
            .where((b) => b.assetId.eq(asset.id))
            .where((b) => b.tf.eq('1D'))
            .where((b) => b.sessionDate.gte(previousWeek.firstSessionDate))
            .where((b) => b.sessionDate.lte(previousWeek.lastSessionDate))
            .all();

        const previousDailyDates = new Set(
            previousDaily.map(b => b.sessionDate)
        );

        if (
            previousDailyDates.size !== priorSessions.length ||
            priorSessions.some(s => !previousDailyDates.has(s.sessionDate))
        ) {
            throw new AppError(
                'Previous week daily bars incomplete',
                422,
                'PREVIOUS_DAILY_BARS_INCOMPLETE'
            );
        }
        const previousHigh = Math.max(...previousDaily.map(b => Number(b.h)));
        const previousLow = Math.min(...previousDaily.map(b => Number(b.l)));
        const previousMid = (previousHigh + previousLow) / 2;
        const finalPriorSession = priorSessions[priorSessions.length - 1];

        if (!finalPriorSession) {
            throw new AppError(
                'Previous week session records are missing',
                422,
                'PREVIOUS_SESSIONS_MISSING'
            );
        }

        const finalPriorBar = previousDaily.find(
            b =>
                b.sessionDate === finalPriorSession.sessionDate
        );

        if (!finalPriorBar)
            throw new AppError('Previous week final session close is missing', 422, 'ANCHOR_MISSING');

        const anchorPrice = Number(finalPriorBar.c);

        const week = await tx.orm.public.Week.upsert({
            create: {
                assetId: asset.id,
                weekFrom: dateKey(weekFrom),
                weekTo: dateKey(weekTo),
                firstSessionDate: sessions[0]!.sessionDate,
                lastSessionDate: sessions[sessions.length - 1]!.sessionDate,
                tradingDays: sessions.length,
                isShortened: sessions.length < 5,
                isComplete: false,
                priorWeekId: previousWeek.id,
                anchorDate: finalPriorSession.sessionDate,
                anchorPrice: decimalString(anchorPrice, 'anchorPrice', 4),
                prevWeekHigh: decimalString(previousHigh, 'previousHigh', 4),
                prevWeekLow: decimalString(previousLow, 'previousLow', 4),
                prevWeekMidpoint: decimalString(previousMid, 'previousMid', 4),
            },
            update: {
                weekTo: dateKey(weekTo),
                firstSessionDate: sessions[0]!.sessionDate,
                lastSessionDate: sessions[sessions.length - 1]!.sessionDate,
                tradingDays: sessions.length,
                isShortened: sessions.length < 5,
                isComplete: false,
                priorWeekId: previousWeek.id,
                anchorDate: finalPriorSession.sessionDate,
                anchorPrice: decimalString(anchorPrice, 'anchorPrice', 4),
                prevWeekHigh: decimalString(previousHigh, 'previousHigh', 4),
                prevWeekLow: decimalString(previousLow, 'previousLow', 4),
                prevWeekMidpoint: decimalString(previousMid, 'previousMid', 4),
            },
            conflictOn: {
                assetId: asset.id,
                weekFrom: dateKey(weekFrom)
            },
        });

        const normalizedCounts: Record<string, number> = {};
        const weeklyAtr: Record<number, number> = {};

        const allAtr = await tx.orm.public.AtrValue
            .where((a) => a.assetId.eq(asset.id))
            .where((a) => a.tf.eq('1D'))
            .where((a) => a.period.eq(14))
            .where((a) => a.ts.gte(previousDaily[0]!.ts))
            .where((a) => a.ts.lte(previousDaily[previousDaily.length - 1]!.ts))
            .all();

        for (const spec of selectedSpecs) {
            if (spec.atrTf !== '1D' || spec.atrPeriod !== 14)
                throw new AppError(`Spec ${spec.id}: importer currently requires 1D ATR14`, 422, 'UNSUPPORTED_ATR_SPEC');

            const expectedAtrTimestamps = new Set(
                previousDaily.map(b => b.ts.getTime())
            );

            const atrRows = allAtr.filter(
                a =>
                    a.tf === spec.atrTf &&
                    a.period === spec.atrPeriod &&
                    a.method === spec.atrMethod &&
                    expectedAtrTimestamps.has(a.ts.getTime())
            );

            if (atrRows.length !== priorSessions.length)
                throw new AppError(`Spec ${spec.id}: expected ${priorSessions.length} ATR observations, found ${atrRows.length}`, 422, 'ATR_OBSERVATIONS_INCOMPLETE');

            const atr = mean(atrRows.map(a => Number(a.value)));
            if (!(atr > 0))
                throw new AppError(`Spec ${spec.id}: weekly ATR must be positive`, 422, 'INVALID_ATR');
            weeklyAtr[spec.id] = atr;

            if (atrRows.some(a => !Number.isFinite(Number(a.value)))) {
                throw new AppError(
                    `Spec ${spec.id}: invalid ATR observation`,
                    422,
                    'INVALID_ATR'
                );
            }

            await tx.orm.public.WeekNormParam.upsert({
                create: {
                    weekId: week.id,
                    specId: spec.id,
                    atrSourceWeekId: previousWeek.id,
                    atrValue: decimalString(atr, 'weeklyATR', 6),
                    atrObservationCount: atrRows.length,
                    atrExpectedCount: priorSessions.length,
                    prevHighNorm: decimalString((previousHigh - anchorPrice) / atr, 'prevHighNorm'),
                    prevLowNorm: decimalString((previousLow - anchorPrice) / atr, 'prevLowNorm'),
                    prevMidNorm: decimalString((previousMid - anchorPrice) / atr, 'prevMidNorm'),
                },
                update: {
                    atrSourceWeekId: previousWeek.id,
                    atrValue: decimalString(atr, 'weeklyATR', 6),
                    atrObservationCount: atrRows.length,
                    atrExpectedCount: priorSessions.length,
                    prevHighNorm: decimalString((previousHigh - anchorPrice) / atr, 'prevHighNorm'),
                    prevLowNorm: decimalString((previousLow - anchorPrice) / atr, 'prevLowNorm'),
                    prevMidNorm: decimalString((previousMid - anchorPrice) / atr, 'prevMidNorm'),
                },
                conflictOn: { weekId: week.id, specId: spec.id },
            });

            for (const tf of Object.keys(input.timeframes)) {
                const candles = points
                    .filter(p => p.tf === tf)
                    .sort(
                        (a, b) => a.ts.getTime() - b.ts.getTime()
                    );

                await tx.orm.public.NormPoint
                    .where({ weekId: week.id, specId: spec.id, tf })
                    .deleteAll();

                const normRows = candles.map((p, idx) => {
                    const norm = (price: number) =>
                        decimalString((price - anchorPrice) / atr, 'normalizedPrice');
                    return {
                        weekId: week.id,
                        specId: spec.id,
                        tf: tf,
                        idx: idx,
                        ts: p.ts,
                        sessionDate: p.sessionDate,
                        sessionNo: p.sessionNo,
                        tm: minutesFromOpen(p.ts, p.sessionOpen),
                        o: norm(p.candle.open),
                        h: norm(p.candle.high),
                        l: norm(p.candle.low),
                        c: norm(p.candle.close),
                        v: p.candle.volume == null ? null : BigInt(p.candle.volume),
                        buyVolume: p.candle.buy_volume == null ? null : decimalString(p.candle.buy_volume, 'buy_volume', 4),
                    };
                });

                if (normRows.length)
                    await tx.orm.public.NormPoint.createAll(normRows);

                normalizedCounts[`${spec.id}:${tf}`] = normRows.length;

                if (!candles.length) {
                    normalizedCounts[`${spec.id}:${tf}`] = 0;

                    await tx.orm.public.WeekFeature
                        .where({ weekId: week.id, specId: spec.id, tf })
                        .deleteAll();

                    await tx.orm.public.WeekLevelEvent
                        .where({ weekId: week.id, specId: spec.id, tf })
                        .deleteAll();

                    continue;
                }

                const highValues = candles.map(
                    p => (p.candle.high - anchorPrice) / atr
                );
                const lowValues = candles.map(
                    p => (p.candle.low - anchorPrice) / atr
                );
                const maxUp = Math.max(...highValues);
                const maxDown = Math.min(...lowValues);

                const highIndex = highValues.indexOf(maxUp);
                const lowIndex = lowValues.indexOf(maxDown);

                const first = candles[0];
                const last = candles[candles.length - 1];

                const monday = candles.filter(
                    p => new Date(`${p.sessionDate}T00:00:00.000Z`).getUTCDay() === 1
                );

                const mondayDir = monday.length
                    ? Math.sign(
                        monday[monday.length - 1]!.candle.close - monday[0]!.candle.open
                    )
                    : null;


                await tx.orm.public.WeekFeature.upsert({
                    create: {
                        weekId: week.id,
                        specId: spec.id,
                        tf: tf,
                        maxUp: decimalString(maxUp, 'maxUp'),
                        maxDown: decimalString(maxDown, 'maxDown'),
                        closeReturn: decimalString((last!.candle.close - first!.candle.open) / atr, 'closeReturn'),
                        highTs: candles[highIndex]!.ts,
                        lowTs: candles[lowIndex]!.ts,
                        highSessionDate: candles[highIndex]!.sessionDate,
                        lowSessionDate: candles[lowIndex]!.sessionDate,
                        mondayDir: mondayDir,
                    },
                    update: {
                        maxUp: decimalString(maxUp, 'maxUp'),
                        maxDown: decimalString(maxDown, 'maxDown'),
                        closeReturn: decimalString((last!.candle.close - first!.candle.open) / atr, 'closeReturn'),
                        highTs: candles[highIndex]!.ts,
                        lowTs: candles[lowIndex]!.ts,
                        highSessionDate: candles[highIndex]!.sessionDate,
                        lowSessionDate: candles[lowIndex]!.sessionDate,
                        mondayDir: mondayDir,
                    },
                    conflictOn: { weekId: week.id, specId: spec.id, tf },
                });

                await tx.orm.public.WeekLevelEvent
                    .where({ weekId: week.id, specId: spec.id, tf })
                    .deleteAll();

                for (const level of spec.levelMultiples.map(Number)) {
                    const touched = candles.filter(
                        p =>
                            (p.candle.low - anchorPrice) / atr <= level &&
                            (p.candle.high - anchorPrice) / atr >= level
                    );

                    if (!touched.length) continue;

                    await tx.orm.public.WeekLevelEvent.create({
                        weekId: week.id,
                        specId: spec.id,
                        tf: tf,
                        direction: level < 0 ? 'DOWN' : level > 0 ? 'UP' : 'ZERO',
                        levelMultiple: decimalString(level, 'levelMultiple', 4),
                        firstTouchTs: touched[0]!.ts,
                        lastTouchTs: touched[touched.length - 1]!.ts,
                        touchCount: touched.length,
                    });
                }
            }
        }

        await tx.orm.public.Week
            .whereUnique({ assetId: asset.id, weekFrom: dateKey(weekFrom) })
            .update({ isComplete: true });

        await tx.orm.public.WeeklyImport
            .whereUnique({ assetId: asset.id, weekFrom: dateKey(weekFrom) })
            .update({
                status: 'COMPLETED', completedAt: new Date(), timeframeCounts: importedBars, errors: null,
            });

        return {
            asset: symbol,
            weekFrom: input.week.week_from,
            weekId: week.id.toString(),
            anchorPrice: anchorPrice,
            weeklyAtr: weeklyAtr,
            importedBars: importedBars,
            normalizedPoints: normalizedCounts
        };
    }, { isolationLevel: 'Serializable', timeout: 120_000 });
}
