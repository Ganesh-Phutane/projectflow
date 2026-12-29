import { createOrg, PASSWORD } from './helpers/api';
import { expect, test } from './helpers/fixtures';

test.describe('Login and logout', () => {
  test('sign in, stay signed in across a reload, sign out, and be kept out afterwards', async ({ page }) => {
    const { admin } = await createOrg('Auth');

    // Protected pages bounce an anonymous visitor to the login page.
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel('E-mail').fill(admin.email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();

    const greeting = page.getByRole('heading', { name: /^Good (morning|afternoon|evening),/ });
    await expect(greeting).toBeVisible();

    // The access token lives in memory only; after a reload the session is restored from the refresh cookie.
    await page.reload();
    await expect(greeting).toBeVisible();

    await page.getByRole('button', { name: /Account menu for/ }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);

    // Signing out revoked the server-side session: the cookie can no longer restore anything.
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
    await page.reload();
    await expect(page).toHaveURL(/\/login/);
  });

  test('a wrong password gives a generic error and keeps the user signed out', async ({ page }) => {
    const { admin } = await createOrg('AuthBad');
    await page.goto('/login');
    await page.getByLabel('E-mail').fill(admin.email);
    await page.getByLabel('Password').fill('Wrong-Password-1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toContainText('Invalid email or password');
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/projects');
    await expect(page).toHaveURL(/\/login/);
  });
});
