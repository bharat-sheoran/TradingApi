import { z } from 'zod';

const dateOnlySchema = z.string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .refine((value) => {
        const date = new Date(`${value}T00:00:00.000Z`);
        return !Number.isNaN(date.getTime()) &&
            date.toISOString().slice(0, 10) === value;
    }, 'Invalid calendar date');

const sessionSchema = z.object({
    session_date: dateOnlySchema,

    session_open: z.string().datetime({ offset: true }),

    session_close: z.string().datetime({ offset: true }),

    session_type: z.string()
        .trim()
        .min(1)
        .max(30)
        .default('REGULAR'),
}).superRefine((session, ctx) => {
    if (
        new Date(session.session_close).getTime() <=
        new Date(session.session_open).getTime()
    ) {
        ctx.addIssue({
            code: 'custom',
            path: ['session_close'],
            message: 'Session close must be after session open',
        });
    }
});

export const seedTradingSessionsSchema = z.object({
    exchange: z.string()
        .trim()
        .min(1)
        .max(20)
        .transform(value => value.toUpperCase()),

    sessions: z.array(sessionSchema)
        .min(1)
        .max(1000),
}).superRefine((input, ctx) => {
    const dates = input.sessions.map(session => session.session_date);
    const uniqueDates = new Set(dates);

    if (uniqueDates.size !== dates.length) {
        ctx.addIssue({
            code: 'custom',
            path: ['sessions'],
            message: 'Duplicate session_date values are not allowed',
        });
    }
});

export const getTradingSessionsSchema = z.object({
    exchange: z.string()
        .trim()
        .min(1)
        .max(20)
        .transform(value => value.toUpperCase()),
});

export const getTradingSessionsRangeSchema = z.object({
    exchange: z.string()
        .trim()
        .min(1)
        .max(20)
        .transform(value => value.toUpperCase()),

    from: dateOnlySchema,

    to: dateOnlySchema,
}).refine(
    input => input.from <= input.to,
    {
        path: ['to'],
        message: '`to` must be on or after `from`',
    }
);

export type SeedTradingSessionsInput =
    z.infer<typeof seedTradingSessionsSchema>;

export type TradingSessionInput =
    z.infer<typeof sessionSchema>;