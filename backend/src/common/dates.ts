import { BadRequestException } from '@nestjs/common';

export const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;
export const DATE_ONLY_MESSAGE = 'must be a date in YYYY-MM-DD format';

/** Parse `YYYY-MM-DD` to a UTC midnight Date (for `@db.Date` columns). Rejects impossible dates like 2026-02-31. */
export function parseDateOnly(value: string, field = 'date'): Date {
  if (!DATE_ONLY_RE.test(value)) throw new BadRequestException(`${field} ${DATE_ONLY_MESSAGE}`);
  const d = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException(`${field} is not a valid calendar date`);
  }
  return d;
}

export function todayUtc(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function toDateOnly(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}
