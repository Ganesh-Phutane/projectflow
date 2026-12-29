import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Plus, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useUser } from '@/auth/AuthContext';
import { PriorityBadge, StatusBadge } from '@/components/issues/shared';
import { MemberPicker } from '@/components/projects/ProjectForm';
import { useToast } from '@/components/toast';
import { Avatar, Badge, Button, Card, CardHeader, Checkbox, ConfirmDialog, Dialog, EmptyState, ErrorBanner, Field, Input, PageHeader, Select, Spinner, Tabs, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { can, invitableRoles, ORG_ROLES, ROLE_LABEL } from '@/lib/constants';
import { invalidateWork, useDepartments, useOrgUsers, useTeams } from '@/lib/hooks';
import type { OrgUser, Role, Team, UserProfileData } from '@/lib/types';
import { errorMessage, fmtDate } from '@/lib/utils';

const STATUS_BADGE: Record<OrgUser['status'], string> = { ACTIVE: 'bg-ok-soft text-ok', INVITED: 'bg-warn-soft text-warn', INACTIVE: 'bg-surface-2 text-muted' };
const STATUS_LABEL: Record<OrgUser['status'], string> = { ACTIVE: 'Active', INVITED: 'Invited', INACTIVE: 'Deactivated' };

type TabId = 'members' | 'teams' | 'departments';

// ------------------------------------------------- UI-015 Team management
export function TeamsPage() {
  const [sp, setSp] = useSearchParams();
  const tab = (sp.get('tab') as TabId | null) ?? 'members';
  return (
    <>
      <PageHeader title="Teams & Members" description="People, teams and departments in your organization." />
      <Tabs
        tabs={[{ id: 'members', label: 'Members' }, { id: 'teams', label: 'Teams' }, { id: 'departments', label: 'Departments' }]}
        value={tab}
        onChange={(id) => setSp({ tab: id }, { replace: true })}
      />
      {tab === 'members' && <MembersSection />}
      {tab === 'teams' && <TeamsSection />}
      {tab === 'departments' && <DepartmentsSection />}
    </>
  );
}

// ------------------------------------------------------------------ Members
function InviteLink({ url }: { url: string }) {
  const toast = useToast();
  return (
    <div className="mt-3 rounded-md border border-warn/30 bg-warn-soft p-3 text-sm">
      <p className="font-medium text-warn">Development mode: no SMTP is configured, so here is the invitation link.</p>
      <div className="mt-2 flex gap-2">
        <Input readOnly aria-label="Invitation link" value={url} onFocus={(e) => e.currentTarget.select()} />
        <Button variant="secondary" onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success('Link copied'))}><Copy className="h-4 w-4" aria-hidden /> Copy</Button>
      </div>
    </div>
  );
}

function InviteDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const user = useUser();
  const qc = useQueryClient();
  const toast = useToast();
  const departments = useDepartments();
  const roles = invitableRoles(user.role);
  const [f, setF] = useState({ name: '', email: '', role: (roles.includes('MEMBER') ? 'MEMBER' : roles[0]) as Role, designation: '', departmentId: '' });
  const [link, setLink] = useState<string | null>(null);
  const [err, setErr] = useState<Record<string, string>>({});

  const invite = useMutation({
    mutationFn: () => api<{ user: OrgUser; inviteUrl?: string }>('/users/invitations', { method: 'POST', body: { name: f.name.trim(), email: f.email.trim(), role: f.role, designation: f.designation.trim() || undefined, departmentId: f.departmentId || undefined } }),
    onSuccess: (r) => {
      toast.success(`Invitation sent to ${r.user.email}`);
      qc.invalidateQueries({ queryKey: ['users'] });
      if (r.inviteUrl) setLink(r.inviteUrl);
      else onOpenChange(false);
      setF((s) => ({ ...s, name: '', email: '', designation: '' }));
    },
  });

  // Every way of closing (Cancel, Done, X, Escape) must reset the dialog, otherwise the previous
  // invitation link would still be shown the next time it opens and hide the "Send invitation" button.
  const close = () => {
    onOpenChange(false);
    setLink(null);
    setErr({});
    invite.reset();
  };

  const submit = () => {
    const e: Record<string, string> = {};
    if (!f.name.trim()) e.name = 'Enter a name';
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Enter a valid e-mail address';
    setErr(e);
    if (!Object.keys(e).length) invite.mutate();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => (o ? onOpenChange(true) : close())}
      title="Invite a colleague"
      description="They receive an e-mail with a link to set their password. Project managers can invite leads, members and viewers."
      footer={<><Button variant="secondary" onClick={close}>{link ? 'Done' : 'Cancel'}</Button>{!link && <Button onClick={submit} loading={invite.isPending}>Send invitation</Button>}</>}
    >
      <form className="grid gap-4" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <ErrorBanner error={invite.error} />
        <Field label="Full name" required error={err.name}>{(p) => <Input {...p} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />}</Field>
        <Field label="E-mail" required error={err.email}>{(p) => <Input type="email" {...p} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}</Field>
        <Field label="Role" required>
          {(p) => <Select {...p} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{roles.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>}
        </Field>
        <Field label="Designation">{(p) => <Input {...p} value={f.designation} onChange={(e) => setF({ ...f, designation: e.target.value })} placeholder="e.g. QA Engineer" />}</Field>
        <Field label="Department">
          {(p) => <Select {...p} value={f.departmentId} onChange={(e) => setF({ ...f, departmentId: e.target.value })}><option value="">None</option>{departments.data?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>}
        </Field>
      </form>
      {link && <InviteLink url={link} />}
    </Dialog>
  );
}

