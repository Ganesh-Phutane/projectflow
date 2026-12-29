import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router-dom';
import { useToast } from '@/components/toast';
import { Badge, Button, Card, CardHeader, ErrorBanner, ProgressBar, Spinner } from '@/components/ui';
import { PriorityBadge } from '@/components/issues/shared';
import { api, downloadFile } from '@/lib/api';
import { HEALTH_META, PRIORITY_LABEL } from '@/lib/constants';
import type { Priority, ProjectReport, StatusCategory } from '@/lib/types';
import { errorMessage, fmtDate } from '@/lib/utils';

export const CATEGORY_COLOR: Record<StatusCategory, string> = { TODO: '#94a3b8', IN_PROGRESS: '#6366f1', DONE: '#16a34a' };
export const PRIORITY_COLOR: Record<Priority, string> = { CRITICAL: '#dc2626', HIGH: '#ea580c', MEDIUM: '#6366f1', LOW: '#94a3b8' };

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4 shadow-card">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Basic project report (PRD module 9): progress, completion, overdue, workload and CSV exports. */
export function ProjectReportView({ projectKey }: { projectKey: string }) {
  const toast = useToast();
  const [exporting, setExporting] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['report', projectKey], queryFn: () => api<ProjectReport>(`/reports/project/${projectKey}`), retry: false });

  if (q.isLoading) return <Spinner label="Building report" />;
  if (q.isError) return <ErrorBanner error={q.error} />;
  const r = q.data!;
  const health = HEALTH_META[r.summary.health];

  const exportCsv = async (section: 'tasks' | 'overdue' | 'workload') => {
    setExporting(section);
    try {
      await downloadFile(`/reports/project/${projectKey}/export`, { section, format: 'csv' });
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted">
          {r.scope === 'OWN' ? 'Showing only the tasks assigned to you. ' : ''}Generated {fmtDate(r.generatedAt)}
        </p>
        <div className="flex flex-wrap gap-2">
          {(['tasks', 'overdue', 'workload'] as const).map((s) => (
            <Button key={s} size="sm" variant="secondary" loading={exporting === s} onClick={() => void exportCsv(s)}>
              <Download className="h-3.5 w-3.5" aria-hidden /> Export {s} (CSV)
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Total tasks" value={r.summary.total} />
        <Stat label="Completed" value={`${r.summary.done}`} hint={`${r.summary.percent}% done`} />
        <Stat label="Open" value={r.summary.open} />
        <Stat label="Overdue" value={<span className={r.summary.overdue ? 'text-danger' : ''}>{r.summary.overdue}</span>} />
        <Stat label="Unassigned" value={r.summary.unassigned} />
        <Stat label="Health" value={<Badge className={health.className}>{health.label}</Badge>} />
      </div>
      <ProgressBar value={r.summary.percent} label={`Project completion ${r.summary.percent}%`} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Tasks by status" />
          <div className="p-4">
            <div className="h-56 text-muted">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={r.byStatus} margin={{ left: -16, right: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" strokeOpacity={0.2} />
                  <XAxis dataKey="name" tick={{ fill: 'currentColor', fontSize: 11 }} tickLine={false} interval={0} angle={-30} textAnchor="end" height={52} />
                  <YAxis allowDecimals={false} tick={{ fill: 'currentColor', fontSize: 12 }} tickLine={false} axisLine={false} />
                  <Tooltip cursor={{ fill: 'currentColor', fillOpacity: 0.08 }} />
                  <Bar dataKey="count" name="Tasks" radius={[4, 4, 0, 0]}>
                    {r.byStatus.map((s) => (
                      <Cell key={s.name} fill={CATEGORY_COLOR[s.category]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              {r.byStatus.map((s) => (
                <li key={s.name}>
                  {s.name}: <strong className="text-fg">{s.count}</strong>
                </li>
              ))}
            </ul>
          </div>
        </Card>
        <Card>
          <CardHeader title="Tasks by priority" />
          <div className="flex flex-wrap items-center gap-4 p-4">
            <div className="h-48 w-48 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={r.byPriority} dataKey="count" nameKey="priority" innerRadius={45} outerRadius={80} paddingAngle={2}>
                    {r.byPriority.map((p) => (
                      <Cell key={p.priority} fill={PRIORITY_COLOR[p.priority]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ul className="space-y-1.5 text-sm">
              {r.byPriority.map((p) => (
                <li key={p.priority} className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-sm" style={{ background: PRIORITY_COLOR[p.priority] }} aria-hidden />
                  {PRIORITY_LABEL[p.priority]}: <strong>{p.count}</strong>
                </li>
              ))}
              {r.byPriority.length === 0 && <li className="text-muted">No tasks yet.</li>}
            </ul>
          </div>
        </Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Completed last 7 days" value={r.completion.last7Days} />
        <Stat label="Completed last 30 days" value={r.completion.last30Days} />
        <Stat label="Avg. cycle time" value={r.completion.avgCycleDays === null ? '—' : `${r.completion.avgCycleDays} d`} hint="Created to completed" />
      </div>

      <Card>
        <CardHeader title={`Overdue tasks (${r.overdue.length})`} />
        {r.overdue.length === 0 ? (
          <p className="p-4 text-sm text-muted">Nothing is overdue. 🎉</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <caption className="sr-only">Overdue tasks</caption>
              <thead className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2">Task</th>
                  <th scope="col" className="px-4 py-2">Status</th>
                  <th scope="col" className="px-4 py-2">Priority</th>
                  <th scope="col" className="px-4 py-2">Assignee</th>
                  <th scope="col" className="px-4 py-2">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {r.overdue.map((o) => (
                  <tr key={o.id}>
                    <td className="max-w-[360px] px-4 py-2"><Link to={`/issues/${o.key}`} className="font-medium text-primary hover:underline">{o.key}</Link> <span className="line-clamp-1">{o.summary}</span></td>
                    <td className="px-4 py-2">{o.status}</td>
                    <td className="px-4 py-2"><PriorityBadge priority={o.priority} /></td>
                    <td className="px-4 py-2">{o.assignee?.name ?? <span className="text-muted">Unassigned</span>}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-danger">{fmtDate(o.dueDate)} · {o.daysOverdue}d late</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title="Workload by person" />
        {r.workload.length === 0 ? (
          <p className="p-4 text-sm text-muted">No assigned tasks.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <caption className="sr-only">Workload by person</caption>
              <thead className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2">Employee</th>
                  <th scope="col" className="px-4 py-2 text-right">Open assigned</th>
                  <th scope="col" className="px-4 py-2 text-right">In progress</th>
                  <th scope="col" className="px-4 py-2 text-right">Overdue</th>
                  <th scope="col" className="px-4 py-2 text-right">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {r.workload.map((w) => (
                  <tr key={w.userId}>
                    <td className="px-4 py-2 font-medium"><Link to={`/users/${w.userId}`} className="hover:underline">{w.name}</Link></td>
                    <td className="px-4 py-2 text-right">{w.assigned}</td>
                    <td className="px-4 py-2 text-right">{w.inProgress}</td>
                    <td className={`px-4 py-2 text-right ${w.overdue ? 'font-semibold text-danger' : ''}`}>{w.overdue}</td>
                    <td className="px-4 py-2 text-right">{w.completed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
