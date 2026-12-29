import { CalendarClock, Search } from 'lucide-react';
import { Badge, Checkbox, Input, Select } from '@/components/ui';
import { CATEGORY_CLASS, ISSUE_TYPES, PRIORITIES, PRIORITY_CLASS, PRIORITY_LABEL, TYPE_META } from '@/lib/constants';
import { useOrgUsers, useProjectsList, type FilterValues } from '@/lib/hooks';
import type { Issue, IssueType, Priority } from '@/lib/types';
import { cn, fmtDate } from '@/lib/utils';

export function TypeIcon({ type, className }: { type: IssueType; className?: string }) {
  const { icon: Icon, label } = TYPE_META[type];
  return <Icon role="img" aria-label={label} className={cn('h-4 w-4 shrink-0 text-muted', className)} />;
}

export const PriorityBadge = ({ priority }: { priority: Priority }) => <Badge className={PRIORITY_CLASS[priority]}>{PRIORITY_LABEL[priority]}</Badge>;

export const StatusBadge = ({ status }: { status: Issue['status'] }) => <Badge className={CATEGORY_CLASS[status.category]}>{status.name}</Badge>;

export function DueDate({ date, overdue }: { date: string | null; overdue?: boolean }) {
  if (!date) return <span className="text-muted">—</span>;
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap text-xs', overdue ? 'font-medium text-danger' : 'text-muted')}>
      <CalendarClock className="h-3.5 w-3.5" aria-hidden />
      {fmtDate(date)}
      {overdue && <span className="sr-only"> (overdue)</span>}
    </span>
  );
}

interface FilterBarProps {
  value: FilterValues;
  onChange: (patch: FilterValues) => void;
  onReset: () => void;
  showProject?: boolean;
  showAssignee?: boolean;
  /** limit the assignee list (e.g. to project members) */
  people?: { id: string; name: string }[];
}

/** Search + filters for task lists (FR-TASK-010, PRD section 12). Several filters AND together. */
export function IssueFilterBar({ value, onChange, onReset, showProject = true, showAssignee = true, people }: FilterBarProps) {
  const projects = useProjectsList({});
  const users = useOrgUsers({ status: 'ACTIVE' });
  const list = people ?? users.data?.items ?? [];
  const field = 'h-9 w-full sm:w-auto sm:min-w-[9rem]';
  const statusValue = value.statusCategory ?? 'ANY';
  const known = ['ANY', 'OPEN', 'TODO', 'IN_PROGRESS', 'DONE'];

  return (
    <div className="mb-4 flex flex-wrap items-end gap-2" role="search" aria-label="Filter tasks">
      <div className="relative w-full sm:w-64">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input aria-label="Search tasks" placeholder="Search key or text…" className="pl-9" value={value.q ?? ''} onChange={(e) => onChange({ q: e.target.value })} />
      </div>
      {showProject && (
        <Select aria-label="Project" className={field} value={value.projectId ?? 'ANY'} onChange={(e) => onChange({ projectId: e.target.value === 'ANY' ? '' : e.target.value })}>
          <option value="ANY">All projects</option>
          {projects.data?.items.map((p) => (
            <option key={p.id} value={p.key}>
              {p.key} – {p.name}
            </option>
          ))}
        </Select>
      )}
      <Select aria-label="Status" className={field} value={statusValue} onChange={(e) => onChange({ statusCategory: e.target.value })}>
        <option value="ANY">Any status</option>
        <option value="OPEN">Open (not done)</option>
        <option value="TODO">To do</option>
        <option value="IN_PROGRESS">In progress</option>
        <option value="DONE">Done</option>
        {!known.includes(statusValue) && <option value={statusValue}>{statusValue.replace(/,/g, ', ')}</option>}
      </Select>
      {showAssignee && (
        <Select aria-label="Assignee" className={field} value={value.assigneeId ?? 'ANY'} onChange={(e) => onChange({ assigneeId: e.target.value === 'ANY' ? '' : e.target.value })}>
          <option value="ANY">Any assignee</option>
          <option value="me">Assigned to me</option>
          <option value="unassigned">Unassigned</option>
          {list.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </Select>
      )}
      <Select aria-label="Priority" className={field} value={value.priority ?? 'ANY'} onChange={(e) => onChange({ priority: e.target.value === 'ANY' ? '' : e.target.value })}>
        <option value="ANY">Any priority</option>
        {PRIORITIES.map((p) => (
          <option key={p} value={p}>
            {PRIORITY_LABEL[p]}
          </option>
        ))}
      </Select>
      <Select aria-label="Type" className={field} value={value.type ?? 'ANY'} onChange={(e) => onChange({ type: e.target.value === 'ANY' ? '' : e.target.value })}>
        <option value="ANY">Any type</option>
        {ISSUE_TYPES.map((t) => (
          <option key={t} value={t}>
            {TYPE_META[t].label}
          </option>
        ))}
      </Select>
      <Checkbox label="Overdue only" checked={value.overdue === 'true'} onChange={(e) => onChange({ overdue: e.target.checked ? 'true' : '' })} className="h-9" />
      <button type="button" onClick={onReset} className="h-9 px-2 text-sm text-primary hover:underline">
        Reset
      </button>
    </div>
  );
}
