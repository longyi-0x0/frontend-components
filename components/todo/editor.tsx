import React, { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import './editor.css';

export interface TodoTask {
  id: number;
  title: string;
  done: boolean;
  parent?: number;
}

export interface TodoPosition {
  parent?: number;
  after?: number;
}

export type TodoAction =
  | ({ type: 'add'; title: string } & TodoPosition)
  | { type: 'rename'; id: number; title: string; previous: string }
  | { type: 'toggle'; id: number; done: boolean }
  | ({ type: 'move'; id: number } & TodoPosition)
  | { type: 'remove'; id: number; previous: string };

export interface TodoEditorProps {
  title: string;
  tasks: readonly TodoTask[];
  reveal?: { id: number; token: number };
  scratch?: ReactNode;
  onAction: (action: TodoAction) => Promise<number | void>;
  onOpenLink: (target: string, newLeaf: boolean) => void;
  onTaskDetails: (id: number) => void;
}

const tokenPattern = /\[\[([^\]\n]+)\]\]|(?<!\S)#([\p{L}\p{N}_-]+(?:\/[\p{L}\p{N}_-]+)*)/gu;

export function todoTags(title: string): string[] {
  return [...title.matchAll(tokenPattern)].flatMap(match => match[2] ? [match[2].toLowerCase()] : []);
}

function TaskText({ title, onOpenLink }: Pick<TodoEditorProps, 'onOpenLink'> & { title: string }) {
  const content: ReactNode[] = [];
  let end = 0;
  for (const match of title.matchAll(tokenPattern)) {
    content.push(title.slice(end, match.index));
    if (match[1]) {
      const [target, alias] = match[1].split('|', 2);
      content.push(<a key={match.index} className="internal-link" href={target}
        onClick={event => { event.preventDefault(); onOpenLink(target, event.ctrlKey || event.metaKey); }}>
        {alias || target}
      </a>);
    } else {
      content.push(<span className="fc-todo-tag" key={match.index}>{match[0]}</span>);
    }
    end = match.index + match[0].length;
  }
  content.push(title.slice(end));
  return <>{content}</>;
}

interface RowProps {
  task: TodoTask;
  depth: number;
  previous?: TodoTask;
  parent?: TodoTask;
  onAction: TodoEditorProps['onAction'];
  onOpenLink: TodoEditorProps['onOpenLink'];
  onTaskDetails: TodoEditorProps['onTaskDetails'];
  onInsert: (after: number, parent?: number) => void;
  onDraftMove: (position: TodoPosition, title: string) => void;
  onDraftClose: () => void;
  onFocusTask: (id: number) => void;
  onError: (error: unknown) => void;
}

