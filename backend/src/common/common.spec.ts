import { BadRequestException } from '@nestjs/common';
import { toCsv } from './csv';
import { parseDateOnly, todayUtc, toDateOnly } from './dates';
import { csvList } from './pagination';
import { hashPassword, verifyPassword } from './password';
import { escapeLike } from './search';
import { generateToken, hashToken } from './tokens';

describe('password hashing (scrypt)', () => {
  it('verifies the right password and rejects a wrong one', async () => {
    const hash = await hashPassword('Correct-Horse-9');
    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('Correct-Horse-9', hash)).toBe(true);
    expect(await verifyPassword('correct-horse-9', hash)).toBe(false);
  });
  it('salts every hash', async () => {
    expect(await hashPassword('Same-Password-1')).not.toBe(await hashPassword('Same-Password-1'));
  });
  it('rejects malformed stored hashes instead of throwing', async () => {
    expect(await verifyPassword('x', 'not-a-hash')).toBe(false);
  });
});

describe('tokens', () => {
  it('stores only a hash of the token', () => {
    const { token, hash } = generateToken();
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(hash).toBe(hashToken(token));
    expect(hash).not.toContain(token);
  });
  it('is unique', () => {
    expect(generateToken().token).not.toBe(generateToken().token);
  });
});

describe('CSV export', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(toCsv([['a,b', 'say "hi"', 'x\ny']])).toContain('"a,b","say ""hi""","x\ny"');
  });
  it.each(['=1+1', '+SUM(A1)', '-2+3', '@cmd', '\tTAB'])('neutralises spreadsheet formula %j', (cell) => {
    expect(toCsv([[cell]])).toContain(`'${cell}`);
  });
  it('leaves numbers, dates and empty cells alone', () => {
    const csv = toCsv([[-5, null, undefined, new Date('2026-01-02T00:00:00Z')]]);
    expect(csv).toContain('-5,,,2026-01-02T00:00:00.000Z');
  });
});

describe('date-only helpers', () => {
  it('parses valid dates', () => {
    expect(toDateOnly(parseDateOnly('2026-12-01'))).toBe('2026-12-01');
  });
  it.each(['2026-02-31', '2026-13-01', '01/12/2026', '2026-1-1', ''])('rejects %j', (v) => {
    expect(() => parseDateOnly(v)).toThrow(BadRequestException);
  });
  it('todayUtc is midnight UTC', () => {
    expect(todayUtc(new Date('2026-12-01T18:30:00Z')).toISOString()).toBe('2026-12-01T00:00:00.000Z');
  });
});

describe('escapeLike (search input is matched literally)', () => {
  it('escapes the SQL LIKE wildcards and the escape character', () => {
    expect(escapeLike('50%')).toBe('50\\%');
    expect(escapeLike('a_b')).toBe('a\\_b');
    expect(escapeLike('back\\slash')).toBe('back\\\\slash');
    expect(escapeLike("plain text ' OR 1=1")).toBe("plain text ' OR 1=1");
  });
});

describe('csvList (filter parsing)', () => {
  it('splits, trims and drops empties', () => {
    expect(csvList('a, b,,c')).toEqual(['a', 'b', 'c']);
    expect(csvList(['x', 'y'])).toEqual(['x', 'y']);
    expect(csvList('')).toBeUndefined();
    expect(csvList(undefined)).toBeUndefined();
  });
});
