/**
 * Prisma's `contains` / `startsWith` build a SQL LIKE pattern but do NOT escape the LIKE wildcards
 * (% _ \) inside the user's text. Unescaped, searching for "%" matches everything and a trailing
 * backslash is an invalid pattern. This makes user input match literally.
 */
export const escapeLike = (s: string): string => s.replace(/[\\%_]/g, '\\$&');
