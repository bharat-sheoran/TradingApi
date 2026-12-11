import { db } from '../../../Shared/Database/prisma.js';

export async function getNormalisedHighLows() {
    const features = await db.orm.public.WeekFeature.all();

    return features.map((feature) => ({
        maxUp: feature.maxUp?.toString() ?? null,
        maxDown: feature.maxDown?.toString() ?? null
    }));
}