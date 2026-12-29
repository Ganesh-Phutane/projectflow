import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUser } from '@/auth/AuthContext';
import { useToast } from '@/components/toast';
import { Button, Dialog, ErrorBanner, Field, Input, Select, Textarea } from '@/components/ui';
import { api } from '@/lib/api';
import { PRIORITIES, PRIORITY_LABEL, PROJECT_CATEGORIES, PROJECT_CATEGORY_LABEL, PROJECT_STATUSES, PROJECT_STATUS_LABEL, VISIBILITY_LABEL } from '@/lib/constants';
import { invalidateWork, useOrgUsers } from '@/lib/hooks';
import type { Priority, ProjectCategory, ProjectDetail, ProjectStatus, Visibility } from '@/lib/types';
import { todayISO } from '@/lib/utils';

interface FormState {
  name: string;
  key: string;
  description: string;
  managerId: string;
  category: ProjectCategory;
  priority: Priority;
  status: ProjectStatus;
  startDate: string;
  endDate: string;
  visibility: Visibility;
  memberIds: string[];
}

const blank = (managerId: string): FormState => ({
  name: '',
  key: '',
  description: '',
  managerId,
  category: 'SOFTWARE_DEVELOPMENT',
  priority: 'MEDIUM',
  status: 'ACTIVE',
  startDate: todayISO(),
  endDate: '',
  visibility: 'PRIVATE',
  memberIds: [],
});

const fromProject = (p: ProjectDetail): FormState => ({
  name: p.name,
  key: p.key,
  description: p.description ?? '',
  managerId: p.manager.id,
  category: p.category,
  priority: p.priority,
  status: p.status,
  startDate: p.startDate.slice(0, 10),
  endDate: p.endDate?.slice(0, 10) ?? '',
  visibility: p.visibility,
  memberIds: p.members.map((m) => m.id),
});

