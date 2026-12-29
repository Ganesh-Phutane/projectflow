import { ProjectStatus } from '@prisma/client';
import { percentDone, projectHealth } from './health';

const today = new Date('2026-12-01T00:00:00Z');
const future = new Date('2027-03-01T00:00:00Z');
const past = new Date('2026-11-01T00:00:00Z');

describe('projectHealth', () => {
  it('a completed project is COMPLETED regardless of counts', () => {
    expect(projectHealth(ProjectStatus.COMPLETED, { total: 10, done: 2, overdue: 5 }, past, today)).toBe('COMPLETED');
  });
  it('no overdue work is ON_TRACK', () => {
    expect(projectHealth(ProjectStatus.ACTIVE, { total: 10, done: 4, overdue: 0 }, future, today)).toBe('ON_TRACK');
  });
  it('a few overdue tasks make it AT_RISK', () => {
    expect(projectHealth(ProjectStatus.ACTIVE, { total: 20, done: 0, overdue: 2 }, future, today)).toBe('AT_RISK'); // 10% of open work
  });
  it('more than 20% of open work overdue is OFF_TRACK', () => {
    expect(projectHealth(ProjectStatus.ACTIVE, { total: 10, done: 0, overdue: 3 }, future, today)).toBe('OFF_TRACK');
  });
  it('end date passed with open work is OFF_TRACK', () => {
    expect(projectHealth(ProjectStatus.ACTIVE, { total: 10, done: 5, overdue: 0 }, past, today)).toBe('OFF_TRACK');
  });
  it('end date passed but everything done is not penalised', () => {
    expect(projectHealth(ProjectStatus.ACTIVE, { total: 4, done: 4, overdue: 0 }, past, today)).toBe('ON_TRACK');
  });
  it('an empty project is ON_TRACK', () => {
    expect(projectHealth(ProjectStatus.PLANNING, { total: 0, done: 0, overdue: 0 }, null, today)).toBe('ON_TRACK');
  });
});

describe('percentDone', () => {
  it('rounds and handles empty', () => {
    expect(percentDone({ total: 3, done: 1, overdue: 0 })).toBe(33);
    expect(percentDone({ total: 0, done: 0, overdue: 0 })).toBe(0);
    expect(percentDone({ total: 4, done: 4, overdue: 0 })).toBe(100);
  });
});
