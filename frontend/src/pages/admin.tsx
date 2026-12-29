import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Building2, Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ProjectReportView } from '@/components/projects/ProjectReportView';
import { useToast } from '@/components/toast';
import { Badge, Button, Card, CardHeader, Dialog, EmptyState, ErrorBanner, Field, Input, PageHeader, Select, Spinner, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { CATEGORY_LABEL } from '@/lib/constants';
import { useProjectsList } from '@/lib/hooks';
import type { AuditEntry, NotificationPage, OrganizationRow, Page } from '@/lib/types';
import { cn, errorMessage, fmtDate, timeAgo } from '@/lib/utils';

// ------------------------------------------------- UI-019 Notifications
export function NotificationsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const q = useQuery({
    queryKey: ['notifications', 'list', page, unreadOnly],
    queryFn: () => api<NotificationPage>('/notifications', { query: { page, pageSize: 20, unreadOnly } }),
    refetchInterval: 30_000,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] });
  const read = useMutation({ mutationFn: (id: string) => api(`/notifications/${id}/read`, { method: 'POST' }), onSuccess: refresh });
  const readAll = useMutation({ mutationFn: () => api('/notifications/read-all', { method: 'POST' }), onSuccess: () => { toast.success('All notifications marked as read'); void refresh(); } });

  const open = (n: NotificationPage['items'][number]) => {
    if (!n.readAt) read.mutate(n.id);
    if (n.issueId) navigate(`/issues/${n.issueId}`);
  };
  const pages = Math.max(1, Math.ceil((q.data?.total ?? 0) / 20));

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Assignments, comments, completions and due-date reminders."
        actions={<><label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[rgb(var(--primary))]" checked={unreadOnly} onChange={(e) => { setUnreadOnly(e.target.checked); setPage(1); }} /> Unread only</label><Button variant="secondary" onClick={() => readAll.mutate()} loading={readAll.isPending} disabled={!q.data?.unreadCount}><Check className="h-4 w-4" aria-hidden /> Mark all read</Button></>}
      />
      {q.isLoading ? <Spinner /> : q.isError ? <ErrorBanner error={q.error} /> : q.data!.items.length === 0 ? (
        <Card><EmptyState icon={<Bell className="h-8 w-8" aria-hidden />} title="You're all caught up" description="New notifications will appear here." /></Card>
      ) : (
        <Card>
          <ul className="divide-y divide-border">
            {q.data!.items.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => open(n)} className={cn('flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-surface-2', !n.readAt && 'bg-primary-soft/50')}>
                  <span aria-hidden className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-primary')} />
                  <span className="min-w-0 flex-1">
                    <span className={cn('block text-sm', !n.readAt && 'font-semibold')}>{n.title}{!n.readAt && <span className="sr-only"> (unread)</span>}</span>
                    {n.body && <span className="block truncate text-sm text-muted">{n.body}</span>}
                  </span>
                  <span className="whitespace-nowrap text-xs text-muted">{timeAgo(n.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-border px-4 py-2 text-sm text-muted">
            <span>{q.data!.total} total · {q.data!.unreadCount} unread</span>
            <span className="flex items-center gap-1"><Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>Page {page} of {pages}<Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button></span>
          </div>
        </Card>
      )}
    </>
  );
}

// ------------------------------------------------------ UI-018 Reports
export function ReportsPage() {
  const projects = useProjectsList({});
  const [chosen, setChosen] = useState('');
  const first = projects.data?.items[0]?.key;
  const key = chosen || first || '';
  return (
    <>
      <PageHeader title="Reports" description="Project progress, completion, overdue work and workload. What you see depends on your role." />
      <div className="mb-4 max-w-sm">
        <Field label="Project">
          {(p) => (
            <Select {...p} value={key} onChange={(e) => setChosen(e.target.value)}>
              {projects.data?.items.map((pr) => <option key={pr.id} value={pr.key}>{pr.key} – {pr.name}</option>)}
            </Select>
          )}
        </Field>
      </div>
      {projects.isLoading ? <Spinner /> : !key ? <Card><EmptyState title="No projects to report on" description="Reports are available for projects you belong to." /></Card> : <ProjectReportView key={key} projectKey={key} />}
    </>
  );
}

// ------------------------------------------- UI-020 Admin settings (org admin)
const AUDIT_FILTERS = [['', 'All actions'], ['auth.', 'Sign-in & security'], ['user.', 'Users'], ['project.', 'Projects'], ['issue.', 'Tasks'], ['team.', 'Teams'], ['department.', 'Departments'], ['report.', 'Report exports'], ['organization.', 'Organization']];

export function SettingsPage() {
  const [tab, setTab] = useState<'org' | 'audit' | 'workflow' | 'security'>('org');
  return (
    <>
      <PageHeader title="Settings & Administration" description="Organization profile, audit trail and platform configuration." />
      <Tabs tabs={[{ id: 'org', label: 'Organization' }, { id: 'audit', label: 'Audit log' }, { id: 'workflow', label: 'Workflow' }, { id: 'security', label: 'Security' }]} value={tab} onChange={setTab} />
      {tab === 'org' && <OrgSettings />}
      {tab === 'audit' && <AuditLog />}
      {tab === 'workflow' && <WorkflowInfo />}
      {tab === 'security' && <SecurityInfo />}
    </>
  );
}

function OrgSettings() {
  const qc = useQueryClient();
  const toast = useToast();
  const q = useQuery({ queryKey: ['organization'], queryFn: () => api<{ id: string; name: string; slug: string; createdAt: string; _count: { users: number; projects: number; teams: number; departments: number } }>('/organization') });
  const [name, setName] = useState<string | null>(null);
  const save = useMutation({ mutationFn: (n: string) => api('/organization', { method: 'PATCH', body: { name: n } }), onSuccess: () => { toast.success('Organization updated'); setName(null); void qc.invalidateQueries({ queryKey: ['organization'] }); }, onError: (e) => toast.error(errorMessage(e)) });
  if (q.isLoading) return <Spinner />;
  if (q.isError) return <ErrorBanner error={q.error} />;
  const o = q.data!;
  const value = name ?? o.name;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader title="Organization profile" />
        <form className="space-y-4 p-4" onSubmit={(e) => { e.preventDefault(); if (value.trim().length >= 2) save.mutate(value.trim()); }}>
          <Field label="Organization name" required>{(p) => <Input {...p} value={value} maxLength={100} onChange={(e) => setName(e.target.value)} />}</Field>
          <p className="text-sm text-muted">Identifier: <code className="rounded bg-surface-2 px-1">{o.slug}</code> · Created {fmtDate(o.createdAt)}</p>
          <Button type="submit" disabled={name === null || value.trim() === o.name || value.trim().length < 2} loading={save.isPending}>Save</Button>
        </form>
      </Card>
      <Card>
        <CardHeader title="At a glance" />
        <dl className="grid grid-cols-2 gap-4 p-4 text-sm">
          {([['People', o._count.users], ['Projects', o._count.projects], ['Teams', o._count.teams], ['Departments', o._count.departments]] as const).map(([l, v]) => (
            <div key={l}><dt className="text-xs uppercase tracking-wide text-muted">{l}</dt><dd className="text-2xl font-semibold">{v}</dd></div>
          ))}
        </dl>
      </Card>
    </div>
  );
}

