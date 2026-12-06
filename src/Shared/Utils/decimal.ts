import { AppError } from '../Errors/AppError.js';

export function decimalString(value: number, field: string, scale = 8): string {
  if (!Number.isFinite(value)) throw new AppError(`${field} must be finite`, 422, 'INVALID_NUMBER');
  return value.toFixed(scale);
}

export function mean(values: number[]): number {
  if (!values.length) throw new AppError('Cannot average an empty collection', 422, "BAD_REQUEST");
  return values.reduce((a, b) => a + b, 0) / values.length;
}
