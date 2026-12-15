import type { CalculationDependency, CausalInfluence, DiagramLayout, ModelingView, Point, Port, RelationRoute, StructureConnection, SystemModel } from "./model";
import { entityHierarchy } from "./entity-hierarchy";

export type Shape = Point & { width: number; height: number; round?: boolean; region?: boolean };
export const REGION_RADIUS = 12;
export type DiagramScene = {
  shapes: Map<string, Shape>;
  regions: Map<string, Shape>;
  collapsible: Set<string>;
  visibleEntities: Map<string, string>;
  structureBoundaries: Map<string, Shape>;
  connections: Map<string, Shape>;
  structureLinks: Map<string, StructureLink>;
  variableLinks: readonly VariableLink[];
  bounds: { left: number; top: number; right: number; bottom: number } | null;
};

type StructureLink = { paths: string[]; participants: Set<string>; label?: Point };

type VariableLink = {
  from: string;
  to: string;
  route?: RelationRoute;
  dependency?: CalculationDependency;
  influence?: CausalInfluence;
  sharesPipe?: boolean;
};

const directions: Record<Port, Point> = {
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
  top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 }
};

export function portPoint(shape: Shape, port: Port): Point {
  const { x, y } = directions[port];
  return { x: shape.x + x * shape.width / 2, y: shape.y + y * shape.height / 2 };
}

function offset(point: Point, direction: Point, distance: number): Point {
  return { x: point.x + direction.x * distance, y: point.y + direction.y * distance };
}

export function between(from: Point, to: Point, fraction: number): Point {
  return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction };
}

export function structureEndpoint(scene: DiagramScene, id: string): Shape | undefined {
  const visible = scene.visibleEntities.get(id);
  return visible === undefined ? undefined : scene.regions.get(visible) ?? scene.shapes.get(visible);
}

function encloses(frame: Shape, other: Shape) {
  return frame.region && frame !== other
    && Math.abs(frame.x - other.x) + other.width / 2 < frame.width / 2
    && Math.abs(frame.y - other.y) + other.height / 2 < frame.height / 2;
}

function facing(from: Point, to: Point): Port {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "right" : "left";
  return dy >= 0 ? "bottom" : "top";
}

function anchor(shape: Shape, port: Port | undefined, toward: Point, padding: number, shift = 0): Point {
  if (port) {
    const direction = directions[port];
    const radius = direction.x ? shape.width / 2 : shape.height / 2;
    const span = direction.x ? shape.height / 2 : shape.width / 2;
    const inset = shape.region ? REGION_RADIUS : 2;
    const distance = Math.max(-span + inset, Math.min(span - inset, shift));
    const depth = shape.round ? Math.sqrt(radius ** 2 - distance ** 2) : radius;
    return offset(offset(shape, direction, depth + padding), { x: Math.abs(direction.y), y: Math.abs(direction.x) }, distance);
  }
  const dx = toward.x - shape.x;
  const dy = toward.y - shape.y;
  if (!dx && !dy) return shape;
  const length = Math.hypot(dx, dy);
  let ratio = shape.round
    ? (shape.width / 2) / length
    : 1 / Math.max(Math.abs(dx) / (shape.width / 2), Math.abs(dy) / (shape.height / 2));
  if (shape.region) {
    const cx = shape.width / 2 - REGION_RADIUS;
    const cy = shape.height / 2 - REGION_RADIUS;
    if (Math.abs(dx * ratio) > cx && Math.abs(dy * ratio) > cy) {
      const projection = (Math.abs(dx) * cx + Math.abs(dy) * cy) / length;
      ratio = (projection + Math.sqrt(Math.max(0, projection ** 2 - cx ** 2 - cy ** 2 + REGION_RADIUS ** 2))) / length;
    }
  }
  const extended = ratio + padding / length;
  return { x: shape.x + dx * extended, y: shape.y + dy * extended };
}

