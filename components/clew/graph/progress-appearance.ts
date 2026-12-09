import type { CourseProgress, PrerequisiteProgress, TopicProgress } from './graph-types';

export const PROGRESS_WHITE = '#ffffff';
export const PROGRESS_AMBER = '#ffc061';
export const PROGRESS_OUTLINE = '#626970';

export const PROGRESS_NODES: Record<TopicProgress, { fill?: string; ring?: string; dashed?: boolean }> = {
  blocked: {},
  ready: { ring: PROGRESS_WHITE, dashed: true },
  learning: { fill: PROGRESS_WHITE },
  review: { fill: PROGRESS_AMBER, ring: PROGRESS_AMBER, dashed: true },
  complete: { fill: PROGRESS_WHITE, ring: PROGRESS_WHITE },
};

export function edgeAppearance(progress: PrerequisiteProgress | undefined, onPath: boolean, hasSelection: boolean) {
  if (onPath) return 'path';
  if (progress === 'complete') return 'complete';
  return progress === 'ready' && !hasSelection ? 'ready' : 'base';
}

export type ProgressAnimation = { startedAt: number; nodeDelay: Map<string, number> };

export function completionAnimation(previous: CourseProgress, next: CourseProgress): ProgressAnimation | undefined {
  const nodeDelay = new Map<string, number>();
  for (const [id, state] of next.states) {
    const before = previous.states.get(id);
    if (state === 'complete' && before !== 'complete') nodeDelay.set(id, 0);
    if (state === 'ready' && before === 'blocked') nodeDelay.set(id, 220);
  }
  return nodeDelay.size ? { startedAt: Date.now(), nodeDelay } : undefined;
}

export function progressPulse(animation: ProgressAnimation | undefined, id: string, now: number): number {
  if (!animation) return 0;
  const delay = animation.nodeDelay.get(id);
  if (delay === undefined) return 0;
  const elapsed = now - animation.startedAt - delay;
  return elapsed > 0 && elapsed < 640 ? Math.sin(Math.PI * elapsed / 640) : 0;
}