function EditUserDialog({ target, onClose }: { target: OrgUser | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const departments = useDepartments();
  const [f, setF] = useState<{ name: string; role: Role; designation: string; departmentId: string; isActive: boolean } | null>(null);
  const [lastId, setLastId] = useState<string | null>(null);
  if (target && target.id !== lastId) {
    setLastId(target.id);
    setF({ name: target.name, role: target.role, designation: target.designation ?? '', departmentId: target.department?.id ?? '', isActive: target.isActive });
  }
  const save = useMutation({
    mutationFn: () => api(`/users/${target!.id}`, { method: 'PATCH', body: { name: f!.name.trim(), role: f!.role, designation: f!.designation.trim(), departmentId: f!.departmentId || null, isActive: f!.isActive } }),
    onSuccess: () => { toast.success('User updated'); invalidateWork(qc); onClose(); },
  });
  return (
    <Dialog
      open={!!target}
      onOpenChange={(o) => { if (!o) { onClose(); save.reset(); } }}
      title={`Edit ${target?.name ?? ''}`}
      description="Role changes take effect on the user's next request. Deactivated users are signed out immediately."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={() => save.mutate()} loading={save.isPending}>Save changes</Button></>}
    >
      {f && (
        <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <ErrorBanner error={save.error} />
          <Field label="Full name" required>{(p) => <Input {...p} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />}</Field>
          <Field label="Role" required>{(p) => <Select {...p} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{ORG_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>}</Field>
          <Field label="Designation">{(p) => <Input {...p} value={f.designation} onChange={(e) => setF({ ...f, designation: e.target.value })} />}</Field>
          <Field label="Department">{(p) => <Select {...p} value={f.departmentId} onChange={(e) => setF({ ...f, departmentId: e.target.value })}><option value="">None</option>{departments.data?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>}</Field>
          <Checkbox label="Account is active" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked })} />
        </form>
      )}
    </Dialog>
  );
}

