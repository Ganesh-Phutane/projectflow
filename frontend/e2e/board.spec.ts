import { addUser, call, createIssue, createOrg, createProject, expectStatus } from './helpers/api';
import { expect, test } from './helpers/fixtures';
import { card, column, dragCardWithKeyboard, moveCard } from './helpers/ui';

test.describe('Kanban board', () => {
  test('dragging a card to another column changes the task status and persists', async ({ openAs }) => {
    const { admin } = await createOrg('Board');
    const pm = await addUser(admin, 'PROJECT_MANAGER', 'Bea Manager');
    const dev = await addUser(admin, 'MEMBER', 'Dan Developer');
    const project = await createProject(pm, { managerId: pm.id, memberIds: [dev.id] });
    const first = await createIssue(pm, project.id, { summary: 'Board card one', assigneeId: dev.id });
    await createIssue(pm, project.id, { summary: 'Board card two' });

    const page = await openAs(pm, `/projects/${project.key}`);
    await expect(column(page, 'Open').getByText('Board card one')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Open, 2 tasks' })).toBeVisible();

    // Open -> To Do (one column to the right).
    await moveCard(page, 'Board card one', 1, 'To Do');
    await expect(page.getByRole('region', { name: 'To Do, 1 tasks' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Open, 1 tasks' })).toBeVisible();

    // AC-009: the board reflects the update after a full reload, and so does the task itself.
    await page.reload();
    await expect(column(page, 'To Do').getByText('Board card one')).toBeVisible();
    await expect(column(page, 'Open').getByText('Board card two')).toBeVisible();
    const stored = await call('GET', `/issues/${first.key}`, { token: pm.token });
    expectStatus(stored, 200, 'Read the task');
    expect(stored.body.status.name).toBe('To Do');
  });

  test('a rejected move snaps the card back and explains why', async ({ openAs }) => {
    const { admin } = await createOrg('BoardDeny');
    const pm = await addUser(admin, 'PROJECT_MANAGER', 'Cy Manager');
    const alice = await addUser(admin, 'MEMBER', 'Alice Dev');
    const bob = await addUser(admin, 'MEMBER', 'Bob Dev');
    const project = await createProject(pm, { managerId: pm.id, memberIds: [alice.id, bob.id] });
    const alices = await createIssue(pm, project.id, { summary: 'Only Alice may move me', assigneeId: alice.id });

    // Bob is a project member, but the task is not his (AC-007): the API refuses, the UI rolls back.
    const page = await openAs(bob, `/projects/${project.key}`);
    await expect(column(page, 'Open').getByText('Only Alice may move me')).toBeVisible();
    await dragCardWithKeyboard(page, 'Only Alice may move me', 2);

    await expect(page.getByText(/not allowed to modify this task/i)).toBeVisible();
    await expect(column(page, 'Open').getByText('Only Alice may move me')).toBeVisible();
    await expect(card(page, 'Only Alice may move me')).toHaveCount(1);

    const stored = await call('GET', `/issues/${alices.key}`, { token: pm.token });
    expect(stored.body.status.name).toBe('Open');
  });
});
