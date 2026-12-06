import { z } from 'zod';

export const createAssetSchema = z.object({
    symbol: z.string()
        .trim()
        .min(1)
        .max(30)
        .transform(value => value.toUpperCase()),

    exchange: z.string()
        .trim()
        .min(1)
        .max(20)
        .default('NSE'),

    timezone: z.string()
        .trim()
        .min(1)
        .default('Asia/Kolkata'),
});

export type CreateAssetInput = z.infer<typeof createAssetSchema>;