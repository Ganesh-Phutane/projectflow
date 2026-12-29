import { readFileSync } from 'node:fs';
import { addUser, createIssue, createOrg, createProject, rnd } from './helpers/api';
import { expect, test } from './helpers/fixtures';

test.describe('Notifications', () => {
  test('AC-014: an assignment shows an unread count; opening it marks it read', async ({ openAs }) => {
    const { admin } = await createOrg('Notify');
    const pm = await addUser(admin, 'PROJECT_MANAGER', 'Noa Manager');
    const lead = await addUser(admin, 'TEAM_LEAD', 'Lou Lead');
    const dev = await addUser(admin, 'MEMBER', 'Dee Developer');
    const project = await createProject(pm, { managerId: pm.id, memberIds: [lead.id, dev.id] });
    const task = await createIssue(lead, project.id, { summary: `Assigned to Dee ${rnd()}`, assigneeId: dev.id });

    const page = await openAs(dev, '/dashboard');
    // "added to the project" + "task assigned" = 2 unread notifications for Dee.
    const bell = page.getByRole('link', { name: /^Notifications, \d+ unread$/ });
    await expect(bell).toBeVisible();
    await expect(bell).toHaveAccessibleName('Notifications, 2 unread');

    await bell.click();
    await expect(page).toHaveURL(/\/notifications$/);
    const assigned = page.getByRole('button', { name: new RegExp(`${task.key} was assigned to you`) });
    await expect(assigned).toBeVisible();
    await expect(assigned).toContainText('(unread)');

    // Clicking a notification marks it read and opens the task.
    await assigned.click();
    await expect(page).toHaveURL(new RegExp(`/issues/${task.id}$`));
    await expect(page.getByRole('heading', { level: 1 })).toContainText(task.summary);
    await expect(page.getByRole('link', { name: 'Notifications, 1 unread' })).toBeVisible();

    // "Mark all read" clears the badge.
    await page.goto('/notifications');
    await page.getByRole('button', { name: 'Mark all read' }).click();
    await expect(page.getByRole('link', { name: /Notifications, \d+ unread/ })).toHaveCount(0);

    // The assigner is never notified about their own action.
    const leadPage = await openAs(lead, '/notifications');
    await expect(leadPage.getByRole('button', { name: new RegExp(`${task.key} was assigned to you`) })).toHaveCount(0);
  });
});

test.describe('Report export', () => {
  test('AC-016: a project manager downloads the tasks report as CSV (formula-safe)', async ({ openAs }, testInfo) => {
    const { admin } = await createOrg('Export');
    const pm = await addUser(admin, 'PROJECT_MANAGER', 'Eli Manager');
    const dev = await addUser(admin, 'MEMBER', 'Eve Developer');
    const project = await createProject(pm, { managerId: pm.id, memberIds: [dev.id] });
    await createIssue(pm, project.id, { summary: 'Regular task', assigneeId: dev.id, priority: 'HIGH' });
    await createIssue(pm, project.id, { summary: '=1+1', assigneeId: dev.id }); // would run as a formula in a spreadsheet

    const page = await openAs(pm, `/projects/${project.key}?tab=reports`);
    await expect(page.getByText('Tasks by status')).toBeVisible();
    await expect(page.getByText('Total tasks')).toBeVisible();

    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export tasks (CSV)' }).click()]);
    expect(download.suggestedFilename()).toMatch(new RegExp(`^${project.key}-tasks-\\d{4}-\\d{2}-\\d{2}\\.csv$`));

    const file = testInfo.outputPath('tasks.csv');
    await download.saveAs(file);
    const csv = readFileSync(file, 'utf8').replace(/^﻿/, '');
    const rows = csv.trim().split('\r\n');
    expect(rows[0]).toBe('Key,Type,Summary,Status,Priority,Assignee,Reporter,Start date,Due date,Estimate (h),Created,Completed');
    expect(rows).toHaveLength(3); // header + two tasks
    expect(csv).toContain(`${project.key}-1,TASK,Regular task,Open,HIGH,Eve Developer,Eli Manager`);
    expect(csv).toContain("'=1+1"); // neutralised with a leading apostrophe
    expect(csv).not.toMatch(/,=1\+1,/);
  });

  test('the overdue and workload exports download too', async ({ openAs }, testInfo) => {
    const { admin } = await createOrg('Export2');
    const pm = await addUser(admin, 'PROJECT_MANAGER', 'Fay Manager');
    const dev = await addUser(admin, 'MEMBER', 'Gus Developer');
    const project = await createProject(pm, { managerId: pm.id, memberIds: [dev.id] });
    await createIssue(pm, project.id, { summary: 'Late task', assigneeId: dev.id, dueDate: '2020-01-01' });

    const page = await openAs(pm, `/projects/${project.key}?tab=reports`);
    await expect(page.getByText('Overdue tasks (1)')).toBeVisible();

    const [overdue] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export overdue (CSV)' }).click()]);
    expect(overdue.suggestedFilename()).toContain('-overdue-');
    await overdue.saveAs(testInfo.outputPath('overdue.csv'));
    expect(readFileSync(testInfo.outputPath('overdue.csv'), 'utf8')).toContain('Late task');

    const [workload] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export workload (CSV)' }).click()]);
    expect(workload.suggestedFilename()).toContain('-workload-');
  });
});
