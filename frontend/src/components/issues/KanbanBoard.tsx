import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '@/components/toast';
import { Avatar, ErrorBanner, Select, Spinner, Input } from '@/components/ui';
import { api } from '@/lib/api';
import { CATEGORY_CLASS, PRIORITIES, PRIORITY_LABEL } from '@/lib/constants';
import { invalidateWork } from '@/lib/hooks';
import type { Issue, Page, ProjectDetail } from '@/lib/types';
import { cn, errorMessage } from '@/lib/utils';
import { DueDate, PriorityBadge, TypeIcon } from './shared';

const LIMIT = 200;

/**
 * Kanban board (UI-011). Dragging a card to another column PATCHes the task's status.
 * The move is optimistic and rolls back (with the server's reason) if the API refuses it,
 * e.g. a member moving someone else's task, or reopening a completed task without permission.
 */
export function KanbanBoard({ project }: { project: ProjectDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [assignee, setAssignee] = useState('');
  const [priority, setPriority] = useState('');
  const [q, setQ] = useState('');

  const query = { projectId: project.key, pageSize: LIMIT, sort: 'priority', assigneeId: assignee || undefined, priority: priority || undefined, q: q || undefined };
  const key = ['issues', 'board', project.id, query];
  const board = useQuery({ queryKey: key, queryFn: () => api<Page<Issue>>('/issues', { query: query as Record<string, string | number | undefined> }) });

  const move = useMutation({
    mutationFn: ({ id, statusId }: { id: string; statusId: string }) => api(`/issues/${id}`, { method: 'PATCH', body: { statusId } }),
    onMutate: async ({ id, statusId }) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<Page<Issue>>(key);
      const target = project.statuses.find((s) => s.id === statusId);
      if (prev && target) {
        qc.setQueryData<Page<Issue>>(key, { ...prev, items: prev.items.map((i) => (i.id === id ? { ...i, status: { id: target.id, name: target.name, category: target.category } } : i)) });
      }
      return { prev };
    },
    onError: (e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(key, ctx.prev);
      toast.error(errorMessage(e));
    },
    onSettled: () => invalidateWork(qc),
  });

  const onDragEnd = (r: DropResult) => {
    if (!r.destination || r.destination.droppableId === r.source.droppableId) return; // cards are ordered by priority
    move.mutate({ id: r.draggableId, statusId: r.destination.droppableId });
  };

  if (board.isLoading) return <Spinner label="Loading board" />;
  if (board.isError) return <ErrorBanner error={board.error} />;
  const items = board.data?.items ?? [];

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2" role="search" aria-label="Filter board">
        <Input aria-label="Search board" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} className="w-48" />
        <Select aria-label="Assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)} className="w-auto">
          <option value="">Everyone</option>
          <option value="me">Assigned to me</option>
          <option value="unassigned">Unassigned</option>
          {project.members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </Select>
        <Select aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)} className="w-auto">
          <option value="">Any priority</option>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABEL[p]}
            </option>
          ))}
        </Select>
        <p className="text-xs text-muted">Drag cards between columns to change status. Cards are ordered by priority.</p>
      </div>
      {(board.data?.total ?? 0) > LIMIT && <p className="mb-2 text-xs text-warn">Showing the first {LIMIT} of {board.data?.total} tasks. Use the filters to narrow the board.</p>}

      <DragDropContext onDragEnd={onDragEnd}>
        <div className="flex gap-3 overflow-x-auto pb-3" role="group" aria-label="Task board">
          {project.statuses.map((s) => {
            const cards = items.filter((i) => i.status.id === s.id);
            return (
              <section key={s.id} aria-label={`${s.name}, ${cards.length} tasks`} className="flex w-72 shrink-0 flex-col rounded-lg border border-border bg-surface-2">
                <header className="flex items-center justify-between px-3 py-2">
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <span className={cn('h-2 w-2 rounded-full', s.category === 'DONE' ? 'bg-ok' : s.category === 'IN_PROGRESS' ? 'bg-primary' : 'bg-muted')} aria-hidden />
                    {s.name}
                  </h3>
                  <span className={cn('rounded-full px-2 text-xs font-medium', CATEGORY_CLASS[s.category])}>{cards.length}</span>
                </header>
                <Droppable droppableId={s.id}>
                  {(drop, snap) => (
                    <div ref={drop.innerRef} {...drop.droppableProps} className={cn('flex min-h-[120px] flex-1 flex-col gap-2 rounded-b-lg p-2 transition-colors', snap.isDraggingOver && 'bg-primary-soft')}>
                      {cards.map((c, index) => (
                        <Draggable key={c.id} draggableId={c.id} index={index}>
                          {(drag, ds) => (
                            <article
                              ref={drag.innerRef}
                              {...drag.draggableProps}
                              {...drag.dragHandleProps}
                              // The library defaults to role="button", which may not contain the card's link
                              // (nested interactive controls). Keyboard dragging (Space, arrows) is unaffected.
                              role="group"
                              aria-label={`${c.key}: ${c.summary}`}
                              className={cn('rounded-md border border-border bg-surface p-3 shadow-card', ds.isDragging && 'ring-2 ring-primary')}
                            >
                              <Link to={`/issues/${c.key}`} className="line-clamp-3 block min-h-[24px] py-0.5 text-sm font-medium hover:underline" onClick={(e) => ds.isDragging && e.preventDefault()}>
                                {c.summary}
                              </Link>
                              {c.labels.length > 0 && (
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  {c.labels.slice(0, 3).map((l) => (
                                    <span key={l} className="rounded bg-surface-2 px-1.5 text-[11px] text-muted">
                                      {l}
                                    </span>
                                  ))}
                                </div>
                              )}
                              <div className="mt-2 flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                                  <TypeIcon type={c.type} />
                                  {c.key}
                                </span>
                                <PriorityBadge priority={c.priority} />
                              </div>
                              <div className="mt-2 flex items-center justify-between gap-2">
                                <DueDate date={c.dueDate} overdue={c.isOverdue} />
                                <span className="inline-flex items-center gap-2 text-xs text-muted">
                                  {c.commentCount > 0 && (
                                    <span className="inline-flex items-center gap-0.5">
                                      <MessageSquare className="h-3.5 w-3.5" aria-hidden />
                                      {c.commentCount}
                                      <span className="sr-only"> comments</span>
                                    </span>
                                  )}
                                  {c.assignee ? <Avatar name={c.assignee.name} size={22} /> : <span className="sr-only">Unassigned</span>}
                                </span>
                              </div>
                            </article>
                          )}
                        </Draggable>
                      ))}
                      {drop.placeholder}
                      {cards.length === 0 && !snap.isDraggingOver && <p className="px-1 py-4 text-center text-xs text-muted">No tasks</p>}
                    </div>
                  )}
                </Droppable>
              </section>
            );
          })}
        </div>
      </DragDropContext>
    </div>
  );
}
