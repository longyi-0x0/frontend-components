import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import './editor.css';
import { dateFromTodoToken, isClosedStatus, todoDatePattern, todoDeadline, todoRegionLabels, todoRegions, todoRemaining, todoStatus, type TodoStatus } from './fields';

export { isClosedStatus, todoDeadline, todoRegionLabels, todoRegions, todoStatus, type TodoStatus } from './fields';

export interface TodoTask {
  id: number;
  title: string;
  done: boolean;
  parent?: number;
  status?: TodoStatus;
}

export interface TodoPosition {
  parent?: number;
  after?: number;
  status?: TodoStatus;
}

export interface TodoDrop {
  region: TodoStatus;
  target?: number;
  place?: 'before' | 'after';
}

export type TodoAction =
  | ({ type: 'add'; title: string } & TodoPosition)
  | { type: 'rename'; id: number; title: string; previous: string }
  | { type: 'toggle'; id: number; done: boolean }
  | ({ type: 'move'; id: number } & TodoPosition)
  | { type: 'drop'; id: number; drop: TodoDrop }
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

const tokenPattern = new RegExp(String.raw`\[\[([^\]\n]+)\]\]|(?<!\S)#([\p{L}\p{N}_-]+(?:\/[\p{L}\p{N}_-]+)*)|(${todoDatePattern.source})`, 'gu');

export function todoTags(title: string): string[] {
  return [...title.matchAll(tokenPattern)].flatMap(match => match[2] ? [match[2].toLowerCase()] : []);
}

export function inlineTodoDeadline(title: string): string | undefined {
  for (const match of title.matchAll(tokenPattern)) {
    const date = match[3] && dateFromTodoToken(match[3]);
    if (date) return date;
  }
}

function TaskText({ task, now, onOpenLink }: Pick<TodoEditorProps, 'onOpenLink'> & { task: TodoTask; now: number }) {
  const { title } = task;
  const content: ReactNode[] = [];
  let end = 0;
  let deadlineShown = false;
  for (const match of title.matchAll(tokenPattern)) {
    content.push(title.slice(end, match.index));
    if (match[1]) {
      const [target, alias] = match[1].split('|', 2);
      content.push(<a key={match.index} className="internal-link" href={target}
        onClick={event => { event.preventDefault(); onOpenLink(target, event.ctrlKey || event.metaKey); }}>
        {alias || target}
      </a>);
    } else if (match[2]) {
      content.push(<span className="fc-todo-tag" key={match.index}>{match[0]}</span>);
    } else {
      const date = !deadlineShown && dateFromTodoToken(match[0]);
      if (date) {
        deadlineShown = true;
        content.push(<span className="fc-todo-due-chip" key={match.index} title={`截止日期 ${date}`}
          data-overdue={!task.done && (todoDeadline(date)?.getTime() ?? Infinity) <= now}>
          {task.done ? date : todoRemaining(date, now)}
        </span>);
      } else content.push(match[0]);
    }
    end = match.index + match[0].length;
  }
  content.push(title.slice(end));
  return <>{content}</>;
}

interface RowProps {
  task: TodoTask;
  region: TodoStatus;
  depth: number;
  previous?: TodoTask;
  parent?: TodoTask;
  now: number;
  drag: {
    active: boolean;
    start: (event: ReactPointerEvent<HTMLInputElement>) => void;
    move: (event: ReactPointerEvent<HTMLInputElement>) => void;
    end: (event: ReactPointerEvent<HTMLInputElement>) => void;
    cancel: () => void;
    ignoreClick: () => boolean;
    key: (event: KeyboardEvent<HTMLInputElement>) => void;
  };
  onAction: TodoEditorProps['onAction'];
  onOpenLink: TodoEditorProps['onOpenLink'];
  onTaskDetails: TodoEditorProps['onTaskDetails'];
  onInsert: (after: number, position: TodoPosition) => void;
  onDraftMove: (position: TodoPosition, title: string) => void;
  onDraftClose: () => void;
  onFocusTask: (id: number) => void;
  onError: (error: unknown) => void;
}

