import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Bug, CheckCircle2, CircleDot, FolderKanban, ListChecks, Loader, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router-dom';
import { useUser } from '@/auth/AuthContext';
import { ProjectFormDialog } from '@/components/projects/ProjectForm';
import { CATEGORY_COLOR } from '@/components/projects/ProjectReportView';
import { Avatar, Badge, Button, Card, CardHeader, Checkbox, EmptyState, ErrorBanner, Field, Input, PageHeader, ProgressBar, Select, Spinner } from '@/components/ui';
import { PriorityBadge } from '@/components/issues/shared';
import { api } from '@/lib/api';
import { can, HEALTH_META, PROJECT_CATEGORY_LABEL, PROJECT_STATUSES, PROJECT_STATUS_LABEL } from '@/lib/constants';
import { useProjectsList, useTeams } from '@/lib/hooks';
import type { Dashboard } from '@/lib/types';
import { fmtDate, timeAgo } from '@/lib/utils';

// ------------------------------------------------------------- UI-004 Dashboard
interface Filters {
  projectId: string;
  teamId: string;
  from: string;
  to: string;
  statusCategory: string;
}

export function DashboardPage() {
  const user = useUser();
  const [f, setF] = useState<Filters>({ projectId: '', teamId: '', from: '', to: '', statusCategory: '' });
  const projects = useProjectsList({});
  const teams = useTeams();
  const q = useQuery({
    queryKey: ['dashboard', f],
    queryFn: () => api<Dashboard>('/dashboard', { query: { ...f } }),
    refetchInterval: 60_000,
  });
  const set = (patch: Partial<Filters>) => setF((s) => ({ ...s, ...patch }));

  const scope = f.projectId ? `&projectId=${f.projectId}` : '';
  const k = q.data?.kpis;
  const cards: { label: string; value: number | undefined; to: string; icon: typeof ListChecks; tone?: string }[] = [
    { label: 'Active projects', value: k?.activeProjects, to: '/projects', icon: FolderKanban },
    { label: 'Total tasks', value: k?.totalTasks, to: `/issues?${scope.slice(1)}`, icon: ListChecks },
    { label: 'Assigned to me', value: k?.assignedToMe, to: `/issues?assigneeId=me&statusCategory=OPEN${scope}`, icon: UserCheck },
    { label: 'In progress', value: k?.inProgress, to: `/issues?statusCategory=IN_PROGRESS${scope}`, icon: Loader },
    { label: 'Completed', value: k?.completed, to: `/issues?statusCategory=DONE${scope}`, icon: CheckCircle2, tone: 'text-ok' },
    { label: 'Overdue', value: k?.overdue, to: `/issues?overdue=true${scope}`, icon: AlertTriangle, tone: k?.overdue ? 'text-danger' : undefined },
    { label: 'Open bugs', value: k?.openBugs, to: `/issues?type=BUG&statusCategory=OPEN${scope}`, icon: Bug },
    { label: 'Critical bugs', value: k?.criticalBugs, to: `/issues?type=BUG&priority=CRITICAL&statusCategory=OPEN${scope}`, icon: CircleDot, tone: k?.criticalBugs ? 'text-danger' : undefined },
  ];
  const hour = new Date().getHours();

  return (
    <>
      <PageHeader
        title={`Good ${hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, ${user.name.split(' ')[0]}`}
        description={q.data?.scope === 'OWN' ? 'Showing your work and the projects you belong to.' : 'Live overview of the projects and tasks you can see.'}
      />

      <form className="mb-5 grid gap-3 rounded-lg border border-border bg-surface p-3 shadow-card sm:grid-cols-2 lg:grid-cols-5" aria-label="Dashboard filters" onSubmit={(e) => e.preventDefault()}>
        <Field label="Project">
          {(p) => (
            <Select {...p} value={f.projectId} onChange={(e) => set({ projectId: e.target.value })}>
              <option value="">All projects</option>
              {projects.data?.items.map((pr) => <option key={pr.id} value={pr.key}>{pr.key} – {pr.name}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Team">
          {(p) => (
            <Select {...p} value={f.teamId} onChange={(e) => set({ teamId: e.target.value })}>
              <option value="">All teams</option>
              {teams.data?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Created from">{(p) => <Input type="date" {...p} value={f.from} onChange={(e) => set({ from: e.target.value })} />}</Field>
        <Field label="Created to">{(p) => <Input type="date" {...p} value={f.to} onChange={(e) => set({ to: e.target.value })} />}</Field>
        <Field label="Status">
          {(p) => (
            <Select {...p} value={f.statusCategory} onChange={(e) => set({ statusCategory: e.target.value })}>
              <option value="">Any status</option>
              <option value="TODO">To do</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="DONE">Done</option>
            </Select>
          )}
        </Field>
      </form>

      {q.isError && <ErrorBanner error={q.error} />}
      <ul className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4" aria-label="Key figures">
        {cards.map(({ label, value, to, icon: Icon, tone }) => (
          <li key={label}>
            <Link to={to} className="group block rounded-lg border border-border bg-surface p-4 shadow-card transition-colors hover:border-primary">
              <span className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-muted">
                {label}
                <Icon className="h-4 w-4" aria-hidden />
              </span>
              <span className={`mt-2 block text-3xl font-semibold ${tone ?? ''}`}>{value ?? (q.isLoading ? '…' : 0)}</span>
              <span className="mt-1 block text-xs text-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">View tasks →</span>
            </Link>
          </li>
        ))}
      </ul>

      {q.isLoading ? (
        <Spinner label="Loading dashboard" />
      ) : q.data ? (
        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader title="Project progress" description="Completion percentage and health per project." />
            {q.data.projectProgress.length === 0 ? (
              <EmptyState title="No projects yet" description="Projects you create or belong to will appear here." />
            ) : (
              <ul className="divide-y divide-border">
                {q.data.projectProgress.map((p) => (
                  <li key={p.id} className="grid items-center gap-2 px-4 py-3 sm:grid-cols-[minmax(0,220px)_1fr_auto]">
                    <Link to={`/projects/${p.key}`} className="truncate text-sm font-medium hover:underline">{p.key} · {p.name}</Link>
                    <div className="flex items-center gap-3">
                      <ProgressBar value={p.percent} label={`${p.name} ${p.percent}%`} />
                      <span className="w-20 shrink-0 text-right text-xs text-muted">{p.percent}% ({p.done}/{p.total})</span>
                    </div>
                    <Badge className={HEALTH_META[p.health].className}>{HEALTH_META[p.health].label}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader title="Tasks by status" />
            <div className="p-4">
              <div className="h-52 text-muted">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={q.data.statusBreakdown} margin={{ left: -20, right: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" strokeOpacity={0.2} />
                    <XAxis dataKey="name" tick={{ fill: 'currentColor', fontSize: 11 }} tickLine={false} interval={0} angle={-30} textAnchor="end" height={52} />
                    <YAxis allowDecimals={false} tick={{ fill: 'currentColor', fontSize: 11 }} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: 'currentColor', fillOpacity: 0.08 }} />
                    <Bar dataKey="count" name="Tasks" radius={[4, 4, 0, 0]}>
                      {q.data.statusBreakdown.map((s) => <Cell key={s.name} fill={CATEGORY_COLOR[s.category]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                {q.data.statusBreakdown.map((s) => <li key={s.name}>{s.name}: <strong className="text-fg">{s.count}</strong></li>)}
              </ul>
            </div>
          </Card>

          <Card className="xl:col-span-2">
            <CardHeader title={q.data.scope === 'OWN' ? 'My workload' : 'Team workload'} description="Open tasks per assignee." />
            {q.data.workload.length === 0 ? (
              <p className="p-4 text-sm text-muted">No assigned open tasks.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-sm">
                  <caption className="sr-only">Workload per employee</caption>
                  <thead className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                    <tr><th scope="col" className="px-4 py-2">Employee</th><th scope="col" className="px-4 py-2 text-right">Assigned</th><th scope="col" className="px-4 py-2 text-right">In progress</th><th scope="col" className="px-4 py-2 text-right">Overdue</th></tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {q.data.workload.map((w) => (
                      <tr key={w.userId}>
                        <td className="px-4 py-2"><Link to={`/users/${w.userId}`} className="inline-flex items-center gap-2 font-medium hover:underline"><Avatar name={w.name} size={24} />{w.name}</Link></td>
                        <td className="px-4 py-2 text-right">{w.assigned}</td>
                        <td className="px-4 py-2 text-right">{w.inProgress}</td>
                        <td className={`px-4 py-2 text-right ${w.overdue ? 'font-semibold text-danger' : ''}`}>{w.overdue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card>
            <CardHeader title="Upcoming deadlines" description="Next 14 days." />
            {q.data.upcomingDeadlines.length === 0 ? (
              <p className="p-4 text-sm text-muted">No upcoming deadlines.</p>
            ) : (
              <ul className="divide-y divide-border">
                {q.data.upcomingDeadlines.map((d) => (
                  <li key={d.id} className="px-4 py-2.5 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <Link to={`/issues/${d.key}`} className="font-medium text-primary hover:underline">{d.key}</Link>
                      <span className="text-xs text-muted">{fmtDate(d.dueDate)}</span>
                    </div>
                    <p className="line-clamp-1">{d.summary}</p>
                    <div className="mt-1 flex items-center gap-2"><PriorityBadge priority={d.priority} />{d.assignee && <span className="text-xs text-muted">{d.assignee.name}</span>}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="xl:col-span-3">
            <CardHeader title="Recent activity" />
            {q.data.recentActivity.length === 0 ? (
              <p className="p-4 text-sm text-muted">No recent activity.</p>
            ) : (
              <ul className="divide-y divide-border">
                {q.data.recentActivity.map((a) => (
                  <li key={a.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <Avatar name={a.actor.name} size={26} />
                    <p className="min-w-0 flex-1 truncate">
                      <span className="font-medium">{a.actor.name}</span> {a.field === 'created' ? 'created' : `updated ${a.field} of`} <Link to={`/issues/${a.issueKey}`} className="font-medium text-primary underline underline-offset-2">{a.issueKey}</Link>{' '}
                      <span className="text-muted">{a.summary}</span>
                    </p>
                    <span className="whitespace-nowrap text-xs text-muted">{timeAgo(a.at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : null}
    </>
  );
}

// ------------------------------------------------------- UI-005 Project list
export function ProjectsPage() {
  const user = useUser();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [archived, setArchived] = useState(false);
  const [creating, setCreating] = useState(false);
  const list = useProjectsList({ q: q || undefined, status: status || undefined, archived });

  return (
    <>
      <PageHeader
        title="Projects"
        description="Every project you can access, with live progress and health."
        actions={can.createProject(user.role) && <Button onClick={() => setCreating(true)}>New project</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2" role="search" aria-label="Filter projects">
        <Input aria-label="Search projects" placeholder="Search name or key…" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto">
          <option value="">Any status</option>
          {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{PROJECT_STATUS_LABEL[s]}</option>)}
        </Select>
        <Checkbox label="Show archived" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
      </div>

      {list.isLoading ? (
        <Spinner label="Loading projects" />
      ) : list.isError ? (
        <ErrorBanner error={list.error} />
      ) : list.data!.items.length === 0 ? (
        <Card><EmptyState icon={<FolderKanban className="h-8 w-8" aria-hidden />} title="No projects found" description={can.createProject(user.role) ? 'Create your first project to start planning work.' : 'You have not been added to any project yet.'} action={can.createProject(user.role) ? <Button onClick={() => setCreating(true)}>New project</Button> : undefined} /></Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <caption className="sr-only">Projects</caption>
              <thead className="border-b border-border bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2">Project</th>
                  <th scope="col" className="px-4 py-2">Manager</th>
                  <th scope="col" className="px-4 py-2">Status</th>
                  <th scope="col" className="px-4 py-2">Health</th>
                  <th scope="col" className="w-56 px-4 py-2">Progress</th>
                  <th scope="col" className="px-4 py-2 text-right">Members</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {list.data!.items.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-2">
                    <td className="px-4 py-3">
                      <Link to={`/projects/${p.key}`} className="font-medium text-primary hover:underline">{p.name}</Link>
                      <p className="text-xs text-muted">{p.key} · {PROJECT_CATEGORY_LABEL[p.category]}{p.archivedAt ? ' · Archived' : ''}</p>
                    </td>
                    <td className="px-4 py-3">{p.manager.name}</td>
                    <td className="px-4 py-3">{PROJECT_STATUS_LABEL[p.status]}</td>
                    <td className="px-4 py-3"><Badge className={HEALTH_META[p.progress.health].className}>{HEALTH_META[p.progress.health].label}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2"><ProgressBar value={p.progress.percent} label={`${p.name} ${p.progress.percent}%`} /><span className="w-10 text-right text-xs text-muted">{p.progress.percent}%</span></div>
                      <p className="mt-0.5 text-xs text-muted">{p.progress.done}/{p.progress.total} done{p.progress.overdue ? ` · ${p.progress.overdue} overdue` : ''}</p>
                    </td>
                    <td className="px-4 py-3 text-right">{p.memberCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      <ProjectFormDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}

// ------------------------------------------------------------- Boards entry
export function BoardsPage() {
  const list = useProjectsList({});
  return (
    <>
      <PageHeader title="Boards" description="Open a project's Kanban board." />
      {list.isLoading ? <Spinner /> : list.isError ? <ErrorBanner error={list.error} /> : list.data!.items.length === 0 ? (
        <Card><EmptyState title="No boards yet" description="Boards appear once you belong to a project." /></Card>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.data!.items.map((p) => (
            <li key={p.id}>
              <Link to={`/projects/${p.key}?tab=board`} className="block rounded-lg border border-border bg-surface p-4 shadow-card transition-colors hover:border-primary">
                <p className="text-xs font-medium text-muted">{p.key}</p>
                <p className="font-semibold">{p.name}</p>
                <div className="mt-3 flex items-center gap-2"><ProgressBar value={p.progress.percent} label={`${p.name} ${p.progress.percent}%`} /><span className="text-xs text-muted">{p.progress.percent}%</span></div>
                <p className="mt-1 text-xs text-muted">{p.progress.open} open · {p.progress.overdue} overdue</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