function AuditLog() {
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['audit', action, page], queryFn: () => api<Page<AuditEntry>>('/audit-logs', { query: { action: action || undefined, page, pageSize: 25 } }) });
  const pages = Math.max(1, Math.ceil((q.data?.total ?? 0) / 25));
  return (
    <Card>
      <CardHeader title="Audit log" description="Immutable record of sign-ins, administrative changes, deletions and exports." action={<Select aria-label="Filter by action" className="w-auto" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}>{AUDIT_FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>} />
      {q.isLoading ? <Spinner /> : q.isError ? <div className="p-4"><ErrorBanner error={q.error} /></div> : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <caption className="sr-only">Audit log</caption>
              <thead className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted"><tr><th scope="col" className="px-4 py-2">When</th><th scope="col" className="px-4 py-2">Who</th><th scope="col" className="px-4 py-2">Action</th><th scope="col" className="px-4 py-2">Details</th><th scope="col" className="px-4 py-2">IP</th></tr></thead>
              <tbody className="divide-y divide-border">
                {q.data!.items.map((a) => (
                  <tr key={a.id}>
                    <td className="whitespace-nowrap px-4 py-2 text-muted">{new Date(a.createdAt).toLocaleString()}</td>
                    <td className="px-4 py-2">{a.actor ? <>{a.actor.name}<span className="block text-xs text-muted">{a.actor.email}</span></> : <span className="text-muted">System</span>}</td>
                    <td className="px-4 py-2"><Badge>{a.action}</Badge></td>
                    <td className="max-w-[320px] px-4 py-2"><code className="line-clamp-2 break-all text-xs text-muted">{a.metadata ? JSON.stringify(a.metadata) : '—'}</code></td>
                    <td className="whitespace-nowrap px-4 py-2 text-xs text-muted">{a.ip ?? '—'}</td>
                  </tr>
                ))}
                {q.data!.items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-muted">No entries.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-border px-4 py-2 text-sm text-muted">
            <span>{q.data!.total} entries</span>
            <span className="flex items-center gap-1"><Button size="sm" variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>Page {page} of {pages}<Button size="sm" variant="ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</Button></span>
          </div>
        </>
      )}
    </Card>
  );
}

