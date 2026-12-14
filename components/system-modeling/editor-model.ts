import type { DiagramLayout, ModelingLayouts, ModelingView, Point, SystemModel } from "./model";
import { entityHierarchy } from "./entity-hierarchy";

export const modelingCollections = [
  "entities", "structureBoundaries", "connections", "variables", "boundaries", "flows", "dependencies", "influences", "loops", "parameters"
] as const;
export type ModelingCollection = typeof modelingCollections[number];
export type ModelingItemEdit = {
  collection: ModelingCollection | "model";
  id: string;
  value: Record<string, unknown> | null;
  position?: { view: ModelingView; point: Point };
};
export type ModelingEdit = ModelingItemEdit | { collection: "batch"; edits: readonly ModelingItemEdit[] };

export function modelingItemId(item: SystemModel[ModelingCollection][number]): string {
  return "id" in item ? item.id : item.variableId;
}

function itemEdits(edit: ModelingEdit) {
  return edit.collection === "batch" ? edit.edits : [edit];
}

export function applyModelingEdit(model: SystemModel, edit: ModelingEdit): unknown {
  // Each operation only replaces its own collection. The document owner validates the resulting model.
  const next: Record<string, unknown> = { ...model };
  for (const { collection, id, value } of itemEdits(edit)) {
    if (collection === "model") {
      Object.assign(next, value);
      continue;
    }
    const items = next[collection] as SystemModel[ModelingCollection];
    const index = items.findIndex(item => modelingItemId(item) === id);
    const updated = [...items];
    if (index >= 0) updated.splice(index, 1, ...(value ? [value as SystemModel[ModelingCollection][number]] : []));
    else if (value) updated.push(value as SystemModel[ModelingCollection][number]);
    next[collection] = updated;
  }
  return next;
}

export function applyModelingPositions(layouts: ModelingLayouts, edit: ModelingEdit): ModelingLayouts {
  let next = layouts;
  for (const { id, position, value } of itemEdits(edit)) {
    if (!position || !value) continue;
    const { view, point } = position;
    const layout = next[view];
    next = { ...next, [view]: { ...layout, nodes: { ...layout.nodes, [id]: point } } };
  }
  return next;
}

export function reconcileModelingLayouts(model: SystemModel, layouts: ModelingLayouts): ModelingLayouts {
  const { ordered } = entityHierarchy(model.entities);
  const parentIds = new Map(ordered.map(entity => [entity.id, entity.parentId]));
  const structureNodes = [
    ...ordered.map(entity => entity.id),
    ...model.structureBoundaries.map(boundary => boundary.id),
    ...model.connections.filter(connection => connection.participantIds.length > 2).map(connection => connection.id)
  ];
  const variableNodes = [...model.variables, ...model.boundaries, ...model.loops].map(item => item.id);
  const structureRoutes = model.connections.flatMap(connection => connection.participantIds.length === 2
    ? [connection.id] : connection.participantIds.map(id => `${connection.id}/${id}`));
  const variableRoutes = [...model.dependencies, ...model.influences].map(edge => edge.id);
  const flowLabels = model.variables.filter(variable => variable.kind === "flow").map(variable => variable.id);

  function reconcile(view: ModelingView, ids: string[], routeIds: string[]): DiagramLayout {
    const layout = layouts[view];
    const nodes = Object.fromEntries(ids.flatMap(id => Object.hasOwn(layout.nodes, id) ? [[id, layout.nodes[id]]] : []));
    const occupied = Object.values(nodes);
    let next = 0;
    for (const id of ids) {
      if (Object.hasOwn(nodes, id)) continue;
      const parentId = view === "structure" ? parentIds.get(id) : undefined;
      const parent = parentId ? nodes[parentId] : undefined;
      let slot = 0;
      let point: Point;
      do {
        if (parent) {
          point = { x: parent.x + slot % 3 * 235, y: parent.y + (Math.floor(slot / 3) + 1) * 155 };
          slot++;
        } else {
          point = { x: next % 4 * 240, y: Math.floor(next / 4) * 170 };
          next++;
        }
      } while (occupied.some(node => Math.abs(point.x - node.x) < 210 && Math.abs(point.y - node.y) < 145));
      nodes[id] = point;
      occupied.push(point);
    }
    const routes = Object.fromEntries(Object.entries(layout.routes ?? {}).filter(([id]) => routeIds.includes(id)));
    const offsets = Object.fromEntries(Object.entries(layout.flowLabelOffsets ?? {}).filter(([id]) => flowLabels.includes(id)));
    return { nodes, routes, flowLabelOffsets: offsets };
  }

  return { structure: reconcile("structure", structureNodes, structureRoutes), variables: reconcile("variables", variableNodes, variableRoutes) };
}
