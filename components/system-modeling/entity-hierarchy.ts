import type { SystemEntity } from "./model";

export function entityHierarchy(entities: readonly SystemEntity[]) {
  const children = new Map<string, SystemEntity[]>();
  const ids = new Set(entities.map(entity => entity.id));
  const ordered: SystemEntity[] = [];
  for (const entity of entities) {
    if (!entity.parentId || !ids.has(entity.parentId)) {
      ordered.push(entity);
      continue;
    }
    const siblings = children.get(entity.parentId);
    if (siblings) siblings.push(entity);
    else children.set(entity.parentId, [entity]);
  }
  for (const entity of ordered) {
    for (const child of children.get(entity.id) ?? []) ordered.push(child);
  }
  return { children, ordered };
}

export function descendantIds(entities: readonly SystemEntity[], id: string): Set<string> {
  const { children } = entityHierarchy(entities);
  const descendants = new Set([id]);
  for (const parent of descendants) {
    for (const child of children.get(parent) ?? []) descendants.add(child.id);
  }
  return descendants;
}
