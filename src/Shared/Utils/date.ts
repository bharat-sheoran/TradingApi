import { AppError } from '../Errors/AppError.js';

export function parseDateOnly(value: string, field: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AppError(`${field} must use YYYY-MM-DD`, 422, 'INVALID_DATE');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new AppError(`${field} is invalid`, 422, 'INVALID_DATE');
  return date;
}
export const dateKey = (value: Date) => value.toISOString().slice(0, 10);
export const minutesFromOpen = (ts: Date, open: Date) => Math.floor((ts.getTime() - open.getTime()) / 60000);