function TaskRow({ task, region, depth, previous, parent, now, drag, onAction, onOpenLink, onTaskDetails, onInsert,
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
    if (draft) return onAction({ type: 'add', title, parent: task.parent, status: task.status });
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
          onInsert(id, isClosedStatus(region) ? { status: 'pending' } : { parent: task.parent, status: region });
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
        onDraftMove({ ...position, status: region }, cleaned());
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

  return <div className="fc-todo-task" data-task-id={task.id} data-done={task.done} data-dragging={drag.active || undefined}
    onBlur={event => {
      if (event.currentTarget.contains(event.relatedTarget)) return;
      if (editing && !ignoreBlur.current && !lock.current) perform(async () => {
        await commit();
        skipCleanup.current = true;
        if (draft && cleaned()) onDraftClose();
        else setEditing(false);
      });
      ignoreBlur.current = false;
    }}
    style={{ marginInlineStart: `min(${depth * 18}px, 32%)` }}>
    <span className="fc-todo-check" data-held={drag.active || undefined}>
      <input className="fc-todo-task-checkbox" type="checkbox" checked={task.done} disabled={draft || busy}
        aria-label={`完成 ${task.title}`} title={draft ? undefined : '点击完成，长按拖动任务'}
        aria-keyshortcuts="ArrowUp ArrowDown Alt+ArrowUp Alt+ArrowDown"
        onPointerDown={drag.start} onPointerMove={drag.move} onPointerUp={drag.end}
        onPointerCancel={drag.cancel} onLostPointerCapture={drag.cancel} onKeyDown={drag.key}
        onContextMenu={event => { if (drag.active) event.preventDefault(); }}
        onClick={event => { if (event.detail && drag.ignoreClick()) event.preventDefault(); }}
        onChange={event => {
          const input = event.nativeEvent;
          if ('detail' in input && input.detail && drag.ignoreClick()) return;
          const done = event.currentTarget.checked;
          perform(async () => { await onAction({ type: 'toggle', id: task.id, done }); });
        }} />
    </span>
    {editing
      ? <div className="fc-todo-edit">
        <span aria-hidden="true">{value}{'\u200b'}</span>
        <textarea ref={field} rows={1} aria-label="任务标题" readOnly={busy} value={value}
          onChange={event => {
            skipCleanup.current = false;
            setValue(event.currentTarget.value);
          }} onKeyDown={handleKey} />
      </div>
      : <div className="fc-todo-title" tabIndex={0} aria-label={draft ? '输入任务' : undefined}
        onFocus={event => {
          if (event.target !== event.currentTarget || event.currentTarget.dataset.revealing) return;
          ignoreBlur.current = false;
          skipCleanup.current = false;
          setValue(task.title);
          setEditing(true);
        }}
        onClick={event => {
          if ((event.target as HTMLElement).closest('a')) return;
          ignoreBlur.current = false;
          skipCleanup.current = false;
          setValue(task.title);
          setEditing(true);
        }}>
        {draft ? <span className="fc-todo-muted">输入任务</span> : <TaskText task={task} now={now} onOpenLink={onOpenLink} />}
      </div>}
    {!draft && <button type="button" className="fc-todo-task-details" aria-label={`查看任务 ${task.id} 的关联`}
      onClick={() => onTaskDetails(task.id)}>#{task.id}</button>}
  </div>;
}

export function TodoEditor({ title, tasks, reveal, scratch, onAction, onOpenLink, onTaskDetails }: TodoEditorProps) {
  const [tagsOpen, setTagsOpen] = useState(false);
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [draft, setDraft] = useState<(TodoPosition & { title: string; version: number })>();
  const [opened, setOpened] = useState({ done: false, archived: false });
  const [error, setError] = useState('');
  const [focusTask, setFocusTask] = useState<{ id: number; edit: boolean; checkbox?: boolean }>();
  const [now, setNow] = useState(() => Date.now());
  const [dragging, setDragging] = useState<{ id: number; drop?: TodoDrop }>();
  const gesture = useRef<{
    id: number; pointer: number; startX: number; startY: number; x: number; y: number;
    active: boolean; held: boolean; canceled: boolean; hold?: ReturnType<typeof setTimeout>; frame?: number; drop?: TodoDrop;
  }>(undefined);
  const suppressedClick = useRef<{ id: number; timer: ReturnType<typeof setTimeout> }>(undefined);
  const filter = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const nextDraftVersion = useRef(0);
  const tagOptions = [...new Set(tasks.flatMap(task => todoTags(task.title)))];
  const currentTags = activeTags.filter(tag => tagOptions.includes(tag));
  const byId = new Map(tasks.map(task => [task.id, task]));
  const allTasks = [...tasks];
  const showDraft = draft || (!tasks.some(task => task.parent === undefined && todoStatus(task) === 'pending') &&
    !currentTags.length ? { title: '', version: 0 } : undefined);
  if (showDraft) {
    const after = showDraft.after === undefined ? -1 : allTasks.findIndex(task => task.id === showDraft.after);
    allTasks.splice(after < 0 ? allTasks.length : after + 1, 0,
      { id: 0, title: showDraft.title, done: false, parent: showDraft.parent, status: showDraft.status });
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
    const update = () => setNow(Date.now());
    const timer = setInterval(update, 30_000);
    const win = host.current?.ownerDocument.defaultView;
    win?.addEventListener('focus', update);
    return () => { clearInterval(timer); win?.removeEventListener('focus', update); };
  }, []);

  useEffect(() => () => {
    cancelDrag(false);
    clearTimeout(suppressedClick.current?.timer);
  }, []);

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
    setOpened({ done: true, archived: true });
    setFocusTask({ id: reveal.id, edit: false });
  }, [reveal]);

  useLayoutEffect(() => {
    if (!focusTask) return;
    const selector = focusTask.checkbox ? '.fc-todo-task-checkbox' : '.fc-todo-title';
    const element = host.current?.querySelector<HTMLElement>(`[data-task-id="${focusTask.id}"] ${selector}`);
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

  function dropAt(x: number, y: number, id: number): TodoDrop | undefined {
    const element = host.current?.ownerDocument.elementFromPoint(x, y);
    const section = element?.closest<HTMLElement>('[data-todo-region]');
    const region = todoRegions.find(value => value === section?.dataset.todoRegion);
    if (!region || !section || !host.current?.contains(section)) return;
    const row = element?.closest<HTMLElement>('[data-task-id]');
    const target = Number(row?.dataset.taskId);
    if (!row || !target) return { region };
    for (let task = byId.get(target); task; task = byId.get(task.parent ?? -1)) {
      if (task.id === id) return;
    }
    const { top, height } = row.getBoundingClientRect();
    return { region, target, place: y < top + height / 2 ? 'before' : 'after' };
  }

  function cancelDrag(update = true) {
    const frame = gesture.current?.frame;
    clearTimeout(gesture.current?.hold);
    if (frame !== undefined) host.current?.ownerDocument.defaultView?.cancelAnimationFrame(frame);
    gesture.current = undefined;
    if (update) setDragging(undefined);
  }

  function scrollDuringDrag() {
    const state = gesture.current;
    const view = host.current?.ownerDocument.defaultView;
    if (!state?.active || !view) return;
    state.frame = undefined;
    for (let area = host.current?.parentElement; area; area = area.parentElement) {
      if (area.scrollHeight <= area.clientHeight || !/(auto|scroll)/.test(view.getComputedStyle(area).overflowY)) continue;
      const { top, bottom } = area.getBoundingClientRect();
      const start = Math.max(0, top);
      const end = Math.min(view.innerHeight, bottom);
      if (state.y < start || state.y > end) break;
      const speed = state.y < start + 36 ? -10 : state.y > end - 36 ? 10 : 0;
      if (speed) {
        const before = area.scrollTop;
        area.scrollTop += speed;
        if (area.scrollTop !== before) {
          state.drop = dropAt(state.x, state.y, state.id);
          setDragging({ id: state.id, drop: state.drop });
          state.frame = view.requestAnimationFrame(scrollDuringDrag);
        }
      }
      break;
    }
  }

  function movePointer(event: ReactPointerEvent<HTMLInputElement>) {
    const state = gesture.current;
    if (!state || state.pointer !== event.pointerId || state.canceled) return;
    const distance = Math.hypot(event.clientX - state.startX, event.clientY - state.startY);
    if (!state.held) {
      if (distance > 8) {
        clearTimeout(state.hold);
        state.canceled = true;
      }
      return;
    }
    if (!state.active && distance < 4) return;
    state.active = true;
    state.x = event.clientX;
    state.y = event.clientY;
    state.drop = dropAt(state.x, state.y, state.id);
    setDragging({ id: state.id, drop: state.drop });
    if (state.frame === undefined) scrollDuringDrag();
  }

  function submitDrop(id: number, drop: TodoDrop, keyboard = false) {
    void act({ type: 'drop', id, drop }).then(() => {
      if (!keyboard) return;
      if (drop.region === 'done' || drop.region === 'archived') {
        const target = drop.region;
        setOpened(current => ({ ...current, [target]: true }));
      }
      setFocusTask({ id, edit: false, checkbox: true });
    }).catch(issue => setError(issue instanceof Error ? issue.message : String(issue)));
  }

  function renderRows(rows: readonly TodoTask[], depth: number, region: TodoStatus): ReactNode {
    const shown = rows.filter(task => visible.has(task.id));
    return shown.map((task, index) => {
      const previous = shown[index - 1];
      const nested = children.get(task.id) || [];
      const marker = dragging?.drop?.target === task.id ? dragging.drop?.place : undefined;
      return <div className="fc-todo-row" data-drop-marker={marker} key={task.id || `draft-${showDraft?.version}`}>
        <TaskRow task={task} region={region} depth={depth} previous={previous} parent={byId.get(task.parent ?? -1)} now={now}
          drag={{
            active: dragging?.id === task.id,
            start: event => {
              if (event.button !== 0 || !event.isPrimary) return;
              cancelDrag();
              clearTimeout(suppressedClick.current?.timer);
              suppressedClick.current = undefined;
              event.currentTarget.setPointerCapture(event.pointerId);
              const state = { id: task.id, pointer: event.pointerId, startX: event.clientX,
                startY: event.clientY, x: event.clientX, y: event.clientY, active: false, held: false, canceled: false,
                hold: setTimeout(() => {
                  if (gesture.current !== state) return;
                  state.held = true;
                  setDragging({ id: task.id });
                }, 300) };
              gesture.current = state;
            },
            move: movePointer,
            end: event => {
              const state = gesture.current;
              if (state?.pointer !== event.pointerId) return;
              const drop = state.active && dropAt(event.clientX, event.clientY, task.id);
              if (state.held || state.canceled) {
                suppressedClick.current = { id: task.id, timer: setTimeout(() => {
                  suppressedClick.current = undefined;
                }, 250) };
              }
              cancelDrag();
              if (drop) submitDrop(task.id, drop);
            },
            cancel: () => cancelDrag(),
            ignoreClick: () => suppressedClick.current?.id === task.id,
            key: event => {
              if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
              event.preventDefault();
              const step = event.key === 'ArrowUp' ? -1 : 1;
              if (event.altKey) {
                const destination = todoRegions[todoRegions.indexOf(region) + step];
                if (destination) submitDrop(task.id, { region: destination }, true);
              } else {
                const candidate = shown[index + step];
                if (candidate?.id) submitDrop(task.id, {
                  region, target: candidate.id, place: step < 0 ? 'before' : 'after',
                }, true);
              }
            },
          }}
          onAction={act} onOpenLink={onOpenLink} onTaskDetails={onTaskDetails}
          onInsert={(after, position) => openDraft({ ...position, after })}
          onDraftMove={openDraft} onDraftClose={() => {
            const previousTask = draft?.after ?? draft?.parent;
            setDraft(undefined);
            if (previousTask) setFocusTask({ id: previousTask, edit: false });
          }} onFocusTask={id => setFocusTask({ id, edit: true })}
          onError={issue => setError(issue instanceof Error ? issue.message : String(issue))} />
        {renderRows(nested, depth + 1, region)}
      </div>;
    });
  }

  const roots = children.get(undefined) || [];
  const count = tasks.filter(task => visible.has(task.id) && !task.done).length;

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
    {todoRegions.map(region => {
      const tasksInRegion = roots.filter(task => todoStatus(task) === region);
      const countInRegion = tasksInRegion.filter(task => task.id && visible.has(task.id)).length;
      const highlighted = dragging?.drop?.region === region && dragging.drop.target === undefined;
      if (region === 'done' || region === 'archived') return <details key={region} className="fc-todo-completed"
        data-todo-region={region} data-drop-area={highlighted || undefined} open={opened[region]} onToggle={event => {
          const open = event.currentTarget.open;
          setOpened(current => current[region] === open ? current : { ...current, [region]: open });
        }}>
        <summary>{todoRegionLabels[region]} · {countInRegion}</summary>
        {renderRows(tasksInRegion, 0, region)}
      </details>;
      return <section key={region} className="fc-todo-active-region" data-todo-region={region}
        aria-label={todoRegionLabels[region]} data-drop-area={highlighted || undefined}>
        <h3>{todoRegionLabels[region]}</h3>
        {renderRows(tasksInRegion, 0, region)}
      </section>;
    })}
    {scratch}
  </div>;
}
