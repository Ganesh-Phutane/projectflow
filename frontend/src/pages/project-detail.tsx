import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Pencil, Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useUser } from '@/auth/AuthContext';
import { IssueFormDialog } from '@/components/issues/IssueForm';
import { IssueTable } from '@/components/issues/IssueTable';
import { IssueFilterBar } from '@/components/issues/shared';
import { KanbanBoard } from '@/components/issues/KanbanBoard';
import { MemberPicker, ProjectFormDialog } from '@/components/projects/ProjectForm';
import { ProjectReportView } from '@/components/projects/ProjectReportView';
import { useToast } from '@/components/toast';
import { Avatar, Badge, Button, Card, CardHeader, ConfirmDialog, Dialog, ErrorBanner, PageHeader, ProgressBar, Spinner, Tabs } from '@/components/ui';
import { api } from '@/lib/api';
import { can, HEALTH_META, PRIORITY_LABEL, PROJECT_CATEGORY_LABEL, PROJECT_STATUS_LABEL, ROLE_LABEL } from '@/lib/constants';
import { invalidateWork, toIssueQuery, useFilterParams, useProject } from '@/lib/hooks';
import type { ActivityItem, ProjectDetail } from '@/lib/types';
import { errorMessage, fmtDate, timeAgo } from '@/lib/utils';

type TabId = 'board' | 'list' | 'reports' | 'members' | 'activity';