function TaskRow({ task, depth, previous, parent, onAction, onOpenLink, onTaskDetails, onInsert,
  onDraftMove, onDraftClose, onFocusTask, onError }: RowProps) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(task.title);
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const lock = useRef(false);
  const ignoreBlur = useRef(false);
  const skipCleanup = useRef(false);
  const saveOnClose = useRef<() => void>(() => {});
  const draft = task.id === 0;
  const cleaned = () => value.replace(/[\r\n]+/g, ' ').trim();

  useLayoutEffect(() => {
    if (editing) {
      field.current?.focus();
      field.current?.setSelectionRange(value.length, value.length);
    }
  }, [editing]);

  async function commit() {
    const title = cleaned();
    if (!title) return undefined;
    if (draft) return onAction({ type: 'add', title, parent: task.parent });
    if (title !== task.title) await onAction({ type: 'rename', id: task.id, title, previous: task.title });
    return task.id;
  }

  saveOnClose.current = () => {
    if (editing && !lock.current && !skipCleanup.current && cleaned() && cleaned() !== task.title) {
      void commit().catch(onError);
    }
  };
  useEffect(() => () => saveOnClose.current(), []);

  function perform(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    void action().catch(error => {
      onError(error);
      if (field.current?.isConnected) field.current.focus();
    }).finally(() => { lock.current = false; setBusy(false); });
  }

  function handleKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      ignoreBlur.current = true;
      skipCleanup.current = true;
      setValue(task.title);
      setEditing(false);
      if (draft) onDraftClose();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (!cleaned()) return;
      perform(async () => {
        const id = await commit();
        if (typeof id === 'number') {
          skipCleanup.current = true;
          setEditing(false);
          onInsert(id, task.done ? undefined : task.parent);
        }
      });
    } else if (event.key === 'Backspace' && !value) {
      event.preventDefault();
      if (draft) {
        setEditing(false);
        onDraftClose();
      } else {
        perform(async () => {
          await onAction({ type: 'remove', id: task.id, previous: task.title });
          skipCleanup.current = true;
          if (previous || parent) onFocusTask((previous || parent)!.id);
        });
      }
    } else if (event.key === 'Tab') {
      const destination = event.shiftKey ? parent : previous;
      if (!destination || (!event.shiftKey && destination.done && !task.done)) return;
      event.preventDefault();
      const position = event.shiftKey
        ? { parent: destination.parent, after: destination.id }
        : { parent: destination.id };
      if (draft) {
        ignoreBlur.current = true;
        skipCleanup.current = true;
        onDraftMove(position, cleaned());
      } else {
        perform(async () => {
          await commit();
          await onAction({ type: 'move', id: task.id, ...position });
          skipCleanup.current = true;
          setEditing(false);
          onFocusTask(task.id);
        });
      }
    }
  }

  return <div className="fc-todo-task" data-task-id={task.id} data-done={task.done}
    style={{ marginInlineStart: `min(${depth * 18}px, 32%)` }}>
    <input type="checkbox" checked={task.done} disabled={draft || busy} aria-label={`完成 ${task.title}`}
      onChange={event => {
        const done = event.currentTarget.checked;
        perform(async () => { await onAction({ type: 'toggle', id: task.id, done }); });
      }} />
    {editing
      ? <div className="fc-todo-edit">
        <span aria-hidden="true">{value}{'\u200b'}</span>
        <textarea ref={field} rows={1} aria-label="任务标题" readOnly={busy} value={value}
          onChange={event => setValue(event.currentTarget.value)} onKeyDown={handleKey}
          onBlur={() => {
            if (!ignoreBlur.current && !lock.current) perform(async () => {
              await commit();
              skipCleanup.current = true;
              if (draft && cleaned()) onDraftClose();
              else setEditing(false);
            });
            ignoreBlur.current = false;
          }} />
      </div>
      : <div className="fc-todo-title" tabIndex={0} aria-label={draft ? '输入任务' : undefined}
        onFocus={event => {
          if (event.target !== event.currentTarget || event.currentTarget.dataset.revealing) return;
          skipCleanup.current = false;
          setValue(task.title);
          setEditing(true);
        }}
        onClick={event => {
          if ((event.target as HTMLElement).closest('a')) return;
          skipCleanup.current = false;
          setValue(task.title);
          setEditing(true);
        }}>
        {draft ? <span className="fc-todo-muted">输入任务</span> : <TaskText title={task.title} onOpenLink={onOpenLink} />}
      </div>}
    {!draft && <button type="button" className="fc-todo-task-details" aria-label={`查看任务 ${task.id} 的关联`}
      onClick={() => onTaskDetails(task.id)}>#{task.id}</button>}
  </div>;
}

