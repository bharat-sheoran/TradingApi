import type { Request, Response, NextFunction } from 'express';
import { firstWeekRequestSchema, normalisationRequestSchema } from '../interfaces/normalisation.schema.js';
import { importCompletedWeek } from '../services/normalisation.service.js';
import { AppError } from '../../../Shared/Errors/AppError.js';
import { initializeFirstWeek } from '../services/initializeFirstWeek.service.js';

export async function importWeekController(req: Request, res: Response, next: NextFunction) {
  try {
    const symbol = String(req.params.symbol ?? '')
      .trim()
      .toUpperCase();

    if (!symbol)
      throw new AppError('Asset symbol is required', 400, "BAD_REQUEST");

    const parsed = normalisationRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(422).json({ success: false, error: { code: 'VALIDATION_ERROR', issues: parsed.error.issues } });
      return;
    }
    if (req.params.weekFrom !== parsed.data.week.week_from) {
      throw new AppError('Route weekFrom must match body week.week_from', 422, 'WEEK_MISMATCH');
    }

    const result = await importCompletedWeek(symbol, parsed.data);
    res.status(200).json({ success: true, data: result });

  } catch (error) { next(error); }
}

export async function initializeFirstWeekController(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const symbol = String(req.params.symbol ?? '')
      .trim()
      .toUpperCase();

    if (!symbol) {
      throw new AppError('Asset symbol is required', 400, 'BAD_REQUEST');
    }

    const parsed = firstWeekRequestSchema.safeParse(req.body);

    if (!parsed.success) {
      res.status(422).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          issues: parsed.error.issues,
        },
      });
      return;
    }

    if (req.params.weekFrom !== parsed.data.week.week_from) {
      throw new AppError(
        'Route weekFrom must match body week.week_from',
        422,
        'WEEK_MISMATCH'
      );
    }

    const result = await initializeFirstWeek(symbol, parsed.data);

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
