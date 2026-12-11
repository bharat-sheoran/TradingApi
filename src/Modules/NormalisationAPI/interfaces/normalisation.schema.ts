import { z } from 'zod';

export const candleSchema = z.object({
  timestamp: z.string().datetime({ offset: true }),
  session_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  open: z.number().finite().positive(),
  high: z.number().finite().positive(),
  low: z.number().finite().positive(),
  close: z.number().finite().positive(),
  volume: z.union([z.string(), z.number().int().nonnegative()]).nullable().optional(),
  buy_volume: z.number().finite().nonnegative().nullable().optional(),
  indicators: z.object({
    atr_14: z.number().positive()
  }).optional()
}).superRefine((c, ctx) => {
  // if (c.high < Math.max(c.open, c.close, c.low)) ctx.addIssue({ code: 'custom', message: 'high must be >= open, close, and low' });
  // if (c.low > Math.min(c.open, c.close, c.high)) ctx.addIssue({ code: 'custom', message: 'low must be <= open, close, and high' });
  if (c.buy_volume != null && c.volume != null && c.buy_volume > Number(c.volume)) ctx.addIssue({ code: 'custom', message: 'buy_volume cannot exceed volume' });
});

export const normalisationRequestSchema = z.object({
  week: z.object({
    week_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    week_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    is_complete: z.literal(true)
  }),
  normalization: z.object({ spec_ids: z.array(z.number().int().positive()).min(1).max(20) }),
  timeframes: z.record(z.string().min(1).max(10), z.array(candleSchema).min(1)),
})
  .superRefine((body, ctx) => {
    if (body.week.week_from > body.week.week_to)
      ctx.addIssue(
        {
          code: 'custom',
          path: ['week', 'week_to'],
          message: 'week_to must not precede week_from'
        }
      );

    if (new Set(body.normalization.spec_ids).size !== body.normalization.spec_ids.length)
      ctx.addIssue({ code: 'custom', path: ['normalization', 'spec_ids'], message: 'spec_ids must be unique' });

    for (const [tf, rows] of Object.entries(body.timeframes)) {
      const seen = new Set<string>();
      for (const row of rows) {
        const day = row.session_date;
        if (day < body.week.week_from || day > body.week.week_to)
          ctx.addIssue({ code: 'custom', path: ['timeframes', tf], message: `${row.timestamp} is outside the requested week` });

        if (seen.has(row.timestamp)) ctx.addIssue({ code: 'custom', path: ['timeframes', tf], message: `Duplicate timestamp ${row.timestamp}` });
        seen.add(row.timestamp);
      }
    }
  });

export const firstWeekRequestSchema = z.object({
  week: z.object({
    week_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    week_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    is_complete: z.literal(true),
  }),

  // Retained because ATR values are stored for each selected spec's method.
  // This route does not generate normalized data.
  normalization: z.object({
    spec_ids: z.array(z.number().int().positive()).min(1).max(20),
  }),

  timeframes: z.record(
    z.string().min(1).max(10),
    z.array(candleSchema).min(1)
  ),
}).superRefine((body, ctx) => {
  if (body.week.week_from > body.week.week_to) {
    ctx.addIssue({
      code: 'custom',
      path: ['week', 'week_to'],
      message: 'week_to must not precede week_from',
    });
  }

  if (new Set(body.normalization.spec_ids).size !== body.normalization.spec_ids.length) {
    ctx.addIssue({
      code: 'custom',
      path: ['normalization', 'spec_ids'],
      message: 'spec_ids must be unique',
    });
  }

  for (const [tf, rows] of Object.entries(body.timeframes)) {
    const seen = new Set<string>();

    for (const row of rows) {
      if (
        row.session_date < body.week.week_from ||
        row.session_date > body.week.week_to
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['timeframes', tf],
          message: `${row.timestamp} is outside the requested week`,
        });
      }

      if (seen.has(row.timestamp)) {
        ctx.addIssue({
          code: 'custom',
          path: ['timeframes', tf],
          message: `Duplicate timestamp ${row.timestamp}`,
        });
      }

      seen.add(row.timestamp);
    }
  }

  const dailycandleSchemas = body.timeframes['1D'];

  if (dailycandleSchemas?.some(c => c.indicators?.atr_14 == null)) {
    ctx.addIssue({
      code: 'custom',
      path: ['timeframes', '1D'],
      message: 'Every 1D candleSchema must include atr14',
    });
  }
});