export function ProjectDetailPage() {
  const { key } = useParams<{ key: string }>();
  const user = useUser();
  const [sp, setSp] = useSearchParams();
  const qc = useQueryClient();
  const toast = useToast();
  const project = useProject(key);
  const [editing, setEditing] = useState(false);
  const [creating, setCreating] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);

  const archive = useMutation({
    mutationFn: (archived: boolean) => api<ProjectDetail>(`/projects/${key}/${archived ? 'archive' : 'restore'}`, { method: 'POST' }),
    onSuccess: (p) => {
      toast.success(p.archivedAt ? 'Project archived' : 'Project restored');
      setConfirmArchive(false);
      invalidateWork(qc);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (project.isLoading) return <Spinner label="Loading project" />;
  if (project.isError || !project.data) return <ErrorBanner error={project.error ?? new Error('Project not found')} />;
  const p = project.data;
  const showReports = can.viewReports(user.role);
  const tabs: { id: TabId; label: string }[] = [
    { id: 'board', label: 'Board' },
    { id: 'list', label: 'List' },
    ...(showReports ? [{ id: 'reports' as const, label: 'Reports' }] : []),
    { id: 'members', label: `Members (${p.members.length})` },
    { id: 'activity', label: 'Activity' },
  ];
  const requested = (sp.get('tab') as TabId | null) ?? 'board';
  const tab = tabs.some((t) => t.id === requested) ? requested : 'board';
  const health = HEALTH_META[p.progress.health];

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted">
        <Link to="/projects" className="hover:underline">Projects</Link> / <span className="text-fg">{p.key}</span>
      </nav>
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-2">
            {p.name}
            <Badge className="bg-surface-2 text-muted">{p.key}</Badge>
            {p.archivedAt && <Badge className="bg-warn-soft text-warn">Archived</Badge>}
          </span>
        }
        description={p.description || undefined}
        actions={
          <>
            {p.permissions.canCreateIssue && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden /> Create task</Button>}
            {p.permissions.canEdit && <Button variant="secondary" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" aria-hidden /> Edit</Button>}
            {p.permissions.canArchive && (
              p.archivedAt ? (
                <Button variant="secondary" onClick={() => archive.mutate(false)} loading={archive.isPending}><ArchiveRestore className="h-4 w-4" aria-hidden /> Restore</Button>
              ) : (
                <Button variant="secondary" onClick={() => setConfirmArchive(true)}><Archive className="h-4 w-4" aria-hidden /> Archive</Button>
              )
            )}
          </>
        }
      />

      <Card className="mb-5 p-4">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-5">
          <div><dt className="text-xs text-muted">Status</dt><dd className="font-medium">{PROJECT_STATUS_LABEL[p.status]}</dd></div>
          <div><dt className="text-xs text-muted">Health</dt><dd><Badge className={health.className}>{health.label}</Badge></dd></div>
          <div><dt className="text-xs text-muted">Manager</dt><dd className="font-medium">{p.manager.name}</dd></div>
          <div><dt className="text-xs text-muted">Schedule</dt><dd>{fmtDate(p.startDate)} → {fmtDate(p.endDate)}</dd></div>
          <div><dt className="text-xs text-muted">Category · Priority</dt><dd>{PROJECT_CATEGORY_LABEL[p.category]} · {PRIORITY_LABEL[p.priority]}</dd></div>
        </dl>
        <div className="mt-4 flex items-center gap-3">
          <ProgressBar value={p.progress.percent} label={`${p.name} completion`} />
          <span className="whitespace-nowrap text-sm text-muted">{p.progress.percent}% · {p.progress.done}/{p.progress.total} done{p.progress.overdue ? ` · ${p.progress.overdue} overdue` : ''}</span>
        </div>
      </Card>

      <Tabs tabs={tabs} value={tab} onChange={(id) => setSp({ tab: id }, { replace: true })} />

      {tab === 'board' && <KanbanBoard project={p} />}
      {tab === 'list' && <ProjectList project={p} />}
      {tab === 'reports' && <ProjectReportView projectKey={p.key} />}
      {tab === 'members' && <MembersTab project={p} />}
      {tab === 'activity' && <ActivityTab projectKey={p.key} />}

      <ProjectFormDialog open={editing} onOpenChange={setEditing} project={p} />
      <IssueFormDialog open={creating} onOpenChange={setCreating} projectKey={p.key} />
      <ConfirmDialog
        open={confirmArchive}
        onOpenChange={setConfirmArchive}
        title={`Archive ${p.key}?`}
        description="Archived projects become read-only and disappear from default lists. You can restore them at any time."
        confirmLabel="Archive project"
        loading={archive.isPending}
        onConfirm={() => archive.mutate(true)}
      />
    </>
  );
}

function ProjectList({ project }: { project: ProjectDetail }) {
  const user = useUser();
  const { value, set, reset } = useFilterParams();
  return (
    <>
      <IssueFilterBar value={value} onChange={set} onReset={reset} showProject={false} people={project.members} />
      <IssueTable
        showProject={false}
        query={{ ...toIssueQuery(value), projectId: project.key }}
        statuses={project.statuses}
        assignees={can.assign(user.role) ? project.members : undefined}
        emptyTitle="No tasks in this project yet"
        emptyHint="Create the first task to get started."
      />
    </>
  );
}

function MembersTab({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>([]);
  const save = useMutation({
    mutationFn: () => api<ProjectDetail>(`/projects/${project.key}/members`, { method: 'PUT', body: { memberIds: ids } }),
    onSuccess: () => {
      toast.success('Members updated');
      setOpen(false);
      invalidateWork(qc);
    },
  });
  return (
    <Card>
      <CardHeader
        title="Project members"
        description="People who can see a private project and be assigned its tasks."
        action={
          project.permissions.canManageMembers && (
            <Button size="sm" onClick={() => { setIds(project.members.map((m) => m.id)); save.reset(); setOpen(true); }}>
              <Users className="h-3.5 w-3.5" aria-hidden /> Manage members
            </Button>
          )
        }
      />
      <ul className="divide-y divide-border">
        {project.members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 px-4 py-3">
            <Avatar name={m.name} />
            <div className="min-w-0 flex-1">
              <Link to={`/users/${m.id}`} className="font-medium hover:underline">{m.name}</Link>
              <p className="truncate text-xs text-muted">{m.designation ?? m.email}</p>
            </div>
            {m.id === project.manager.id && <Badge className="bg-primary-soft text-primary">Project manager</Badge>}
            {m.role && <Badge>{ROLE_LABEL[m.role]}</Badge>}
          </li>
        ))}
      </ul>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Manage members"
        description="Members who still have open tasks in this project cannot be removed until those tasks are reassigned."
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => save.mutate()} loading={save.isPending}>Save members</Button></>}
      >
        <div className="space-y-3">
          <ErrorBanner error={save.error} />
          <MemberPicker selected={ids} onChange={setIds} lockedId={project.manager.id} />
        </div>
      </Dialog>
    </Card>
  );
}

function ActivityTab({ projectKey }: { projectKey: string }) {
  const q = useQuery({ queryKey: ['activity', projectKey], queryFn: () => api<ActivityItem[]>(`/projects/${projectKey}/activity`) });
  if (q.isLoading) return <Spinner />;
  if (q.isError) return <ErrorBanner error={q.error} />;
  return (
    <Card>
      <CardHeader title="Recent activity" description="Task changes and project updates, newest first." />
      {q.data!.length === 0 ? (
        <p className="p-4 text-sm text-muted">No activity yet.</p>
      ) : (
        <ol className="divide-y divide-border">
          {q.data!.map((a) => (
            <li key={a.id} className="flex items-start gap-3 px-4 py-3 text-sm">
              <Avatar name={a.actor?.name ?? 'System'} size={26} />
              <p className="min-w-0 flex-1">
                <span className="font-medium">{a.actor?.name ?? 'System'}</span> {a.text}
                {a.issueKey && <> (<Link to={`/issues/${a.issueKey}`} className="text-primary underline underline-offset-2">{a.issueKey}</Link>)</>}
                {a.field && a.field !== 'created' && (a.from || a.to) && <span className="text-muted"> — {a.from ?? 'none'} → {a.to ?? 'none'}</span>}
              </p>
              <span className="whitespace-nowrap text-xs text-muted">{timeAgo(a.at)}</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
