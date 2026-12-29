import { addUser, call, createIssue, createOrg, createProject, randomKey, rnd } from './helpers/api';
import { expect, test } from './helpers/fixtures';

test.describe('Access control', () => {
  test('AC-007: a member sees someone else\'s task read-only and the API refuses changes', async ({ openAs }) => {
    const { admin } = await createOrg('ReadOnly');
    const pm = await addUser(admin, 'PROJECT_MANAGER', 'Rae Manager');
    const alice = await addUser(admin, 'MEMBER', 'Alice Dev');
    const tester = await addUser(admin, 'MEMBER', 'Tom Tester');
    const project = await createProject(pm, { managerId: pm.id, memberIds: [alice.id, tester.id] });
    const task = await createIssue(pm, project.id, { summary: `Alice's task ${rnd()}`, assigneeId: alice.id });

    // The assignee gets the editable controls ...
    const alicePage = await openAs(alice, `/issues/${task.key}`);
    await expect(alicePage.getByLabel('Status', { exact: true })).toBeVisible();
    await expect(alicePage.getByText('You have read-only access to this task.')).toHaveCount(0);

    // ... a colleague on the same project does not.
    const testerPage = await openAs(tester, `/issues/${task.key}`);
    await expect(testerPage.getByRole('heading', { level: 1 })).toContainText(task.summary);
    await expect(testerPage.getByText('You have read-only access to this task.')).toBeVisible();
    await expect(testerPage.getByLabel('Status', { exact: true })).toHaveCount(0);
    await expect(testerPage.getByRole('button', { name: 'Delete' })).toHaveCount(0);
    await expect(testerPage.getByRole('button', { name: 'Edit summary' })).toHaveCount(0);
    await expect(testerPage.getByLabel('Add a comment')).toBeVisible(); // commenting stays open to project members

    // The server is the authority: bypassing the UI is rejected too.
    const patch = await call('PATCH', `/issues/${task.key}`, { token: tester.token, body: { summary: 'hijacked' } });
    expect(patch.status).toBe(403);
    const del = await call('DELETE', `/issues/${task.key}`, { token: tester.token });
    expect(del.status).toBe(403);
    const after = await call('GET', `/issues/${task.key}`, { token: pm.token });
    expect(after.body.summary).toBe(task.summary);
  });

  test('AC-015: another organization\'s task and project are "not found", by id and by key', async ({ openAs }) => {
    const a = await createOrg('Alpha');
    const b = await createOrg('Bravo');
    const aliceA = await addUser(a.admin, 'MEMBER', 'Alice Alpha');
    const pmB = await addUser(b.admin, 'PROJECT_MANAGER', 'Bruno Manager');
    const keyB = randomKey('ISO'); // a key that exists only in organization B
    const projectB = await createProject(pmB, { managerId: pmB.id, memberIds: [pmB.id], key: keyB });
    const taskB = await createIssue(pmB, projectB.id, { summary: `Bravo secret ${rnd()}` });

    const page = await openAs(aliceA, '/dashboard');

    // Guessing the real UUID or the real key from another tenant must reveal nothing.
    for (const ref of [taskB.id, taskB.key]) {
      await page.goto(`/issues/${ref}`);
      await expect(page.getByRole('alert')).toContainText(/not found/i);
      await expect(page.getByText(taskB.summary)).toHaveCount(0);
    }
    for (const ref of [projectB.id, keyB]) {
      await page.goto(`/projects/${ref}`);
      await expect(page.getByRole('alert')).toContainText(/not found/i);
      await expect(page.getByText(projectB.name)).toHaveCount(0);
    }

    // Search cannot reach it either.
    await page.goto(`/issues?q=${encodeURIComponent(taskB.key)}`);
    await expect(page.getByText('No tasks found')).toBeVisible();

    // The API says the same, for reads and for writes.
    expect((await call('GET', `/issues/${taskB.id}`, { token: aliceA.token })).status).toBe(404);
    expect((await call('PATCH', `/issues/${taskB.id}`, { token: a.admin.token, body: { summary: 'pwned' } })).status).toBe(404);
    expect((await call('GET', `/projects/${keyB}`, { token: a.admin.token })).status).toBe(404);
    const untouched = await call('GET', `/issues/${taskB.id}`, { token: pmB.token });
    expect(untouched.body.summary).toBe(taskB.summary);
  });

  test('a viewer can read a project but gets no editing, creating or reporting controls', async ({ openAs }) => {
    const { admin } = await createOrg('Viewer');
    const pm = await addUser(admin, 'PROJECT_MANAGER', 'Val Manager');
    const viewer = await addUser(admin, 'VIEWER', 'Vic Viewer');
    const project = await createProject(pm, { managerId: pm.id, memberIds: [viewer.id] });
    const task = await createIssue(pm, project.id, { summary: `Viewer-visible ${rnd()}` });

    const page = await openAs(viewer, `/projects/${project.key}`);
    await expect(page.getByRole('heading', { name: project.name })).toBeVisible();
    await expect(page.getByText(task.summary)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create task' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Reports' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Reports', exact: true })).toHaveCount(0);

    expect((await call('POST', '/issues', { token: viewer.token, body: { projectId: project.id, type: 'TASK', summary: 'nope' } })).status).toBe(403);
  });
});
