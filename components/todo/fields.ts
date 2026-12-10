export const todoRegions = ['pending', 'in-progress', 'done', 'archived'] as const;
export type TodoStatus = (typeof todoRegions)[number];

export const todoRegionLabels: Record<TodoStatus, string> = {
  pending: '待办',
  'in-progress': '进行中',
  done: '已完成',
  archived: '归档',
};

export function todoStatus(task: { status?: TodoStatus; done: boolean }): TodoStatus {
  return task.status ?? (task.done ? 'done' : 'pending');
}

export function isClosedStatus(status: TodoStatus): boolean {
  return status === 'done' || status === 'archived';
}

export function todoDeadline(value: string): Date | undefined {
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!parts) return;
  const [, y, m, d] = parts.map(Number);
  const anchor = new Date(0);
  anchor.setHours(12, 0, 0, 0);
  anchor.setFullYear(y, m - 1, d);
  if (anchor.getFullYear() !== y || anchor.getMonth() !== m - 1 || anchor.getDate() !== d) return;
  anchor.setDate(anchor.getDate() + 1);
  anchor.setHours(0, 0, 0, 0);
  return anchor;
}

export function todoRemaining(value: string, now: number): string {
  const deadline = todoDeadline(value);
  const hours = deadline ? (deadline.getTime() - now) / 3_600_000 : 0;
  if (hours <= 0) return '已逾期';
  if (hours <= 24) return `剩余 ${Math.ceil(hours)} 小时`;
  return `剩余 ${Math.ceil(hours / 24)} 天`;
}
