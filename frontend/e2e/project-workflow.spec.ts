import { addUser, call, createOrg, expectStatus, randomKey, rnd } from './helpers/api';
import { expect, test } from './helpers/fixtures';
import { column } from './helpers/ui';

/**
 * PRD Workflows B and C: a project manager creates a project and assigns a team, a team lead creates
 * a task for an employee, the employee works it from "My Tasks", and the change is visible in the task
 * history and on the lead's board.
 */
test('Workflows B + C: project -> task -> My Tasks -> status change -> history', async ({ openAs }) => {
  const { admin } = await createOrg('Flow');
  const pm = await addUser(admin, 'PROJECT_MANAGER', 'Pia Manager');
  const lead = await addUser(admin, 'TEAM_LEAD', 'Lars Lead');
  const dev = await addUser(admin, 'MEMBER', 'Devi Developer');
  const key = randomKey();
  const projectName = `Portal ${rnd()}`;
  const summary = `Prepare login test data ${rnd()}`;

  // B1-B2. The project manager creates the project and picks the team.
  const pmPage = await openAs(pm, '/projects');
  await pmPage.getByRole('button', { name: 'New project' }).first().click();
  const projectDialog = pmPage.getByRole('dialog', { name: 'Create project' });
  await projectDialog.getByLabel('Project name').fill(projectName);
  await projectDialog.getByLabel('Project key').fill(key);
  await expect(projectDialog.getByRole('combobox', { name: 'Project manager' })).toHaveValue(pm.id); // a manager defaults to themselves
  await projectDialog.getByRole('checkbox', { name: /Lars Lead/ }).check();
  await projectDialog.getByRole('checkbox', { name: /Devi Developer/ }).check();
  await projectDialog.getByRole('button', { name: 'Create project' }).click();
  await expect(pmPage).toHaveURL(new RegExp(`/projects/${key}$`));
  await expect(pmPage.getByRole('heading', { name: projectName })).toBeVisible();
  await expect(pmPage.getByRole('tab', { name: /^Members \(3\)/ })).toBeVisible(); // manager + lead + developer

  // B4-B5. The team lead creates a task and assigns it to the developer.
  const leadPage = await openAs(lead, `/projects/${key}`);
  await leadPage.getByRole('button', { name: 'Create task' }).click();
  const taskDialog = leadPage.getByRole('dialog', { name: 'Create task' });
  await taskDialog.getByLabel('Summary').fill(summary);
  await taskDialog.getByLabel('Assignee').selectOption({ label: 'Devi Developer' });
  await taskDialog.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(leadPage.getByText(`Created ${key}-1`)).toBeVisible();
  await expect(column(leadPage, 'Open').getByText(summary)).toBeVisible();

  // C1-C2. The employee opens My Tasks and the task.
  const devPage = await openAs(dev, '/my-tasks');
  await expect(devPage.getByRole('heading', { name: 'My Tasks' })).toBeVisible();
  await devPage.getByRole('link', { name: `${key}-1`, exact: true }).click();
  await expect(devPage.getByRole('heading', { level: 1 })).toContainText(summary);

  // C6. The employee starts work by changing the status.
  const status = devPage.getByLabel('Status', { exact: true });
  await status.selectOption({ label: 'In Progress' });
  await expect(status.locator('option:checked')).toHaveText('In Progress');

  // AC-008: the history records who changed the status and how.
  await devPage.getByRole('tab', { name: /^History/ }).click();
  const change = devPage.getByRole('listitem').filter({ hasText: 'changed the status' });
  await expect(change).toContainText('Devi Developer');
  await expect(change).toContainText('Open');
  await expect(change).toContainText('In Progress');

  // B7. The lead sees the progress on the board after a refresh.
  await leadPage.reload();
  await expect(column(leadPage, 'In Progress').getByText(summary)).toBeVisible();
  await expect(column(leadPage, 'Open').getByText(summary)).toHaveCount(0);

  // The persisted state matches what the UI showed.
  const stored = await call('GET', `/issues/${key}-1`, { token: lead.token });
  expectStatus(stored, 200, 'Read the task');
  expect(stored.body.status.name).toBe('In Progress');
  expect(stored.body.history.some((h: { field: string; newValue: string }) => h.field === 'status' && h.newValue === 'In Progress')).toBe(true);
});