function WorkflowInfo() {
  const rows: [string, string, 'TODO' | 'IN_PROGRESS' | 'DONE'][] = [['Open', 'Task has been created.', 'TODO'], ['To Do', 'Task is planned but work has not started.', 'TODO'], ['In Progress', 'Work is currently happening.', 'IN_PROGRESS'], ['In Review', 'Work is waiting for review.', 'IN_PROGRESS'], ['Testing', 'Work is undergoing validation.', 'IN_PROGRESS'], ['Done', 'Task has been completed.', 'DONE']];
  return (
    <Card>
      <CardHeader title="Default workflow" description="Every new project starts with these statuses." />
      <ol className="divide-y divide-border">
        {rows.map(([n, d, c], i) => <li key={n} className="flex items-center gap-3 px-4 py-3 text-sm"><span className="w-6 text-muted">{i + 1}</span><span className="w-28 font-medium">{n}</span><span className="flex-1 text-muted">{d}</span><Badge>{CATEGORY_LABEL[c]}</Badge></li>)}
      </ol>
      <p className="border-t border-border px-4 py-3 text-sm text-muted">Custom statuses, transitions and issue types per project arrive with the enterprise phase. The data model already stores a workflow per project.</p>
    </Card>
  );
}

function SecurityInfo() {
  const items = ['Passwords are hashed with scrypt; reset links are single-use and expire after one hour.', 'Sessions use a 15-minute access token plus a rotating httpOnly refresh cookie; replaying an old refresh token signs the session out everywhere.', 'Sign-in, reset and invitation endpoints are rate limited.', 'Every request is scoped to your organization on the server. Changing an ID in a URL or request never exposes another organization\'s data.', 'Administrative actions, deletions and report exports are written to an append-only audit log.', 'CSV exports neutralise spreadsheet formulas.'];
  return <Card><CardHeader title="Security controls in place" /><ul className="list-inside list-disc space-y-2 p-4 text-sm">{items.map((i) => <li key={i}>{i}</li>)}</ul></Card>;
}

