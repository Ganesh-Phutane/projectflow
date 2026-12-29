import { useQuery, type QueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from './api';
import type { Department, OrgUser, Page, ProjectDetail, ProjectSummary, Team } from './types';

type Q = Record<string, string | number | boolean | undefined>;

export const useProjectsList = (query: Q = {}) =>
  useQuery({ queryKey: ['projects', query], queryFn: () => api<Page<ProjectSummary>>('/projects', { query: { pageSize: 200, ...query } }) });

export const useProject = (key?: string) =>
  useQuery({ queryKey: ['project', key], queryFn: () => api<ProjectDetail>(`/projects/${key}`), enabled: !!key });

export const useOrgUsers = (query: Q = {}) =>
  useQuery({ queryKey: ['users', query], queryFn: () => api<Page<OrgUser>>('/users', { query: { pageSize: 200, ...query } }) });

export const useTeams = () => useQuery({ queryKey: ['teams'], queryFn: () => api<Team[]>('/teams') });
export const useDepartments = () => useQuery({ queryKey: ['departments'], queryFn: () => api<Department[]>('/departments') });

/** After any change to tasks/projects, refresh everything that may display them. */
export function invalidateWork(qc: QueryClient) {
  for (const k of ['issues', 'issue', 'dashboard', 'projects', 'project', 'report', 'notifications', 'activity', 'users']) {
    void qc.invalidateQueries({ queryKey: [k] });
  }
}

// ------------------------------------------------------------ filter state in the URL
export const FILTER_KEYS = ['q', 'projectId', 'statusCategory', 'assigneeId', 'priority', 'type', 'overdue', 'label'] as const;
export type FilterValues = Partial<Record<(typeof FILTER_KEYS)[number], string>>;

/** Filters live in the query string so views are shareable and dashboard cards can deep-link into them. */
export function useFilterParams(defaults: FilterValues = {}) {
  const [sp, setSp] = useSearchParams();
  const value = useMemo(() => {
    const out: FilterValues = { ...defaults };
    for (const k of FILTER_KEYS) {
      const v = sp.get(k);
      if (v !== null) out[k] = v;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sp]);
  const set = (patch: FilterValues) => {
    const next = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v);
      else if (k in defaults) next.set(k, 'ANY'); // explicit "no filter" overrides a default
      else next.delete(k);
    }
    setSp(next, { replace: true });
  };
  const reset = () => setSp(new URLSearchParams(), { replace: true });
  return { value, set, reset };
}

/** Translate UI filter values to API query parameters. */
export function toIssueQuery(f: FilterValues): Record<string, string | boolean | undefined> {
  const status = f.statusCategory;
  return {
    q: f.q || undefined,
    projectId: f.projectId && f.projectId !== 'ANY' ? f.projectId : undefined,
    statusCategory: !status || status === 'ANY' ? undefined : status === 'OPEN' ? 'TODO,IN_PROGRESS' : status,
    assigneeId: f.assigneeId && f.assigneeId !== 'ANY' ? f.assigneeId : undefined,
    priority: f.priority && f.priority !== 'ANY' ? f.priority : undefined,
    type: f.type && f.type !== 'ANY' ? f.type : undefined,
    label: f.label || undefined,
    overdue: f.overdue === 'true' ? true : undefined,
  };
}