function MembersSection() {
  const user = useUser();
  const qc = useQueryClient();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<OrgUser | null>(null);
  const [resent, setResent] = useState<string | null>(null);
  const list = useOrgUsers({ q: q || undefined, role: role || undefined, status: status || undefined });

  const resend = useMutation({
    mutationFn: (id: string) => api<{ inviteUrl?: string }>(`/users/${id}/resend-invite`, { method: 'POST' }),
    onSuccess: (r) => { toast.success('Invitation re-sent'); setResent(r.inviteUrl ?? null); qc.invalidateQueries({ queryKey: ['users'] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="search" aria-label="Filter members">
        <Input aria-label="Search people" placeholder="Search name or e-mail…" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />
        <Select aria-label="Role" value={role} onChange={(e) => setRole(e.target.value)} className="w-auto"><option value="">Any role</option>{ORG_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>
        <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className="w-auto"><option value="">Any status</option><option value="ACTIVE">Active</option><option value="INVITED">Invited</option><option value="INACTIVE">Deactivated</option></Select>
        <div className="flex-1" />
        {can.invite(user.role) && <Button onClick={() => setInviting(true)}><UserPlus className="h-4 w-4" aria-hidden /> Invite</Button>}
      </div>
      {resent && <InviteLink url={resent} />}
      {list.isLoading ? <Spinner /> : list.isError ? <ErrorBanner error={list.error} /> : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <caption className="sr-only">Members</caption>
              <thead className="border-b border-border bg-surface-2 text-left text-xs uppercase tracking-wide text-muted">
                <tr><th scope="col" className="px-4 py-2">Name</th><th scope="col" className="px-4 py-2">Role</th><th scope="col" className="px-4 py-2">Department / teams</th><th scope="col" className="px-4 py-2">Status</th><th scope="col" className="px-4 py-2"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {list.data!.items.map((u) => (
                  <tr key={u.id} className="hover:bg-surface-2">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3"><Avatar name={u.name} /><div className="min-w-0"><Link to={`/users/${u.id}`} className="font-medium text-primary hover:underline">{u.name}</Link><p className="truncate text-xs text-muted">{u.designation ? `${u.designation} · ` : ''}{u.email}</p></div></div>
                    </td>
                    <td className="px-4 py-3">{ROLE_LABEL[u.role]}</td>
                    <td className="px-4 py-3 text-muted">{[u.department?.name, ...u.teams.map((t) => t.name)].filter(Boolean).join(' · ') || '—'}</td>
                    <td className="px-4 py-3"><Badge className={STATUS_BADGE[u.status]}>{STATUS_LABEL[u.status]}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        {u.status === 'INVITED' && can.invite(user.role) && <Button size="sm" variant="ghost" onClick={() => resend.mutate(u.id)} loading={resend.isPending && resend.variables === u.id}>Resend invite</Button>}
                        {can.manageUsers(user.role) && <Button size="sm" variant="secondary" onClick={() => setEditing(u)}>Edit</Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-border px-4 py-2 text-sm text-muted">{list.data!.total} people</p>
        </Card>
      )}
      <InviteDialog open={inviting} onOpenChange={setInviting} />
      <EditUserDialog target={editing} onClose={() => setEditing(null)} />
    </>
  );
}

// -------------------------------------------------------------------- Teams
function TeamDialog({ open, onOpenChange, team }: { open: boolean; onOpenChange: (o: boolean) => void; team?: Team }) {
  const qc = useQueryClient();
  const toast = useToast();
  const departments = useDepartments();
  const users = useOrgUsers({});
  const leads = (users.data?.items ?? []).filter((u) => ['TEAM_LEAD', 'PROJECT_MANAGER', 'ORG_ADMIN'].includes(u.role) && u.status !== 'INACTIVE');
  const init = () => ({ name: team?.name ?? '', description: team?.description ?? '', departmentId: team?.department?.id ?? '', leadId: team?.leadId ?? '', memberIds: team?.members.map((m) => m.id) ?? [] });
  const [f, setF] = useState(init);
  const [seen, setSeen] = useState(false);
  if (open && !seen) { setSeen(true); setF(init()); }
  if (!open && seen) setSeen(false);

  const save = useMutation({
    mutationFn: async () => {
      const base = { name: f.name.trim(), description: f.description.trim() || undefined, departmentId: f.departmentId || undefined, leadId: f.leadId || undefined };
      if (!team) return api('/teams', { method: 'POST', body: { ...base, memberIds: f.memberIds } });
      await api(`/teams/${team.id}`, { method: 'PATCH', body: { ...base, departmentId: f.departmentId || null, leadId: f.leadId || null } });
      return api(`/teams/${team.id}/members`, { method: 'PUT', body: { userIds: f.memberIds } });
    },
    onSuccess: () => { toast.success(team ? 'Team updated' : 'Team created'); qc.invalidateQueries({ queryKey: ['teams'] }); onOpenChange(false); },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => { onOpenChange(o); if (!o) save.reset(); }}
      wide
      title={team ? `Edit ${team.name}` : 'Create team'}
      footer={<><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button onClick={() => save.mutate()} disabled={f.name.trim().length < 2} loading={save.isPending}>{team ? 'Save team' : 'Create team'}</Button></>}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2"><ErrorBanner error={save.error} /></div>
        <Field label="Team name" required>{(p) => <Input {...p} value={f.name} maxLength={100} onChange={(e) => setF({ ...f, name: e.target.value })} autoFocus />}</Field>
        <Field label="Department">{(p) => <Select {...p} value={f.departmentId} onChange={(e) => setF({ ...f, departmentId: e.target.value })}><option value="">None</option>{departments.data?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>}</Field>
        <Field label="Description" className="sm:col-span-2">{(p) => <Textarea {...p} value={f.description} maxLength={500} onChange={(e) => setF({ ...f, description: e.target.value })} className="min-h-[60px]" />}</Field>
        <Field label="Team lead" hint="Must be a Team Lead, Project Manager or Admin." className="sm:col-span-2">
          {(p) => <Select {...p} value={f.leadId} onChange={(e) => setF({ ...f, leadId: e.target.value })}><option value="">No lead</option>{leads.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}</Select>}
        </Field>
        <div className="sm:col-span-2"><p className="mb-1.5 text-sm font-medium">Members</p><MemberPicker selected={f.memberIds} onChange={(ids) => setF({ ...f, memberIds: ids })} lockedId={f.leadId || undefined} /></div>
      </div>
    </Dialog>
  );
}

function TeamsSection() {
  const user = useUser();
  const qc = useQueryClient();
  const toast = useToast();
  const teams = useTeams();
  const [editing, setEditing] = useState<Team | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Team | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => api(`/teams/${id}`, { method: 'DELETE' }),
    onSuccess: () => { toast.success('Team deleted'); setDeleting(null); qc.invalidateQueries({ queryKey: ['teams'] }); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <>
      {can.manageStructure(user.role) && <div className="mb-4 flex justify-end"><Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" aria-hidden /> Create team</Button></div>}
      {teams.isLoading ? <Spinner /> : teams.isError ? <ErrorBanner error={teams.error} /> : teams.data!.length === 0 ? (
        <Card><EmptyState title="No teams yet" description="Teams group people who work together, for example Backend or QA." /></Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {teams.data!.map((t) => (
            <li key={t.id}>
              <Card className="h-full">
                <CardHeader title={t.name} description={t.department?.name ?? 'No department'} action={<Badge>{t.memberCount} member{t.memberCount === 1 ? '' : 's'}</Badge>} />
                <div className="space-y-3 p-4 text-sm">
                  {t.description && <p className="text-muted">{t.description}</p>}
                  <p><span className="text-muted">Lead:</span> {t.lead ? <Link to={`/users/${t.lead.id}`} className="font-medium hover:underline">{t.lead.name}</Link> : '—'}</p>
                  <div className="flex flex-wrap gap-1.5">{t.members.slice(0, 8).map((m) => <Link key={m.id} to={`/users/${m.id}`} title={m.name}><Avatar name={m.name} size={28} /></Link>)}{t.members.length > 8 && <span className="self-center text-xs text-muted">+{t.members.length - 8}</span>}</div>
                  {can.manageStructure(user.role) && <div className="flex gap-2 pt-1"><Button size="sm" variant="secondary" onClick={() => setEditing(t)}>Edit</Button><Button size="sm" variant="ghost" onClick={() => setDeleting(t)}>Delete</Button></div>}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <TeamDialog key={editing === 'new' ? 'new' : (editing as Team | null)?.id ?? 'none'} open={!!editing} onOpenChange={(o) => !o && setEditing(null)} team={editing && editing !== 'new' ? editing : undefined} />
      <ConfirmDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)} title={`Delete ${deleting?.name ?? 'team'}?`} description="Members stay in the organization; only the team grouping is removed." confirmLabel="Delete team" danger loading={remove.isPending} onConfirm={() => deleting && remove.mutate(deleting.id)} />
    </>
  );
}

// -------------------------------------------------------------- Departments
function DepartmentsSection() {
  const user = useUser();
  const qc = useQueryClient();
  const toast = useToast();
  const list = useDepartments();
  const [name, setName] = useState('');
  const refresh = () => { qc.invalidateQueries({ queryKey: ['departments'] }); qc.invalidateQueries({ queryKey: ['users'] }); };
  const add = useMutation({ mutationFn: () => api('/departments', { method: 'POST', body: { name: name.trim() } }), onSuccess: () => { setName(''); toast.success('Department added'); refresh(); }, onError: (e) => toast.error(errorMessage(e)) });
  const remove = useMutation({ mutationFn: (id: string) => api(`/departments/${id}`, { method: 'DELETE' }), onSuccess: () => { toast.success('Department deleted'); refresh(); }, onError: (e) => toast.error(errorMessage(e)) });
  return (
    <Card>
      <CardHeader title="Departments" description="Departments group teams and employees (for example Engineering or HR)." />
      {can.manageStructure(user.role) && (
        <form className="flex gap-2 border-b border-border p-4" onSubmit={(e) => { e.preventDefault(); if (name.trim().length >= 2) add.mutate(); }}>
          <Input aria-label="New department name" placeholder="New department name" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          <Button type="submit" disabled={name.trim().length < 2} loading={add.isPending}>Add department</Button>
        </form>
      )}
      {list.isLoading ? <Spinner /> : list.data!.length === 0 ? <p className="p-4 text-sm text-muted">No departments yet.</p> : (
        <ul className="divide-y divide-border">
          {list.data!.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
              <div><p className="font-medium">{d.name}</p><p className="text-xs text-muted">{d.userCount} people · {d.teamCount} teams</p></div>
              {can.manageStructure(user.role) && <Button size="sm" variant="ghost" onClick={() => remove.mutate(d.id)} loading={remove.isPending && remove.variables === d.id}>Delete</Button>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ------------------------------------------------- UI-016 Employee profile
export function UserProfilePage() {
  const { id } = useParams<{ id: string }>();
  const q = useQuery({ queryKey: ['users', 'profile', id], queryFn: () => api<UserProfileData>(`/users/${id}`), retry: false });
  if (q.isLoading) return <Spinner label="Loading profile" />;
  if (q.isError || !q.data) return <ErrorBanner error={q.error ?? new Error('User not found')} />;
  const u = q.data;
  const stats: [string, number][] = [['Open tasks', u.stats.assignedOpen], ['In progress', u.stats.inProgress], ['Overdue', u.stats.overdue], ['Completed', u.stats.completed]];
  return (
    <>
      <PageHeader
        title={<span className="flex items-center gap-3"><Avatar name={u.name} size={44} />{u.name}</span>}
        description={`${ROLE_LABEL[u.role]}${u.designation ? ` · ${u.designation}` : ''} · ${u.email}`}
        actions={<Badge className={STATUS_BADGE[u.status]}>{STATUS_LABEL[u.status]}</Badge>}
      />
      <dl className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-border bg-surface p-4 shadow-card">
            <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
            <dd className={`mt-1 text-2xl font-semibold ${label === 'Overdue' && value ? 'text-danger' : ''}`}>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader title="Organization" />
          <dl className="space-y-2 p-4 text-sm">
            <div><dt className="text-xs text-muted">Department</dt><dd>{u.department?.name ?? '—'}</dd></div>
            <div><dt className="text-xs text-muted">Teams</dt><dd>{u.teams.length ? u.teams.map((t) => t.name).join(', ') : '—'}</dd></div>
            <div><dt className="text-xs text-muted">Projects</dt><dd className="flex flex-wrap gap-1">{u.projects.length ? u.projects.map((p) => <Link key={p.id} to={`/projects/${p.key}`} className="rounded bg-surface-2 px-2 py-0.5 text-primary hover:underline">{p.key}</Link>) : '—'}</dd></div>
            <div><dt className="text-xs text-muted">Last sign-in</dt><dd>{fmtDate(u.lastLoginAt)}</dd></div>
          </dl>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Task history" description="Most recently updated tasks assigned to this person (only projects you can see)." />
          {u.recentTasks.length === 0 ? <p className="p-4 text-sm text-muted">No tasks yet.</p> : (
            <ul className="divide-y divide-border">
              {u.recentTasks.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm">
                  <Link to={`/issues/${t.key}`} className="font-medium text-primary hover:underline">{t.key}</Link>
                  <span className="min-w-0 flex-1 truncate">{t.summary}</span>
                  <StatusBadge status={{ id: '', name: t.status.name, category: t.status.category }} />
                  <PriorityBadge priority={t.priority} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