/** Member picker used by the project form and the Members tab. */
export function MemberPicker({ selected, onChange, lockedId }: { selected: string[]; onChange: (ids: string[]) => void; lockedId?: string }) {
  const users = useOrgUsers({});
  const [filter, setFilter] = useState('');
  const list = (users.data?.items ?? []).filter((u) => u.status !== 'INACTIVE' && (u.name + u.email).toLowerCase().includes(filter.toLowerCase()));
  return (
    <div>
      <Input aria-label="Filter people" placeholder="Filter people…" value={filter} onChange={(e) => setFilter(e.target.value)} className="mb-2" />
      <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-md border border-border" aria-label="People">
        {list.map((u) => {
          const locked = u.id === lockedId;
          const checked = locked || selected.includes(u.id);
          return (
            <li key={u.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-surface-2">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[rgb(var(--primary))]"
                  checked={checked}
                  disabled={locked}
                  onChange={(e) => onChange(e.target.checked ? [...selected, u.id] : selected.filter((x) => x !== u.id))}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{u.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {u.designation ?? u.email}
                    {locked ? ' · project manager' : ''}
                    {u.status === 'INVITED' ? ' · invited' : ''}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
        {list.length === 0 && <li className="px-3 py-4 text-center text-sm text-muted">No people match.</li>}
      </ul>
      <p className="mt-1 text-xs text-muted">{new Set([...selected, ...(lockedId ? [lockedId] : [])]).size} selected</p>
    </div>
  );
}

/** Create / edit project (UI-007). Members of an existing project are managed in the Members tab. */
export function ProjectFormDialog({ open, onOpenChange, project }: { open: boolean; onOpenChange: (o: boolean) => void; project?: ProjectDetail }) {
  const user = useUser();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const editing = !!project;
  const [f, setF] = useState<FormState>(project ? fromProject(project) : blank(user.role === 'PROJECT_MANAGER' ? user.id : ''));
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((s) => ({ ...s, [k]: v }));
  const users = useOrgUsers({});
  const managers = (users.data?.items ?? []).filter((u) => (u.role === 'ORG_ADMIN' || u.role === 'PROJECT_MANAGER') && u.status !== 'INACTIVE');

  useEffect(() => {
    if (open) {
      setF(project ? fromProject(project) : blank(user.role === 'PROJECT_MANAGER' ? user.id : ''));
      setErrors({});
    }
  }, [open, project, user.id, user.role]);

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      editing ? api<ProjectDetail>(`/projects/${project!.key}`, { method: 'PATCH', body }) : api<ProjectDetail>('/projects', { method: 'POST', body }),
    onSuccess: (p) => {
      toast.success(editing ? 'Project updated' : `Project ${p.key} created`);
      invalidateWork(qc);
      onOpenChange(false);
      if (!editing) navigate(`/projects/${p.key}`);
    },
  });

  const submit = () => {
    const e: typeof errors = {};
    if (f.name.trim().length < 2) e.name = 'Enter a project name (2+ characters)';
    if (!editing && f.key && !/^[A-Za-z][A-Za-z0-9]{1,9}$/.test(f.key)) e.key = '2-10 letters/digits, starting with a letter';
    if (!f.managerId) e.managerId = 'Choose a project manager';
    if (!f.startDate) e.startDate = 'Choose a start date';
    if (f.endDate && f.startDate && f.endDate < f.startDate) e.endDate = 'End date cannot be before the start date';
    if (!editing && f.memberIds.length + (f.managerId ? 1 : 0) < 1) e.memberIds = 'Add at least one team member';
    setErrors(e);
    if (Object.keys(e).length) return;
    const common = {
      name: f.name.trim(),
      description: f.description,
      managerId: f.managerId,
      category: f.category,
      priority: f.priority,
      status: f.status,
      startDate: f.startDate,
      visibility: f.visibility,
    };
    save.mutate(editing ? { ...common, endDate: f.endDate || null } : { ...common, key: f.key.toUpperCase() || undefined, endDate: f.endDate || undefined, memberIds: f.memberIds });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      wide
      title={editing ? `Edit ${project!.key}` : 'Create project'}
      description="Fields marked * are required."
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} loading={save.isPending}>
            {editing ? 'Save changes' : 'Create project'}
          </Button>
        </>
      }
    >
      <form
        className="grid gap-4 sm:grid-cols-2"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="sm:col-span-2">
          <ErrorBanner error={save.error} />
        </div>
        <Field label="Project name" required error={errors.name}>
          {(p) => <Input {...p} value={f.name} maxLength={100} onChange={(e) => set('name', e.target.value)} autoFocus />}
        </Field>
        <Field label="Project key" error={errors.key} hint={editing ? 'The key cannot be changed: task IDs are built from it.' : 'Optional. Used in task IDs like JLR-101. Generated from the name if blank.'}>
          {(p) => <Input {...p} value={f.key} maxLength={10} disabled={editing} onChange={(e) => set('key', e.target.value.toUpperCase())} placeholder="e.g. JLR" />}
        </Field>
        <Field label="Description" className="sm:col-span-2">
          {(p) => <Textarea {...p} value={f.description} maxLength={5000} onChange={(e) => set('description', e.target.value)} />}
        </Field>
        <Field label="Project manager" required error={errors.managerId}>
          {(p) => (
            <Select {...p} value={f.managerId} onChange={(e) => set('managerId', e.target.value)}>
              <option value="">Select a manager…</option>
              {managers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Category" required>
          {(p) => (
            <Select {...p} value={f.category} onChange={(e) => set('category', e.target.value as ProjectCategory)}>
              {PROJECT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {PROJECT_CATEGORY_LABEL[c]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Priority" required>
          {(p) => (
            <Select {...p} value={f.priority} onChange={(e) => set('priority', e.target.value as Priority)}>
              {PRIORITIES.map((c) => (
                <option key={c} value={c}>
                  {PRIORITY_LABEL[c]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Status" required>
          {(p) => (
            <Select {...p} value={f.status} onChange={(e) => set('status', e.target.value as ProjectStatus)}>
              {PROJECT_STATUSES.map((c) => (
                <option key={c} value={c}>
                  {PROJECT_STATUS_LABEL[c]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Start date" required error={errors.startDate}>
          {(p) => <Input type="date" {...p} value={f.startDate} onChange={(e) => set('startDate', e.target.value)} />}
        </Field>
        <Field label="End date" error={errors.endDate}>
          {(p) => <Input type="date" {...p} value={f.endDate} onChange={(e) => set('endDate', e.target.value)} />}
        </Field>
        <Field label="Visibility" required className="sm:col-span-2">
          {(p) => (
            <Select {...p} value={f.visibility} onChange={(e) => set('visibility', e.target.value as Visibility)}>
              {(Object.keys(VISIBILITY_LABEL) as Visibility[]).map((v) => (
                <option key={v} value={v}>
                  {VISIBILITY_LABEL[v]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {!editing && (
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-medium">
              Team members <span aria-hidden className="text-danger">*</span>
            </p>
            <MemberPicker selected={f.memberIds} onChange={(ids) => set('memberIds', ids)} lockedId={f.managerId || undefined} />
            {errors.memberIds && (
              <p role="alert" className="mt-1 text-xs text-danger">
                {errors.memberIds}
              </p>
            )}
          </div>
        )}
      </form>
    </Dialog>
  );
}
