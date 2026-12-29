export type CsvCell = string | number | boolean | Date | null | undefined;

/**
 * RFC 4180 CSV. Text cells that start with = + - @ (or tab/CR) get a leading apostrophe so a
 * spreadsheet never evaluates them as a formula (CSV/formula injection).
 */
export function toCsv(rows: CsvCell[][]): string {
  const esc = (cell: CsvCell): string => {
    if (cell === null || cell === undefined) return '';
    let s = cell instanceof Date ? cell.toISOString() : String(cell);
    if (typeof cell === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n') + '\r\n';
}