export function edgeGeometry(from: Shape, to: Shape, route?: RelationRoute, padding = 0, bend?: Point) {
  const self = from === to;
  let fromPort = route?.from ?? (self ? "right" : facing(from, to));
  let toPort = route?.to ?? (self ? "top" : facing(to, from));
  const curve = route?.curve ?? (self ? 115 : route?.from || route?.to ? 55 : 0);
  const [startCurve, endCurve] = typeof curve === "number" ? [curve, curve] : curve;
  const fromEncloses = encloses(from, to);
  const toEncloses = encloses(to, from);
  const concentric = from.x === to.x && from.y === to.y;
  const startPort = startCurve || fromEncloses && concentric ? fromPort : route?.from;
  const endPort = endCurve || toEncloses && concentric ? toPort : route?.to;
  let start = anchor(from, startPort, to, padding, route?.fromOffset);
  let end = anchor(to, endPort, from, padding, route?.toOffset);
  if (fromEncloses) {
    toPort = route?.to ?? facing(to, start);
    end = anchor(to, endCurve ? toPort : endPort, start, padding, route?.toOffset);
  }
  if (toEncloses) {
    fromPort = route?.from ?? facing(from, end);
    start = anchor(from, startCurve ? fromPort : startPort, end, padding, route?.fromOffset);
  }
  let control1 = startCurve ? offset(start, directions[fromPort], fromEncloses ? -startCurve : startCurve) : between(start, end, 1 / 3);
  let control2 = endCurve ? offset(end, directions[toPort], toEncloses ? -endCurve : endCurve) : between(start, end, 2 / 3);
  if (bend) {
    control1 = offset(control1, bend, 1);
    control2 = offset(control2, bend, 1);
  }
  const pointAt = (t: number) => {
    const a = between(start, control1, t);
    const b = between(control1, control2, t);
    const c = between(control2, end, t);
    return between(between(a, b, t), between(b, c, t), t);
  };
  return {
    path: `M ${start.x} ${start.y} C ${control1.x} ${control1.y}, ${control2.x} ${control2.y}, ${end.x} ${end.y}`,
    pointAt,
    start, end
  };
}

export function valveSegments(from: Shape, valve: Shape, to: Shape) {
  return [edgeGeometry(from, valve), edgeGeometry(valve, to)] as const;
}

function structureParticipants(connection: StructureConnection, scene: DiagramScene) {
  const participants = new Map<string, string>();
  for (const id of connection.participantIds) {
    const visible = scene.visibleEntities.get(id);
    if (visible !== undefined && (visible === id || !participants.has(visible))) participants.set(visible, id);
  }
  return participants;
}

function binaryPair(ids: Iterable<string>) {
  return JSON.stringify([...ids].sort());
}

function structureConnections(model: SystemModel, layout: DiagramLayout, scene: DiagramScene,
  include: (point: Point, width?: number, height?: number) => void) {
  const entries = model.connections.map(connection => ({ connection, participants: structureParticipants(connection, scene) }));
  const parallel = new Map<string, { count: number; projected: boolean; drawn: number }>();
  for (const { connection, participants } of entries) {
    if (connection.participantIds.length !== 2 || participants.size !== 2) continue;
    const key = binaryPair(participants.keys());
    const group = parallel.get(key) ?? { count: 0, projected: false, drawn: 0 };
    group.count++;
    group.projected ||= connection.participantIds.some(id => !participants.has(id));
    parallel.set(key, group);
  }

  function includeEdge(edge: ReturnType<typeof edgeGeometry>) {
    for (const t of [0.25, 0.5, 0.75]) include(edge.pointAt(t), 40, 40);
    return edge.path;
  }

  for (const { connection, participants } of entries) {
    const ids = connection.participantIds;
    const visibleIds = new Set(participants.keys());
    if (ids.length === 2) {
      const [start, end] = ids;
      const visibleStart = scene.visibleEntities.get(start);
      const visibleEnd = scene.visibleEntities.get(end);
      if (visibleStart === undefined || visibleEnd === undefined) continue;
      if (visibleStart === visibleEnd && (start !== end || start !== visibleStart)) continue;
      const from = structureEndpoint(scene, start);
      const to = structureEndpoint(scene, end);
      if (!from || !to) continue;
      const route = layout.routes?.[connection.id];
      const projected = start !== visibleStart || end !== visibleEnd;
      const group = parallel.get(binaryPair(visibleIds));
      let bend: Point | undefined;
      if (group?.projected && group.count > 1) {
        // Fan out labels for connections that now share the same visible endpoints.
        const direction = visibleStart < visibleEnd ? 1 : -1;
        const dx = (to.x - from.x) * direction;
        const dy = (to.y - from.y) * direction;
        const length = Math.hypot(dx, dy) || 1;
        const lane = (group.drawn++ - (group.count - 1) / 2) * (44 + 66 * Math.abs(dy) / length);
        bend = { x: -dy / length * lane, y: dx / length * lane };
      }
      const edge = edgeGeometry(from, to, projected ? undefined : route, 0, bend);
      const label = edge.pointAt(route?.labelAt ?? 0.5);
      scene.structureLinks.set(connection.id, { paths: [includeEdge(edge)], label, participants: visibleIds });
      include(label, 124, 34);
      continue;
    }

    const point = layout.nodes[connection.id];
    if (!point || participants.size < 2) continue;
    const width = Math.max(94, Math.min(connection.name.length, 12) * 13 + 34);
    const hub = { ...point, width, height: 32 };
    scene.connections.set(connection.id, hub);
    include(hub, width, hub.height);
    const paths = [...participants].map(([visible, id]) => {
      const route = visible === id ? layout.routes?.[`${connection.id}/${id}`] : undefined;
      return includeEdge(edgeGeometry(structureEndpoint(scene, visible)!, hub, route));
    });
    scene.structureLinks.set(connection.id, { paths, participants: visibleIds });
  }
}

