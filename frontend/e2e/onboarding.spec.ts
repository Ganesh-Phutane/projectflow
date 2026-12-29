import { rnd, superAdminActor, uniqueEmail } from './helpers/api';
import { expect, test } from './helpers/fixtures';
import { acceptInviteInUi, inviteInUi } from './helpers/ui';

/**
 * PRD Workflow A - organization onboarding, end to end through the UI:
 * Super Admin creates an organization -> the Organization Admin accepts the invitation ->
 * the admin invites a team lead and two members -> the team lead accepts.
 */
test('Workflow A: Super Admin creates an organization; its admin invites a team lead and two members', async ({ openAs, browser, baseURL }) => {
  const orgName = `Onboarding ${rnd()}`;
  const adminEmail = uniqueEmail('admin');
  const people = [
    { name: 'Lena Lead', email: uniqueEmail('lead'), roleLabel: 'Team Lead' },
    { name: 'Mo Member', email: uniqueEmail('member'), roleLabel: 'Developer / Tester' },
    { name: 'Tess Tester', email: uniqueEmail('tester'), roleLabel: 'Developer / Tester' },
  ];

  // 1-2. Super Admin (session injected through the API; the platform password is never typed into the UI).
  const superPage = await openAs(await superAdminActor(), '/organizations');
  await superPage.getByRole('button', { name: 'New organization' }).click();
  const orgDialog = superPage.getByRole('dialog', { name: 'New organization' });
  await orgDialog.getByLabel('Organization name').fill(orgName);
  await orgDialog.getByLabel("Admin's name").fill('Olivia Admin');
  await orgDialog.getByLabel("Admin's e-mail").fill(adminEmail);
  await orgDialog.getByRole('button', { name: 'Create organization' }).click();

  const link = orgDialog.getByRole('textbox', { name: 'Invitation link' });
  await expect(link).toHaveValue(/\/accept-invite\?token=/); // dev mode shows the e-mailed link
  const adminInvite = await link.inputValue();
  await orgDialog.getByRole('button', { name: 'Done' }).click();
  await expect(superPage.getByRole('table', { name: 'Organizations' })).toContainText(orgName);

  // 2-3. The Organization Admin follows the invitation link in a clean browser and activates the account.
  const adminCtx = await browser.newContext({ baseURL: baseURL! });
  try {
    const adminPage = await adminCtx.newPage();
    await adminPage.goto(adminInvite);
    await acceptInviteInUi(adminPage, orgName, 'Olivia Admin');
    await expect(adminPage).toHaveURL(/\/settings$/);
    await expect(adminPage.getByRole('heading', { name: 'Settings & Administration' })).toBeVisible();

    // 4-6. The admin invites a team lead and two members from Teams & Members.
    await adminPage.goto('/teams');
    const links: string[] = [];
    for (const person of people) links.push(await inviteInUi(adminPage, person));

    const members = adminPage.getByRole('table', { name: 'Members' });
    for (const person of people) {
      const row = members.getByRole('row', { name: new RegExp(person.name) });
      await expect(row).toContainText('Invited'); // invited users show up immediately, pending activation
      await expect(row).toContainText(person.roleLabel);
    }

    // 7. A new employee follows the e-mailed link, registers and lands on the dashboard.
    const leadCtx = await browser.newContext({ baseURL: baseURL! });
    try {
      const leadPage = await leadCtx.newPage();
      await leadPage.goto(links[0]!);
      await acceptInviteInUi(leadPage, orgName, people[0]!.name);
      await expect(leadPage).toHaveURL(/\/dashboard$/);
      await expect(leadPage.getByRole('heading', { name: /^Good (morning|afternoon|evening), Lena/ })).toBeVisible();

      // 8. The admin sees the status change from Invited to Active.
      await adminPage.reload();
      await expect(adminPage.getByRole('table', { name: 'Members' }).getByRole('row', { name: /Lena Lead/ })).toContainText('Active');
    } finally {
      await leadCtx.close();
    }
  } finally {
    await adminCtx.close();
  }
});
