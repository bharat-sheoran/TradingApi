import { db } from '../../../Shared/Database/prisma.js';

interface Filters {
    minMaxUp?: number | undefined;
    maxMaxUp?: number | undefined;
    minMaxDown?: number | undefined;
    maxMaxDown?: number | undefined;
}

const DAYS = [
    'Sunday',
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday'
];

function getDay(date: string | null): string | null {
    if (!date) return null;

    const [year, month, day] = date.split('-').map(Number);

    const utcDate = new Date(Date.UTC(year!, month! - 1, day!));

    return DAYS[utcDate.getUTCDay()]!;
}

export async function getWeeklyExtremeDays(filters: Filters) {
    let query = db.orm.public.WeekFeature;

    if (filters.minMaxUp !== undefined) {
        query = query.where(
            f => f.maxUp.gt(String(filters.minMaxUp!))
        );
    }

    if (filters.maxMaxUp !== undefined) {
        query = query.where(
            f => f.maxUp.lt(String(filters.maxMaxUp!))
        );
    }

    if (filters.minMaxDown !== undefined) {
        query = query.where(
            f => f.maxDown.gt(String(filters.minMaxDown!))
        );
    }

    if (filters.maxMaxDown !== undefined) {
        query = query.where(
            f => f.maxDown.lt(String(filters.maxMaxDown!))
        );
    }

    const features = await query.all();

    return features.map(f => ({
        week_id: f.weekId.toString(),
        high: getDay(f.highSessionDate),
        low: getDay(f.lowSessionDate)
    }));
}