function variableLinks(model: SystemModel, layout: DiagramLayout, shapes: ReadonlyMap<string, Shape>): VariableLink[] {
  type Links = { dependencies: CalculationDependency[]; influences: CausalInfluence[] };
  const pair = (from: string, to: string) => JSON.stringify([from, to]);
  const groups = new Map<string, Links>();
  function group({ from, to }: CalculationDependency) {
    const key = pair(from, to);
    let links = groups.get(key);
    if (!links) {
      links = { dependencies: [], influences: [] };
      groups.set(key, links);
    }
    return links;
  }
  model.dependencies.forEach(dependency => group(dependency).dependencies.push(dependency));
  model.influences.forEach(influence => group(influence).influences.push(influence));

  const pipes = new Set(model.flows.flatMap(flow => shapes.has(flow.from) && shapes.has(flow.to) && shapes.has(flow.variableId)
    ? [pair(flow.from, flow.variableId), pair(flow.variableId, flow.to)] : []));
  function defaultReturnRoute(edge: CausalInfluence): RelationRoute | undefined {
    if (!pipes.has(pair(edge.to, edge.from))) return undefined;
    const from = shapes.get(edge.from);
    const to = shapes.get(edge.to);
    if (!from || !to) return undefined;
    const dx = Math.abs(from.x - to.x);
    const dy = Math.abs(from.y - to.y);
    const port = dx >= dy ? "top" : "right";
    return { from: port, to: port, curve: Math.min(100, Math.max(34, Math.hypot(dx, dy) * 0.47)) };
  }
  return [...groups].flatMap(([key, { dependencies, influences }]): VariableLink[] => {
    if (dependencies.length === 1 && influences.length === 1) {
      const [dependency] = dependencies;
      const [influence] = influences;
      return [{
        from: influence.from, to: influence.to, dependency, influence,
        route: layout.routes?.[dependency.id] ?? layout.routes?.[influence.id] ?? defaultReturnRoute(influence)
      }];
    }
    return [
      ...dependencies.map(dependency => ({
        from: dependency.from, to: dependency.to, dependency, route: layout.routes?.[dependency.id]
      })),
      ...influences.map(influence => {
        const authored = layout.routes?.[influence.id];
        const sharesPipe = !dependencies.length && influences.length === 1 && pipes.has(key) && !authored;
        return {
          from: influence.from, to: influence.to, influence, sharesPipe,
          route: authored ?? (sharesPipe ? undefined : defaultReturnRoute(influence))
        };
      })
    ];
  });
}

