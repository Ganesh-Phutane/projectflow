import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useAuth } from '@/auth/AuthContext';
import { useToast } from '@/components/toast';
import { Button, Dialog, ErrorBanner, Field, Input, Select, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { can, ISSUE_TYPES, PRIORITIES, PRIORITY_LABEL, TYPE_META } from '@/lib/constants';
import { invalidateWork, useProject, useProjectsList } from '@/lib/hooks';
import type { Issue, IssueDetail, IssueType, Page, Priority } from '@/lib/types';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** project key to preselect */
  projectKey?: string;
  defaults?: { type?: IssueType; parentId?: string };
  onCreated?: (issue: IssueDetail) => void;
}

interface FormState {
  projectKey: string;
  type: IssueType;
  summary: string;
  description: string;
  priority: Priority;
  assigneeId: string;
  parentId: string;
  startDate: string;
  dueDate: string;
  estimateHours: string;
  labels: string;
}

const blank = (projectKey = '', type: IssueType = 'TASK', parentId = ''): FormState => ({
  projectKey,
  type,
  summary: '',
  description: '',
  priority: 'MEDIUM',
  assigneeId: '',
  parentId,
  startDate: '',
  dueDate: '',
  estimateHours: '',
  labels: '',
});

/** Create task / bug / story / epic / subtask (UI-009). Server rules are authoritative; this just guides input. */
export function IssueFormDialog({ open, onOpenChange, projectKey, defaults, onCreated }: Props) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [f, setF] = useState<FormState>(blank(projectKey, defaults?.type, defaults?.parentId));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    if (open) {
      setF(blank(projectKey, defaults?.type, defaults?.parentId));
      setErrors({});
    }
  }, [open, projectKey, defaults?.type, defaults?.parentId]);

  const projects = useProjectsList({});
  const project = useProject(f.projectKey || undefined);
  const parentTypes = f.type === 'SUBTASK' ? 'TASK,STORY,BUG,ENHANCEMENT,TEST_TASK' : 'EPIC';
  const parents = useQuery({
    queryKey: ['issues', 'parents', f.projectKey, parentTypes],
    queryFn: () => api<Page<Issue>>('/issues', { query: { projectId: f.projectKey, type: parentTypes, pageSize: 200, sort: 'number', order: 'asc' } }),
    enabled: open && !!f.projectKey && f.type !== 'EPIC',
  });

  const canAssign = user ? can.assign(user.role) : false;
  const create = useMutation({
    mutationFn: (body: Record<string, unknown>) => api<IssueDetail>('/issues', { method: 'POST', body }),
    onSuccess: (issue) => {
      toast.success(`Created ${issue.key}`);
      invalidateWork(qc);
      onOpenChange(false);
      onCreated?.(issue);
    },
  });

  const submit = () => {
    const e: typeof errors = {};
    if (!project.data) e.projectKey = 'Choose a project';
    if (!f.summary.trim()) e.summary = 'Enter a summary';
    if (f.type === 'SUBTASK' && !f.parentId) e.parentId = 'A subtask needs a parent task';
    if (f.startDate && f.dueDate && f.dueDate < f.startDate) e.dueDate = 'Due date cannot be before the start date';
    if (f.estimateHours && (Number.isNaN(Number(f.estimateHours)) || Number(f.estimateHours) < 0)) e.estimateHours = 'Enter a positive number of hours';
    setErrors(e);
    if (Object.keys(e).length) return;
    create.mutate({
      projectId: project.data!.id,
      type: f.type,
      summary: f.summary.trim(),
      description: f.description.trim() || undefined,
      priority: f.priority,
      assigneeId: f.assigneeId || undefined,
      parentId: f.parentId || undefined,
      startDate: f.startDate || undefined,
      dueDate: f.dueDate || undefined,
      estimateHours: f.estimateHours ? Number(f.estimateHours) : undefined,
      labels: f.labels.split(',').map((l) => l.trim()).filter(Boolean),
    });
  };

  const assignable = project.data?.members ?? [];

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      wide
      title={f.type === 'SUBTASK' ? 'Create subtask' : 'Create task'}
      description="Fields marked * are required."
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={create.isPending}>
            Create
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        noValidate
      >
        <div className="sm:col-span-2">
          <ErrorBanner error={create.error} />
        </div>
        <Field label="Project" required error={errors.projectKey}>
          {(p) => (
            <Select {...p} value={f.projectKey} onChange={(e) => setF({ ...f, projectKey: e.target.value, assigneeId: '', parentId: '' })} disabled={!!projectKey}>
              <option value="">Select a project…</option>
              {projects.data?.items.map((pr) => (
                <option key={pr.id} value={pr.key}>
                  {pr.key} – {pr.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Type" required>
          {(p) => (
            <Select {...p} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as IssueType, parentId: '' })}>
              {ISSUE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_META[t].label} – {TYPE_META[t].hint}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Summary" required error={errors.summary} className="sm:col-span-2">
          {(p) => <Input {...p} value={f.summary} maxLength={250} onChange={(e) => set('summary', e.target.value)} autoFocus />}
        </Field>
        <Field label="Description" className="sm:col-span-2">
          {(p) => <Textarea {...p} value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="What needs to be done? Include acceptance criteria." />}
        </Field>
        <Field label="Priority">
          {(p) => (
            <Select {...p} value={f.priority} onChange={(e) => set('priority', e.target.value as Priority)}>
              {PRIORITIES.map((x) => (
                <option key={x} value={x}>
                  {PRIORITY_LABEL[x]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Assignee" hint={!canAssign ? 'Members can only assign tasks to themselves.' : undefined}>
          {(p) => (
            <Select {...p} value={f.assigneeId} onChange={(e) => set('assigneeId', e.target.value)}>
              <option value="">Unassigned</option>
              {assignable
                .filter((m) => canAssign || m.id === user?.id)
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </Select>
          )}
        </Field>
        {f.type !== 'EPIC' && (
          <Field label={f.type === 'SUBTASK' ? 'Parent task' : 'Epic'} required={f.type === 'SUBTASK'} error={errors.parentId} className="sm:col-span-2">
            {(p) => (
              <Select {...p} value={f.parentId} onChange={(e) => set('parentId', e.target.value)}>
                <option value="">{f.type === 'SUBTASK' ? 'Select a parent task…' : 'No epic'}</option>
                {parents.data?.items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.key} – {i.summary}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label="Start date">{(p) => <Input type="date" {...p} value={f.startDate} onChange={(e) => set('startDate', e.target.value)} />}</Field>
        <Field label="Due date" error={errors.dueDate}>
          {(p) => <Input type="date" {...p} value={f.dueDate} onChange={(e) => set('dueDate', e.target.value)} />}
        </Field>
        <Field label="Estimate (hours)" error={errors.estimateHours}>
          {(p) => <Input type="number" min={0} step="0.25" {...p} value={f.estimateHours} onChange={(e) => set('estimateHours', e.target.value)} />}
        </Field>
        <Field label="Labels" hint="Comma separated, e.g. api, login">
          {(p) => <Input {...p} value={f.labels} onChange={(e) => set('labels', e.target.value)} />}
        </Field>
      </form>
    </Dialog>
  );
}