export function TodoEditor({ title, tasks, reveal, scratch, onAction, onOpenLink, onTaskDetails }: TodoEditorProps) {
  const [tagsOpen, setTagsOpen] = useState(false);
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [draft, setDraft] = useState<(TodoPosition & { title: string; version: number })>();
  const [completedOpen, setCompletedOpen] = useState(false);
  const [error, setError] = useState('');
  const [focusTask, setFocusTask] = useState<{ id: number; edit: boolean }>();
  const filter = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const nextDraftVersion = useRef(0);
  const tagOptions = [...new Set(tasks.flatMap(task => todoTags(task.title)))];
  const currentTags = activeTags.filter(tag => tagOptions.includes(tag));
  const byId = new Map(tasks.map(task => [task.id, task]));
  const allTasks = [...tasks];
  const showDraft = draft || (!tasks.some(task => !task.done) && !currentTags.length ? { title: '', version: 0 } : undefined);
  if (showDraft) {
    const after = showDraft.after === undefined ? -1 : allTasks.findIndex(task => task.id === showDraft.after);
    allTasks.splice(after < 0 ? allTasks.length : after + 1, 0,
      { id: 0, title: showDraft.title, done: false, parent: showDraft.parent });
  }
  const visible = new Set<number>();
  const children = new Map<number | undefined, TodoTask[]>();
  function markVisible(task: TodoTask) {
    for (let row: TodoTask | undefined = task; row; row = byId.get(row.parent ?? -1)) visible.add(row.id);
  }
  for (const task of allTasks) {
    const siblings = children.get(task.parent) || [];
    siblings.push(task);
    children.set(task.parent, siblings);
    if (!currentTags.length || task.id === 0 || todoTags(task.title).some(tag => currentTags.includes(tag))) markVisible(task);
  }

  useEffect(() => {
    if (!tagsOpen || !filter.current) return;
    const doc = filter.current.ownerDocument;
    const outside = (event: PointerEvent) => {
      if (!event.composedPath().includes(filter.current!)) setTagsOpen(false);
    };
    doc.addEventListener('pointerdown', outside);
    return () => doc.removeEventListener('pointerdown', outside);
  }, [tagsOpen]);

  useEffect(() => {
    if (!reveal) return;
    setActiveTags([]);
    setCompletedOpen(true);
    setFocusTask({ id: reveal.id, edit: false });
  }, [reveal]);

  useLayoutEffect(() => {
    if (!focusTask) return;
    const element = host.current?.querySelector<HTMLElement>(`[data-task-id="${focusTask.id}"] .fc-todo-title`);
    if (!element) return;
    if (!focusTask.edit) element.dataset.revealing = 'true';
    element.scrollIntoView({ block: 'nearest' });
    element.focus({ preventScroll: true });
    delete element.dataset.revealing;
    setFocusTask(undefined);
  }, [focusTask, tasks]);

  function openDraft(position: TodoPosition, text = '') {
    setDraft({ ...position, title: text, version: ++nextDraftVersion.current });
    setFocusTask({ id: 0, edit: true });
  }

  async function act(action: TodoAction) {
    setError('');
    if (action.type === 'add' && draft?.after !== undefined) action = { ...action, after: draft.after };
    return onAction(action);
  }

  function renderRows(rows: readonly TodoTask[], depth: number, prior: readonly TodoTask[] = []): ReactNode {
    const siblings = [...prior, ...rows].filter(task => visible.has(task.id));
    return rows.filter(task => visible.has(task.id)).map(task => {
      const previous = siblings[siblings.findIndex(item => item.id === task.id) - 1];
      const nested = children.get(task.id) || [];
      return <Fragment key={task.id || `draft-${showDraft?.version}`}>
        <TaskRow task={task} depth={depth} previous={previous} parent={byId.get(task.parent ?? -1)}
          onAction={act} onOpenLink={onOpenLink} onTaskDetails={onTaskDetails}
          onInsert={(after, parent) => openDraft({ after, parent })}
          onDraftMove={openDraft} onDraftClose={() => {
            const previousTask = draft?.after ?? draft?.parent;
            setDraft(undefined);
            if (previousTask) setFocusTask({ id: previousTask, edit: false });
          }} onFocusTask={id => setFocusTask({ id, edit: true })}
          onError={issue => setError(issue instanceof Error ? issue.message : String(issue))} />
        {renderRows([...nested.filter(item => !item.done), ...nested.filter(item => item.done)], depth + 1)}
      </Fragment>;
    });
  }

  const roots = children.get(undefined) || [];
  const pending = roots.filter(task => !task.done);
  const completed = roots.filter(task => task.done);
  const count = tasks.filter(task => visible.has(task.id) && !task.done).length;
  const finished = completed.filter(task => visible.has(task.id)).length;

  return <div className="fc-todo-editor" ref={host}>
    <header className="fc-todo-header"><h2>{title}</h2><small>{count} 项未完成</small>
      <div className="fc-todo-filter" ref={filter} onKeyDown={event => {
        if (event.key === 'Escape' && tagsOpen) {
          setTagsOpen(false);
          filter.current?.querySelector<HTMLButtonElement>('.fc-todo-filter-button')?.focus();
        }
      }}>
        <div className="fc-todo-chips">{currentTags.map(tag => <span className="fc-todo-chip" key={tag}>
          <span>#{tag}</span><button type="button" aria-label={`移除 #${tag}`}
            onClick={() => setActiveTags(currentTags.filter(item => item !== tag))}>×</button>
        </span>)}</div>
        {currentTags.length > 0 && <button type="button" className="fc-todo-clear" aria-label="清除全部标签筛选" onClick={() => setActiveTags([])}>×</button>}
        <button type="button" className="fc-todo-filter-button" aria-label="筛选标签" title="筛选标签"
          aria-expanded={tagsOpen} onClick={() => setTagsOpen(!tagsOpen)} />
        {tagsOpen && <div className="fc-todo-filter-menu">{tagOptions.length ? tagOptions.map(tag => <label key={tag}>
          <input type="checkbox" checked={currentTags.includes(tag)} onChange={event =>
            setActiveTags(event.currentTarget.checked ? [...currentTags, tag] : currentTags.filter(item => item !== tag))} />
          <span>#{tag}</span>
        </label>) : '此清单暂无标签'}</div>}
      </div>
    </header>
    {error && <p className="fc-todo-error" role="alert">{error}</p>}
    <div>{renderRows(pending, 0)}{!pending.some(task => visible.has(task.id)) && <p className="fc-todo-muted">没有匹配的未完成任务</p>}</div>
    <details className="fc-todo-completed" open={completedOpen} onToggle={event => setCompletedOpen(event.currentTarget.open)}>
      <summary>已完成 · {finished}</summary>
      {renderRows(completed, 0, pending)}
    </details>
    {scratch}
  </div>;
}