export function diagramScene(model: SystemModel, view: ModelingView, layout: DiagramLayout, collapsed?: ReadonlySet<string>): DiagramScene {
  const shapes = new Map<string, Shape>();
  const regions = new Map<string, Shape>();
  const collapsible = new Set<string>();
  const visibleEntities = new Map<string, string>();
  const structureBoundaries = new Map<string, Shape>();
  const connections = new Map<string, Shape>();
  const structureLinks = new Map<string, StructureLink>();
  let bounds: DiagramScene["bounds"] = null;
  function include(point: Point, width = 0, height = 0) {
    const { x, y } = point;
    const rect = { left: x - width / 2, top: y - height / 2, right: x + width / 2, bottom: y + height / 2 };
    bounds = bounds ? {
      left: Math.min(bounds.left, rect.left), top: Math.min(bounds.top, rect.top),
      right: Math.max(bounds.right, rect.right), bottom: Math.max(bounds.bottom, rect.bottom)
    } : rect;
  }
  function node(id: string, width: number, height: number, round = false) {
    const point = layout.nodes[id];
    if (!point) return;
    shapes.set(id, { ...point, width, height, round });
    include(point, width, height);
  }

  if (view === "structure") {
    for (const boundary of model.structureBoundaries) {
      const point = layout.nodes[boundary.id];
      if (!point) continue;
      const { width, height } = boundary;
      const labelWidth = Math.min(width - 16, Math.max(90, Array.from(boundary.name).length * 14 + 22));
      structureBoundaries.set(boundary.id, { ...point, width, height });
      shapes.set(boundary.id, { x: point.x - width / 2 + labelWidth / 2 + 8, y: point.y - height / 2 + 20, width: labelWidth, height: 27 });
      include(point, width, height);
    }
    const { children, ordered } = entityHierarchy(model.entities);
    const collapsedBy = new Map<string, string>();
    for (const entity of ordered) {
      const descendants = children.get(entity.id) ?? [];
      const group = layout.nodes[entity.id] && descendants.some(child => layout.nodes[child.id]);
      if (group) collapsible.add(entity.id);
      const ancestor = collapsedBy.get(entity.id) ?? (group && collapsed?.has(entity.id) ? entity.id : undefined);
      if (ancestor !== undefined) for (const child of descendants) collapsedBy.set(child.id, ancestor);
    }
    const entityShapes = new Map<string, Shape>();
    const entityRegions = new Map<string, Shape>();
    for (const entity of model.entities) {
      const point = layout.nodes[entity.id];
      if (point) entityShapes.set(entity.id, { ...point, width: 154, height: collapsible.has(entity.id) ? 32 : 68 });
    }
    // Lay out each header before hiding its region so the toggle stays in place.
    for (const entity of ordered.reverse()) {
      const shape = entityShapes.get(entity.id);
      if (!shape || !collapsible.has(entity.id)) continue;
      const contents = (children.get(entity.id) ?? []).flatMap(child => {
        const bounds = entityRegions.get(child.id) ?? entityShapes.get(child.id);
        return bounds ? [bounds] : [];
      });
      if (!contents.length) continue;
      let left = shape.x - 77;
      let right = shape.x + 97;
      let top = shape.y - 26;
      let bottom = shape.y + 34;
      for (const child of contents) {
        left = Math.min(left, child.x - child.width / 2 - 22);
        right = Math.max(right, child.x + child.width / 2 + 22);
        top = Math.min(top, child.y - child.height / 2 - 58);
        bottom = Math.max(bottom, child.y + child.height / 2 + 22);
      }
      const region = { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top, region: true };
      if (!collapsed?.has(entity.id)) entityRegions.set(entity.id, region);
      entityShapes.set(entity.id, { x: left + 88, y: top + 23, width: shape.width, height: shape.height });
    }
    for (const entity of model.entities) {
      const ancestor = collapsedBy.get(entity.id);
      if (ancestor !== undefined) {
        visibleEntities.set(entity.id, ancestor);
        continue;
      }
      const shape = entityShapes.get(entity.id);
      if (!shape) continue;
      visibleEntities.set(entity.id, entity.id);
      shapes.set(entity.id, shape);
      include(shape, shape.width, shape.height);
    }
    for (const [id, region] of entityRegions) {
      if (collapsedBy.has(id)) continue;
      regions.set(id, region);
      include(region, region.width, region.height);
    }
  } else {
    model.variables.forEach(variable => {
      if (variable.kind === "stock") node(variable.id, 188, 124);
      else if (variable.kind === "auxiliary") node(variable.id, 155, 58);
      else {
        node(variable.id, 39, 39, true);
        const point = layout.nodes[variable.id];
        const labelOffset = layout.flowLabelOffsets?.[variable.id];
        if (point) include({ x: point.x + (labelOffset?.x ?? 0), y: point.y + (labelOffset?.y ?? 0) + 44 }, 140, 42);
      }
    });
    model.boundaries.forEach(boundary => {
      node(boundary.id, 62, 62, true);
      const point = layout.nodes[boundary.id];
      if (point) include(offset(point, { x: 0, y: 1 }, 53), 136, 40);
    });
    model.loops.forEach(loop => {
      const point = layout.nodes[loop.id];
      if (point) include(point, 140, 35);
    });
  }

  const links = view === "variables" ? variableLinks(model, layout, shapes) : [];
  links.forEach(edge => {
    const from = shapes.get(edge.from);
    const to = shapes.get(edge.to);
    if (!from || !to) return;
    const geometry = edgeGeometry(from, to, edge.route);
    for (const t of [0.25, 0.5, 0.75]) include(geometry.pointAt(t), 40, 40);
  });

  const scene = { shapes, regions, collapsible, visibleEntities, structureBoundaries, connections, structureLinks, variableLinks: links, bounds };
  if (view === "structure") structureConnections(model, layout, scene, include);
  return { ...scene, bounds };
}
