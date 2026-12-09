import type { DiagramLayout, ModelingLayouts, ModelingView, Point, SystemModel } from "./model";

export const modelingCollections = [
  "entities", "connections", "variables", "boundaries", "flows", "dependencies", "influences", "loops", "parameters"
] as const;
export type ModelingCollection = typeof modelingCollections[number];
export type ModelingEdit = {
  collection: ModelingCollection | "model";
  id: string;
  value: Record<string, unknown> | null;
};

export function modelingItemId(item: SystemModel[ModelingCollection][number]): string {
  return "id" in item ? item.id : item.variableId;
}

export function applyModelingEdit(model: SystemModel, { collection, id, value }: ModelingEdit): unknown {
  if (collection === "model") return { ...model, ...value };
  const items = model[collection];
  const existing = items.some(item => modelingItemId(item) === id);
  const updated = items.flatMap(item => modelingItemId(item) !== id ? [item] : value ? [value] : []);
  if (!existing && value) updated.push(value);
  return { ...model, [collection]: updated };
}

export function reconcileModelingLayouts(model: SystemModel, layouts: ModelingLayouts): ModelingLayouts {
  const structureNodes = [
    ...model.entities.map(entity => entity.id),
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
      let point: Point;
      do {
        point = { x: next % 4 * 240, y: Math.floor(next / 4) * 170 };
        next++;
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