// ---------------------------------- UI-003 Organization setup (Super Admin)
export function OrganizationsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const list = useQuery({ queryKey: ['admin', 'organizations'], queryFn: () => api<OrganizationRow[]>('/admin/organizations') });
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', slug: '', adminName: '', adminEmail: '' });
  const [link, setLink] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: () => api<{ organization: { name: string }; admin: { email: string }; inviteUrl?: string }>('/admin/organizations', { method: 'POST', body: { name: f.name.trim(), slug: f.slug.trim() || undefined, adminName: f.adminName.trim(), adminEmail: f.adminEmail.trim() } }),
    onSuccess: (r) => { toast.success(`Created ${r.organization.name}; invitation sent to ${r.admin.email}`); setLink(r.inviteUrl ?? null); setF({ name: '', slug: '', adminName: '', adminEmail: '' }); void qc.invalidateQueries({ queryKey: ['admin', 'organizations'] }); if (!r.inviteUrl) setOpen(false); },
  });
  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => api(`/admin/organizations/${id}`, { method: 'PATCH', body: { isActive } }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'organizations'] }),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const valid = f.name.trim().length >= 2 && f.adminName.trim() && /^\S+@\S+\.\S+$/.test(f.adminEmail.trim());

  return (
    <>
      <PageHeader title="Organizations" description="Platform administration. Create an organization and invite its first Organization Admin." actions={<Button onClick={() => { setLink(null); create.reset(); setOpen(true); }}><Building2 className="h-4 w-4" aria-hidden /> New organization</Button>} />
      {list.isLoading ? <Spinner /> : list.isError ? <ErrorBanner error={list.error} /> : list.data!.length === 0 ? (
        <Card><EmptyState icon={<Building2 className="h-8 w-8" aria-hidden />} title="No organizations yet" description="Create the first one to onboard a customer." /></Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <caption className="sr-only">Organizations</caption>
              <thead className="bg-surface-2 text-left text-xs uppercase tracking-wide text-muted"><tr><th scope="col" className="px-4 py-2">Organization</th><th scope="col" className="px-4 py-2 text-right">People</th><th scope="col" className="px-4 py-2 text-right">Projects</th><th scope="col" className="px-4 py-2">Created</th><th scope="col" className="px-4 py-2">Status</th><th scope="col" className="px-4 py-2"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody className="divide-y divide-border">
                {list.data!.map((o) => (
                  <tr key={o.id}>
                    <td className="px-4 py-3"><p className="font-medium">{o.name}</p><p className="text-xs text-muted">{o.slug}</p></td>
                    <td className="px-4 py-3 text-right">{o.userCount}</td>
                    <td className="px-4 py-3 text-right">{o.projectCount}</td>
                    <td className="px-4 py-3">{fmtDate(o.createdAt)}</td>
                    <td className="px-4 py-3"><Badge className={o.isActive ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger'}>{o.isActive ? 'Active' : 'Suspended'}</Badge></td>
                    <td className="px-4 py-3 text-right"><Button size="sm" variant="secondary" onClick={() => toggle.mutate({ id: o.id, isActive: !o.isActive })} loading={toggle.isPending && toggle.variables?.id === o.id}>{o.isActive ? 'Suspend' : 'Reactivate'}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="New organization"
        description="The Organization Admin receives an e-mail invitation to set their password."
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>{link ? 'Done' : 'Cancel'}</Button>{!link && <Button onClick={() => create.mutate()} disabled={!valid} loading={create.isPending}>Create organization</Button>}</>}
      >
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); if (valid) create.mutate(); }}>
          <ErrorBanner error={create.error} />
          <Field label="Organization name" required>{(p) => <Input {...p} value={f.name} maxLength={100} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />}</Field>
          <Field label="Identifier (slug)" hint="Optional. Lowercase letters, digits and dashes. Generated from the name if blank.">{(p) => <Input {...p} value={f.slug} maxLength={40} onChange={(e) => setF({ ...f, slug: e.target.value.toLowerCase() })} />}</Field>
          <Field label="Admin's name" required>{(p) => <Input {...p} value={f.adminName} maxLength={100} onChange={(e) => setF({ ...f, adminName: e.target.value })} />}</Field>
          <Field label="Admin's e-mail" required>{(p) => <Input type="email" {...p} value={f.adminEmail} onChange={(e) => setF({ ...f, adminEmail: e.target.value })} />}</Field>
        </form>
        {link && (
          <div className="mt-3 rounded-md border border-warn/30 bg-warn-soft p-3 text-sm">
            <p className="font-medium text-warn">Development mode: no SMTP is configured, so here is the admin's invitation link.</p>
            <div className="mt-2 flex gap-2"><Input readOnly aria-label="Invitation link" value={link} onFocus={(e) => e.currentTarget.select()} /><Button variant="secondary" onClick={() => void navigator.clipboard.writeText(link).then(() => toast.success('Link copied'))}><Copy className="h-4 w-4" aria-hidden /> Copy</Button></div>
          </div>
        )}
      </Dialog>
    </>
  );
}
