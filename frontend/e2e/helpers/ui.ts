import { expect, type Locator, type Page } from '@playwright/test';
import { PASSWORD } from './api';

/** Fill the "Join <organization>" page (reached from an invitation link) and activate the account. */
export async function acceptInviteInUi(page: Page, orgName: string, name: string): Promise<void> {
  await expect(page.getByRole('heading', { name: `Join ${orgName}` })).toBeVisible();
  await page.getByLabel('Your name').fill(name);
  // A regex, because required fields render their label as "Password*" and "Confirm password" must not match.
  await page.getByLabel(/^Password/).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Activate account' }).click();
}

/** Teams & Members > Invite. Returns the invitation link that the dev server shows when no SMTP is configured. */
export async function inviteInUi(page: Page, who: { name: string; email: string; roleLabel: string }): Promise<string> {
  await page.getByRole('button', { name: 'Invite', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Invite a colleague' });
  await dialog.getByLabel('Full name').fill(who.name);
  await dialog.getByLabel('E-mail').fill(who.email);
  await dialog.getByLabel('Role').selectOption({ label: who.roleLabel });
  await dialog.getByRole('button', { name: 'Send invitation' }).click();
  const link = dialog.getByRole('textbox', { name: 'Invitation link' });
  await expect(link).toHaveValue(/\/accept-invite\?token=/);
  const url = await link.inputValue();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await expect(dialog).toBeHidden();
  return url;
}

/** A Kanban column (a labelled region such as "In Progress, 2 tasks"). */
export const column = (page: Page, name: string): Locator => page.getByRole('region', { name: new RegExp(`^${name}, \\d+ tasks$`) });
export const card = (page: Page, summary: string): Locator => page.locator('article').filter({ hasText: summary });

/**
 * Drag a Kanban card with the keyboard (the board uses @hello-pangea/dnd, which supports it natively):
 * focus the card, Space to lift, ArrowRight once per column, Space to drop.
 */
export async function dragCardWithKeyboard(page: Page, summary: string, columnsToTheRight: number): Promise<void> {
  const c = card(page, summary);
  await expect(c).toBeVisible();
  await c.focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(250);
  for (let i = 0; i < columnsToTheRight; i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(250);
  }
  await page.keyboard.press('Space');
}

/** Mouse drag, used as a fallback if a keyboard drag did not register. */
export async function dragCardWithMouse(page: Page, summary: string, target: Locator): Promise<void> {
  const from = await card(page, summary).boundingBox();
  const to = await target.boundingBox();
  if (!from || !to) throw new Error('Cannot measure the card or the target column');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 + 12, from.y + from.height / 2 + 12, { steps: 5 });
  await page.mouse.move(to.x + to.width / 2, to.y + 90, { steps: 25 });
  await page.mouse.up();
}

/** Move a card and wait until it shows up in the target column (keyboard first, mouse as a fallback). */
export async function moveCard(page: Page, summary: string, columnsToTheRight: number, targetColumn: string): Promise<void> {
  const target = column(page, targetColumn);
  await dragCardWithKeyboard(page, summary, columnsToTheRight);
  try {
    await expect(target.getByText(summary)).toBeVisible({ timeout: 4_000 });
  } catch {
    await dragCardWithMouse(page, summary, target);
    await expect(target.getByText(summary)).toBeVisible();
  }
}
