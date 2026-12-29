import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Eye, EyeOff, Pencil, Plus, RotateCcw, Send, Trash2, UserRoundX } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth, useUser } from '@/auth/AuthContext';
import { IssueFormDialog } from '@/components/issues/IssueForm';
import { IssueTable } from '@/components/issues/IssueTable';
import { DueDate, IssueFilterBar, PriorityBadge, StatusBadge, TypeIcon } from '@/components/issues/shared';
import { useToast } from '@/components/toast';
import { Avatar, Badge, Button, Card, CardHeader, ConfirmDialog, Dialog, ErrorBanner, Field, Input, PageHeader, Select, Spinner, Tabs, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { can, HISTORY_FIELD_LABEL, PRIORITIES, PRIORITY_LABEL, TYPE_META } from '@/lib/constants';
import { invalidateWork, toIssueQuery, useFilterParams, useProject } from '@/lib/hooks';
import type { IssueDetail } from '@/lib/types';
import { cn, errorMessage, fmtDate, timeAgo } from '@/lib/utils';

// ------------------------------------------------------------------ My Tasks
export function MyTasksPage() {
  const user = useUser();
  const { value, set, reset } = useFilterParams({ statusCategory: 'OPEN' });
  const [creating, setCreating] = useState(false);
  return (
    <>
      <PageHeader
        title="My Tasks"
        description="Work assigned to you. Open a task to update progress, comment, or send it for review."
        actions={can.createIssue(user.role) && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden /> Create task</Button>}
      />
      <IssueFilterBar value={value} onChange={set} onReset={reset} showAssignee={false} />
      <IssueTable query={{ ...toIssueQuery(value), assigneeId: 'me' }} emptyTitle="Nothing assigned to you" emptyHint="Tasks assigned to you will show up here." />
      <IssueFormDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}

// ---------------------------------------------------------------- All Issues
export function AllIssuesPage() {
  const user = useUser();
  const { value, set, reset } = useFilterParams();
  const [creating, setCreating] = useState(false);
  const project = useProject(value.projectId && value.projectId !== 'ANY' ? value.projectId : undefined);
  return (
    <>
      <PageHeader
        title="All Issues"
        description="Search and filter every task you can see. Filters combine with AND; the URL can be shared."
        actions={can.createIssue(user.role) && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" aria-hidden /> Create task</Button>}
      />
      <IssueFilterBar value={value} onChange={set} onReset={reset} />
      <IssueTable
        query={toIssueQuery(value)}
        statuses={project.data?.statuses}
        assignees={can.assign(user.role) ? project.data?.members : undefined}
      />
      <IssueFormDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}

// -------------------------------------------------------------- Issue detail
function SideRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[110px_1fr] items-center gap-2 py-2 text-sm">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export function IssueDetailPage() {
  const { key } = useParams<{ key: string }>();
  const user = useUser();
  const { user: me } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const toast = useToast();

  const [tab, setTab] = useState<'comments' | 'history'>('comments');
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState('');
  const [comment, setComment] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reassign, setReassign] = useState(false);
  const [reason, setReason] = useState('');
  const [subtask, setSubtask] = useState(false);

  const q = useQuery({ queryKey: ['issue', key], queryFn: () => api<IssueDetail>(`/issues/${key}`), retry: false });
  const issue = q.data;
  const project = useProject(issue?.project.key);

  const after = (data?: IssueDetail) => {
    if (data) qc.setQueryData(['issue', key], data);
    invalidateWork(qc);
  };
  const onError = (e: unknown) => toast.error(errorMessage(e));

  const patch = useMutation({ mutationFn: (body: Record<string, unknown>) => api<IssueDetail>(`/issues/${key}`, { method: 'PATCH', body }), onSuccess: after, onError });
  const addComment = useMutation({
    mutationFn: (body: string) => api(`/issues/${key}/comments`, { method: 'POST', body: { body } }),
    onSuccess: () => {
      setComment('');
      invalidateWork(qc);
    },
    onError,
  });
  const reopen = useMutation({ mutationFn: () => api<IssueDetail>(`/issues/${key}/reopen`, { method: 'POST' }), onSuccess: (d) => { after(d); toast.success('Task reopened'); }, onError });
  const duplicate = useMutation({ mutationFn: () => api<IssueDetail>(`/issues/${key}/duplicate`, { method: 'POST' }), onSuccess: (d) => { invalidateWork(qc); toast.success(`Created ${d.key}`); navigate(`/issues/${d.key}`); }, onError });
  const watch = useMutation({ mutationFn: (on: boolean) => api(`/issues/${key}/watch`, { method: on ? 'POST' : 'DELETE' }), onSuccess: () => invalidateWork(qc), onError });
  const remove = useMutation({ mutationFn: () => api(`/issues/${key}`, { method: 'DELETE' }), onSuccess: () => { invalidateWork(qc); toast.success('Task deleted'); navigate(`/projects/${issue!.project.key}`); }, onError });
  const requestReassign = useMutation({
    mutationFn: () => api<{ notified: number }>(`/issues/${key}/request-reassignment`, { method: 'POST', body: { reason: reason.trim() || undefined } }),
    onSuccess: (r) => {
      toast.success(`Request sent to ${r.notified} ${r.notified === 1 ? 'person' : 'people'}`);
      setReassign(false);
      setReason('');
      invalidateWork(qc);
    },
    onError,
  });

  if (q.isLoading) return <Spinner label="Loading task" />;
  if (q.isError || !issue) return <ErrorBanner error={q.error ?? new Error('Task not found')} />;
  const perm = issue.permissions;
  const memberOptions = project.data?.members ?? [];
  const canSubtask = perm.canEdit && issue.type !== 'SUBTASK';
  const childLabel = issue.type === 'EPIC' ? 'Child issues' : 'Subtasks';

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted">
        <Link to="/projects" className="hover:underline">Projects</Link> / <Link to={`/projects/${issue.project.key}`} className="hover:underline">{issue.project.name}</Link> / <span className="text-fg">{issue.key}</span>
      </nav>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="mb-1 flex items-center gap-2 text-sm text-muted">
            <TypeIcon type={issue.type} /> {TYPE_META[issue.type].label} · {issue.key}
            {issue.parent && <>· in <Link to={`/issues/${issue.parent.key}`} className="text-primary hover:underline">{issue.parent.key}</Link></>}
          </p>
          {editingTitle ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (titleDraft.trim() && titleDraft.trim() !== issue.summary) patch.mutate({ summary: titleDraft.trim() });
                setEditingTitle(false);
              }}
            >
              <Input aria-label="Summary" value={titleDraft} maxLength={250} onChange={(e) => setTitleDraft(e.target.value)} autoFocus />
              <Button type="submit">Save</Button>
              <Button variant="secondary" onClick={() => setEditingTitle(false)}>Cancel</Button>
            </form>
          ) : (
            <h1 className="flex items-start gap-2 text-xl font-semibold tracking-tight">
              <span>{issue.summary}</span>
              {perm.canEdit && (
                <button className="mt-1 rounded p-1 text-muted hover:bg-surface-2" aria-label="Edit summary" onClick={() => { setTitleDraft(issue.summary); setEditingTitle(true); }}>
                  <Pencil className="h-4 w-4" />
                </button>
              )}
            </h1>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => watch.mutate(!issue.isWatching)} loading={watch.isPending}>
            {issue.isWatching ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
            {issue.isWatching ? 'Unwatch' : 'Watch'}
          </Button>
          {perm.canReopen && <Button variant="secondary" size="sm" onClick={() => reopen.mutate()} loading={reopen.isPending}><RotateCcw className="h-4 w-4" aria-hidden /> Reopen</Button>}
          {perm.canRequestReassignment && <Button variant="secondary" size="sm" onClick={() => setReassign(true)}><UserRoundX className="h-4 w-4" aria-hidden /> Request reassignment</Button>}
          {me && can.createIssue(me.role) && !issue.project.archived && <Button variant="secondary" size="sm" onClick={() => duplicate.mutate()} loading={duplicate.isPending}><Copy className="h-4 w-4" aria-hidden /> Duplicate</Button>}
          {perm.canDelete && <Button variant="danger" size="sm" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" aria-hidden /> Delete</Button>}
        </div>
      </div>

      {issue.project.archived && <p className="mb-4 rounded-md bg-warn-soft px-3 py-2 text-sm text-warn" role="status">This project is archived, so its tasks are read-only.</p>}

      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader title="Description" action={perm.canEdit && !editingDesc && <Button size="sm" variant="ghost" onClick={() => { setDescDraft(issue.description ?? ''); setEditingDesc(true); }}><Pencil className="h-3.5 w-3.5" aria-hidden /> Edit</Button>} />
            <div className="p-4">
              {editingDesc ? (
                <div className="space-y-3">
                  <Textarea aria-label="Description" value={descDraft} onChange={(e) => setDescDraft(e.target.value)} className="min-h-[160px]" autoFocus />
                  <div className="flex gap-2">
                    <Button onClick={() => { patch.mutate({ description: descDraft.trim() || null }); setEditingDesc(false); }}>Save</Button>
                    <Button variant="secondary" onClick={() => setEditingDesc(false)}>Cancel</Button>
                  </div>
                </div>
              ) : issue.description ? (
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{issue.description}</p>
              ) : (
                <p className="text-sm text-muted">No description yet.</p>
              )}
            </div>
          </Card>

          {(issue.subtasks.length > 0 || canSubtask || issue.type === 'EPIC') && (
            <Card>
              <CardHeader title={`${childLabel} (${issue.subtasks.length})`} action={(canSubtask || (issue.type === 'EPIC' && perm.canEdit)) && <Button size="sm" variant="secondary" onClick={() => setSubtask(true)}><Plus className="h-3.5 w-3.5" aria-hidden /> Add</Button>} />
              {issue.subtasks.length === 0 ? (
                <p className="p-4 text-sm text-muted">Nothing here yet.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {issue.subtasks.map((s) => (
                    <li key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-2 text-sm">
                      <TypeIcon type={s.type} />
                      <Link to={`/issues/${s.key}`} className="font-medium text-primary hover:underline">{s.key}</Link>
                      <span className="min-w-0 flex-1 truncate">{s.summary}</span>
                      <StatusBadge status={s.status} />
                      {s.assignee && <Avatar name={s.assignee.name} size={22} />}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          <Card>
            <div className="px-4 pt-3">
              <Tabs tabs={[{ id: 'comments', label: 'Comments', count: issue.comments.length }, { id: 'history', label: 'History', count: issue.history.length }]} value={tab} onChange={setTab} />
            </div>
            <div className="px-4 pb-4">
              {tab === 'comments' ? (
                <div className="space-y-4">
                  {issue.comments.length === 0 && <p className="text-sm text-muted">No comments yet.</p>}
                  <ul className="space-y-4">
                    {issue.comments.map((c) => (
                      <li key={c.id} className="flex gap-3">
                        <Avatar name={c.author.name} />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm"><span className="font-medium">{c.author.name}</span> <span className="text-xs text-muted">{timeAgo(c.createdAt)}</span></p>
                          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{c.body}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  {perm.canComment && (
                    <form
                      className="space-y-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (comment.trim()) addComment.mutate(comment.trim());
                      }}
                    >
                      <Textarea aria-label="Add a comment" placeholder="Add a comment…" value={comment} maxLength={5000} onChange={(e) => setComment(e.target.value)} />
                      <Button type="submit" size="sm" disabled={!comment.trim()} loading={addComment.isPending}><Send className="h-3.5 w-3.5" aria-hidden /> Comment</Button>
                    </form>
                  )}
                </div>
              ) : issue.history.length === 0 ? (
                <p className="text-sm text-muted">No changes recorded.</p>
              ) : (
                <ol className="space-y-3">
                  {issue.history.map((h) => (
                    <li key={h.id} className="text-sm">
                      <span className="font-medium">{h.actor.name}</span> {HISTORY_FIELD_LABEL[h.field] ?? `changed ${h.field}`}
                      {h.field !== 'created' && (h.oldValue !== null || h.newValue !== null) && (
                        <span className="text-muted"> — <span className="line-through decoration-muted/60">{h.oldValue ?? 'none'}</span> → <span className="font-medium text-fg">{h.newValue ?? 'none'}</span></span>
                      )}
                      <span className="ml-2 text-xs text-muted">{timeAgo(h.createdAt)}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader title="Details" />
            <dl className="divide-y divide-border px-4">
              <SideRow label="Status">
                {perm.canEdit ? (
                  <Select aria-label="Status" value={issue.status.id} onChange={(e) => patch.mutate({ statusId: e.target.value })} disabled={patch.isPending}>
                    {issue.statuses.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </Select>
                ) : <StatusBadge status={issue.status} />}
              </SideRow>
              <SideRow label="Assignee">
                {perm.canAssign ? (
                  <Select aria-label="Assignee" value={issue.assignee?.id ?? ''} onChange={(e) => patch.mutate({ assigneeId: e.target.value || null })} disabled={patch.isPending}>
                    <option value="">Unassigned</option>
                    {memberOptions.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </Select>
                ) : issue.assignee ? (
                  <span className="inline-flex items-center gap-2"><Avatar name={issue.assignee.name} size={22} />{issue.assignee.name}</span>
                ) : perm.canEdit && !issue.assignee ? (
                  <Button size="sm" variant="secondary" onClick={() => patch.mutate({ assigneeId: user.id })}>Assign to me</Button>
                ) : <span className="text-muted">Unassigned</span>}
              </SideRow>
              <SideRow label="Reporter"><span className="inline-flex items-center gap-2"><Avatar name={issue.reporter.name} size={22} />{issue.reporter.name}</span></SideRow>
              <SideRow label="Priority">
                {perm.canEdit ? (
                  <Select aria-label="Priority" value={issue.priority} onChange={(e) => patch.mutate({ priority: e.target.value })} disabled={patch.isPending}>
                    {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABEL[p]}</option>)}
                  </Select>
                ) : <PriorityBadge priority={issue.priority} />}
              </SideRow>
              <SideRow label="Start date">
                {perm.canEdit ? <Input key={`s${issue.updatedAt}`} type="date" aria-label="Start date" defaultValue={issue.startDate ?? ''} onChange={(e) => patch.mutate({ startDate: e.target.value || null })} /> : fmtDate(issue.startDate)}
              </SideRow>
              <SideRow label="Due date">
                {perm.canEdit ? <Input key={`d${issue.updatedAt}`} type="date" aria-label="Due date" defaultValue={issue.dueDate ?? ''} onChange={(e) => patch.mutate({ dueDate: e.target.value || null })} /> : <DueDate date={issue.dueDate} overdue={issue.isOverdue} />}
              </SideRow>
              <SideRow label="Estimate">
                {perm.canEdit ? (
                  <Input key={`e${issue.updatedAt}`} type="number" min={0} step="0.25" aria-label="Estimate in hours" defaultValue={issue.estimateHours ?? ''} onBlur={(e) => { const v = e.target.value === '' ? null : Number(e.target.value); if (v !== issue.estimateHours) patch.mutate({ estimateHours: v }); }} />
                ) : issue.estimateHours !== null ? `${issue.estimateHours} h` : '—'}
              </SideRow>
              <SideRow label="Labels">
                {perm.canEdit ? (
                  <Input key={`l${issue.updatedAt}`} aria-label="Labels (comma separated)" placeholder="api, login" defaultValue={issue.labels.join(', ')} onBlur={(e) => { const next = e.target.value.split(',').map((l) => l.trim()).filter(Boolean); if (next.join(',').toLowerCase() !== issue.labels.join(',')) patch.mutate({ labels: next }); }} />
                ) : issue.labels.length ? <span className="flex flex-wrap gap-1">{issue.labels.map((l) => <Badge key={l}>{l}</Badge>)}</span> : '—'}
              </SideRow>
            </dl>
          </Card>
          <Card>
            <CardHeader title="Activity" />
            <dl className="divide-y divide-border px-4">
              <SideRow label="Created">{fmtDate(issue.createdAt)}</SideRow>
              <SideRow label="Updated">{timeAgo(issue.updatedAt)}</SideRow>
              <SideRow label="Completed">{fmtDate(issue.completedAt)}</SideRow>
              <SideRow label="Watchers">{issue.watchers.length ? issue.watchers.map((w) => w.name).join(', ') : '—'}</SideRow>
            </dl>
          </Card>
        </aside>
      </div>

      <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} title={`Delete ${issue.key}?`} description="The task will be removed from boards and lists. This action is recorded in the audit log." confirmLabel="Delete task" danger loading={remove.isPending} onConfirm={() => remove.mutate()} />
      <Dialog
        open={reassign}
        onOpenChange={setReassign}
        title="Request reassignment"
        description="Your project manager and team leads will be notified. You stay the assignee until one of them changes it."
        footer={<><Button variant="secondary" onClick={() => setReassign(false)}>Cancel</Button><Button onClick={() => requestReassign.mutate()} loading={requestReassign.isPending}>Send request</Button></>}
      >
        <Field label="Reason (optional)">{(p) => <Textarea {...p} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />}</Field>
        <ErrorBanner error={requestReassign.error} />
      </Dialog>
      <IssueFormDialog
        open={subtask}
        onOpenChange={setSubtask}
        projectKey={issue.project.key}
        defaults={{ type: issue.type === 'EPIC' ? 'TASK' : 'SUBTASK', parentId: issue.id }}
      />
      {!perm.canEdit && !issue.project.archived && (
        <p className={cn('mt-4 text-xs text-muted')}>You have read-only access to this task.</p>
      )}
    </>
  );
}
