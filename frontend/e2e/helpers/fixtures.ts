import { test as base, expect, type Page } from '@playwright/test';
import { Actor, BASE, takeRefreshCookie } from './api';

interface Fixtures {
  /**
   * Opens `path` in a brand-new browser context that is already signed in as `actor`.
   * The session is restored the same way a returning user's is: from the httpOnly refresh cookie
   * (set by the API at accept-invite / login), so no password is typed and no sign-in rate limit is used.
   */
  openAs: (actor: Actor, path?: string) => Promise<Page>;
}

export const test = base.extend<Fixtures>({
  openAs: async ({ browser, baseURL }, use) => {
    const contexts: { close: () => Promise<void> }[] = [];
    await use(async (actor, path = '/dashboard') => {
      const context = await browser.newContext({ baseURL: baseURL ?? BASE, locale: 'en-GB', timezoneId: 'UTC' });
      contexts.push(context);
      await context.addCookies([
        {
          name: 'pf_refresh',
          value: await takeRefreshCookie(actor),
          domain: new URL(baseURL ?? BASE).hostname,
          path: '/api/auth',
          httpOnly: true,
          secure: false,
          sameSite: 'Strict',
        },
      ]);
      const page = await context.newPage();
      await page.goto(path);
      return page;
    });
    for (const c of contexts) await c.close();
  },
});

export { expect };
