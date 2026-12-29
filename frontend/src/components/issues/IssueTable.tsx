import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ListChecks } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '@/components/toast';
import { Avatar, Button, Card, EmptyState, ErrorBanner, Select, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { PRIORITIES, PRIORITY_LABEL } from '@/lib/constants';
import { invalidateWork } from '@/lib/hooks';
import type { Issue, Page, Priority, UserBrief, WorkflowStatus } from '@/lib/types';
import { cn, errorMessage, timeAgo } from '@/lib/utils';
import { DueDate, PriorityBadge, StatusBadge, TypeIcon } from './shared';

type SortField = 'number' | 'summary' | 'priority' | 'dueDate' | 'updatedAt';

interface Props {
  query: Record<string, string | boolean | undefined>;
  showProject?: boolean;
  /** project-specific statuses enable the bulk "Status" action (status ids are per project) */
  statuses?: WorkflowStatus[];
  /** people the bulk "Assignee" action may pick from; omit to hide it */
  assignees?: UserBrief[];
  emptyTitle?: string;
  emptyHint?: string;
}

/** List view (UI-008): filter, sort, paginate and bulk-update tasks. */
export function IssueTable({ query, showProject = true, statuses, assignees, emptyTitle = 'No tasks found', emptyHint = 'Try changing or resetting the filters.' }: Props) {
  const qc = useQueryClient();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState<{ field: SortField; dir: 'asc' | 'desc' }>({ field: 'updatedAt', dir: 'desc' });
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const filterKey = JSON.stringify(query);

  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [filterKey]);

  const params = { ...query, page, pageSize: 25, sort: sort.field, order: sort.dir };
  const list = useQuery({ queryKey: ['issues', 'list', params], queryFn: () => api<Page<Issue>>('/issues', { query: params as Record<string, string | boolean | number | undefined> }), placeholderData: (prev) => prev });

  const bulk = useMutation({
    mutationFn: (changes: { statusId?: string; assigneeId?: string | null; priority?: Priority }) => api<{ updated: number; failed: { id: string; error: string }[] }>('/issues/bulk', { method: 'PATCH', body: { ids: [...selected], ...changes } }),
    onSuccess: (r) => {
      if (r.failed.length) toast.error(`${r.updated} updated, ${r.failed.length} failed: ${r.failed[0]!.error}`);
      else toast.success(`Updated ${r.updated} task${r.updated === 1 ? '' : 's'}`);
      setSelected(new Set());
      invalidateWork(qc);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 25));
  const allOnPage = items.length > 0 && items.every((i) => selected.has(i.id));

  const toggleSort = (field: SortField) =>
    setSort((s) => (s.field === field ? { field, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { field, dir: field === 'summary' || field === 'number' || field === 'priority' || field === 'dueDate' ? 'asc' : 'desc' }));

  const Th = ({ field, children, className }: { field?: SortField; children: React.ReactNode; className?: string }) => (
    <th scope="col" aria-sort={field && sort.field === field ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined} className={cn('px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-muted', className)}>
      {field ? (
        <button type="button" onClick={() => toggleSort(field)} className="inline-flex items-center gap-1 hover:text-fg">
          {children}
          {sort.field === field && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden />)}
        </button>
      ) : (
        children
      )}
    </th>
  );

  if (list.isLoading) return <Spinner label="Loading tasks" />;
  if (list.isError) return <ErrorBanner error={list.error} />;

  return (
    <Card>
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-primary-soft px-4 py-2" role="region" aria-label="Bulk actions">
          <span className="text-sm font-medium">{selected.size} selected</span>
          {statuses && (
            <Select aria-label="Set status for selected" className="h-8 w-auto text-xs" value="" onChange={(e) => e.target.value && bulk.mutate({ statusId: e.target.value })} disabled={bulk.isPending}>
              <option value="">Set status…</option>
              {statuses.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
          {assignees && (
            <Select aria-label="Set assignee for selected" className="h-8 w-auto text-xs" value="" onChange={(e) => e.target.value && bulk.mutate({ assigneeId: e.target.value === 'none' ? null : e.target.value })} disabled={bulk.isPending}>
              <option value="">Set assignee…</option>
              <option value="none">Unassigned</option>
              {assignees.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </Select>
          )}
          <Select aria-label="Set priority for selected" className="h-8 w-auto text-xs" value="" onChange={(e) => e.target.value && bulk.mutate({ priority: e.target.value as Priority })} disabled={bulk.isPending}>
            <option value="">Set priority…</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </Select>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
            Clear
          </Button>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState icon={<ListChecks className="h-8 w-8" aria-hidden />} title={emptyTitle} description={emptyHint} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <caption className="sr-only">Tasks</caption>
            <thead className="border-b border-border bg-surface-2">
              <tr>
                <th scope="col" className="w-10 px-3 py-2">
                  <input
                    type="checkbox"
                    aria-label="Select all tasks on this page"
                    className="h-4 w-4 accent-[rgb(var(--primary))]"
                    checked={allOnPage}
                    onChange={(e) => setSelected(e.target.checked ? new Set(items.map((i) => i.id)) : new Set())}
                  />
                </th>
                <Th field="number">Key</Th>
                <Th field="summary">Summary</Th>
                <Th>Status</Th>
                <Th field="priority">Priority</Th>
                <Th>Assignee</Th>
                <Th field="dueDate">Due</Th>
                <Th field="updatedAt">Updated</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((i) => (
                <tr key={i.id} className={cn('hover:bg-surface-2', selected.has(i.id) && 'bg-primary-soft/60')}>
                  <td className="px-3 py-2">
                    <input
                      type="checkbox"
                      aria-label={`Select ${i.key}`}
                      className="h-4 w-4 accent-[rgb(var(--primary))]"
                      checked={selected.has(i.id)}
                      onChange={(e) =>
                        setSelected((s) => {
                          const n = new Set(s);
                          if (e.target.checked) n.add(i.id);
                          else n.delete(i.id);
                          return n;
                        })
                      }
                    />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <span className="inline-flex items-center gap-2">
                      <TypeIcon type={i.type} />
                      <Link to={`/issues/${i.key}`} className="font-medium text-primary hover:underline">
                        {i.key}
                      </Link>
                    </span>
                  </td>
                  <td className="max-w-[420px] px-3 py-2">
                    <Link to={`/issues/${i.key}`} className="line-clamp-2 hover:underline">
                      {i.summary}
                    </Link>
                    {(showProject || i.labels.length > 0) && (
                      <span className="mt-0.5 flex flex-wrap gap-1 text-xs text-muted">
                        {showProject && <span>{i.project.name}</span>}
                        {i.labels.map((l) => (
                          <span key={l} className="rounded bg-surface-2 px-1.5">
                            {l}
                          </span>
                        ))}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge status={i.status} />
                  </td>
                  <td className="px-3 py-2">
                    <PriorityBadge priority={i.priority} />
                  </td>
                  <td className="px-3 py-2">
                    {i.assignee ? (
                      <span className="inline-flex items-center gap-2">
                        <Avatar name={i.assignee.name} size={24} />
                        <span className="hidden xl:inline">{i.assignee.name}</span>
                        <span className="sr-only xl:hidden">{i.assignee.name}</span>
                      </span>
                    ) : (
                      <span className="text-muted">Unassigned</span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    <DueDate date={i.dueDate} overdue={i.isOverdue} />
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-muted">{timeAgo(i.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-2 text-sm text-muted">
        <span>
          {total} task{total === 1 ? '' : 's'}
        </span>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span aria-live="polite">
            Page {page} of {pages}
          </span>
          <Button size="sm" variant="ghost" aria-label="Next page" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Card>
  );
}
