import { db } from '../../../Shared/Database/prisma.js';

interface Filters {
    specId?: number | undefined;
}

function getTimeLabel(timestamp: Date): string {
    return new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    }).format(timestamp);
}

export async function getNormalizedHourlyCandles(filters: Filters) {
    let query = db.orm.public.NormPoint
        .where((p) => p.tf.eq('1H'));

    if (filters.specId !== undefined) {
        query = query.where(
            (p) => p.specId.eq(filters.specId!)
        );
    }

    const points = await query
        .orderBy((p) => p.ts.asc())
        .all();

    const weeks = new Map<string, {
        week_id: string;
        spec_id: number;
        timeframe: string;
        candles: Array<{
            index: number;
            session_date: string;
            session_no: number;
            time_from_open: number;
            time_label: string;
            timestamp: string;
            open: string;
            high: string;
            low: string;
            close: string;
            volume: string | null;
            buy_volume: string | null;
        }>;
    }>();

    for (const p of points) {
        const weekId = p.weekId.toString();

        // Separate groups for different specs within the same week.
        const key = `${weekId}:${p.specId}`;

        if (!weeks.has(key)) {
            weeks.set(key, {
                week_id: weekId,
                spec_id: p.specId,
                timeframe: p.tf,
                candles: []
            });
        }

        weeks.get(key)!.candles.push({
            index: p.idx,
            session_date: p.sessionDate,
            session_no: p.sessionNo,
            time_from_open: p.tm,
            time_label: getTimeLabel(p.ts),
            timestamp: p.ts.toISOString(),
            open: p.o.toString(),
            high: p.h.toString(),
            low: p.l.toString(),
            close: p.c.toString(),
            volume: p.v?.toString() ?? null,
            buy_volume: p.buyVolume?.toString() ?? null
        });
    }

    return Array.from(weeks.values());
}