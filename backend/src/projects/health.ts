import { ProjectStatus } from '@prisma/client';

export type ProjectHealth = 'ON_TRACK' | 'AT_RISK' | 'OFF_TRACK' | 'COMPLETED';

export interface ProjectCounts {
  total: number;
  done: number;
  overdue: number;
}

export const percentDone = (c: ProjectCounts) => (c.total === 0 ? 0 : Math.round((c.done / c.total) * 100));

/**
 * Project health (FR-PROJ-006), computed from live task data:
 *  - COMPLETED: project status is Completed
 *  - OFF_TRACK: the planned end date has passed with open work, or more than 20% of open work is overdue
 *  - AT_RISK:   at least one open task is overdue
 *  - ON_TRACK:  otherwise
 */
export function projectHealth(status: ProjectStatus, c: ProjectCounts, endDate: Date | null, today: Date): ProjectHealth {
  if (status === ProjectStatus.COMPLETED) return 'COMPLETED';
  const open = c.total - c.done;
  if (open > 0 && endDate && endDate < today) return 'OFF_TRACK';
  if (open > 0 && c.overdue / open > 0.2) return 'OFF_TRACK';
  if (c.overdue > 0) return 'AT_RISK';
  return 'ON_TRACK';
}
