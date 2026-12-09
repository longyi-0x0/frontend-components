import type { DiagramLayout, ModelingView, Point, Port, RelationRoute, SystemModel } from "./model";

export type Shape = Point & { width: number; height: number; round?: boolean };
type Scene = {
  shapes: Map<string, Shape>;
  connections: Map<string, Shape>;
  bounds: { left: number; top: number; right: number; bottom: number } | null;
};

const directions: Record<Port, Point> = {
  left: { x: -1, y: 0 }, right: { x: 1, y: 0 },
  top: { x: 0, y: -1 }, bottom: { x: 0, y: 1 }
};

function offset(point: Point, direction: Point, distance: number): Point {
  return { x: point.x + direction.x * distance, y: point.y + direction.y * distance };
}

export function between(from: Point, to: Point, fraction: number): Point {
  return { x: from.x + (to.x - from.x) * fraction, y: from.y + (to.y - from.y) * fraction };
}

function facing(from: Point, to: Point): Port {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "right" : "left";
  return dy >= 0 ? "bottom" : "top";
}

function anchor(shape: Shape, port: Port | undefined, toward: Point, padding = 0): Point {
  if (port) {
    const direction = directions[port];
    const radius = direction.x ? shape.width / 2 : shape.height / 2;
    return offset(shape, direction, radius + padding);
  }
  const dx = toward.x - shape.x;
  const dy = toward.y - shape.y;
  if (!dx && !dy) return shape;
  const ratio = shape.round
    ? (shape.width / 2) / Math.hypot(dx, dy)
    : 1 / Math.max(Math.abs(dx) / (shape.width / 2), Math.abs(dy) / (shape.height / 2));
  const extended = ratio + padding / Math.hypot(dx, dy);
  return { x: shape.x + dx * extended, y: shape.y + dy * extended };
}

export function edgeGeometry(from: Shape, to: Shape, route?: RelationRoute, padding = 0) {
  const self = from === to;
  const fromPort = route?.from ?? (self ? "right" : facing(from, to));
  const toPort = route?.to ?? (self ? "top" : facing(to, from));
  const curve = route?.curve ?? (self ? 115 : route?.from || route?.to ? 55 : 0);
  const [startCurve, endCurve] = typeof curve === "number" ? [curve, curve] : curve;
  const start = anchor(from, startCurve ? fromPort : route?.from, to, padding);
  const end = anchor(to, endCurve ? toPort : route?.to, from, padding);
  const control1 = startCurve ? offset(start, directions[fromPort], startCurve) : between(start, end, 1 / 3);
  const control2 = endCurve ? offset(end, directions[toPort], endCurve) : between(start, end, 2 / 3);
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

export function diagramScene(model: SystemModel, view: ModelingView, layout: DiagramLayout): Scene {
  const shapes = new Map<string, Shape>();
  const connections = new Map<string, Shape>();
  let bounds: Scene["bounds"] = null;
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
    model.entities.forEach(entity => node(entity.id, 154, 68));
    model.connections.forEach(connection => {
      const participants = connection.participantIds.flatMap(id => {
        const shape = shapes.get(id);
        return shape ? [shape] : [];
      });
      if (participants.length < 2) return;
      if (connection.participantIds.length === 2) {
        include(between(participants[0], participants[1], 0.5), 124, 34);
        return;
      }
      const point = layout.nodes[connection.id];
      if (!point) return;
      const width = Math.max(94, Math.min(connection.name.length, 12) * 13 + 34);
      connections.set(connection.id, { ...point, width, height: 32 });
      include(point, width, 32);
    });
  } else {
    model.variables.forEach(variable => {
      if (view === "cld") node(variable.id, 172, 66);
      else if (variable.kind === "stock") node(variable.id, 188, 124);
      else if (variable.kind === "auxiliary") node(variable.id, 155, 58);
      else {
        node(variable.id, 39, 39, true);
        const point = layout.nodes[variable.id];
        const labelOffset = layout.flowLabelOffsets?.[variable.id];
        if (point) include({ x: point.x + (labelOffset?.x ?? 0), y: point.y + (labelOffset?.y ?? 0) + 44 }, 140, 42);
      }
    });
    if (view === "sfd") {
      model.boundaries.forEach(boundary => {
        node(boundary.id, 62, 62, true);
        const point = layout.nodes[boundary.id];
        if (point) include(offset(point, { x: 0, y: 1 }, 53), 136, 40);
      });
    }
    if (view === "cld") {
      model.loops.forEach(loop => {
        const point = layout.nodes[loop.id];
        if (point) include(point, 140, 35);
      });
    }
  }

  const edges = view === "structure"
    ? model.connections.flatMap(relation => relation.participantIds.length === 2
      ? [{ id: relation.id, from: relation.participantIds[0], to: relation.participantIds[1] }]
      : relation.participantIds.map(id => ({ id: `${relation.id}/${id}`, from: id, to: relation.id })))
    : view === "sfd" ? model.dependencies : model.influences;
  edges.forEach(edge => {
    const from = shapes.get(edge.from);
    const to = shapes.get(edge.to) ?? connections.get(edge.to);
    if (!from || !to) return;
    const geometry = edgeGeometry(from, to, layout.routes?.[edge.id]);
    for (const t of [0.25, 0.5, 0.75]) include(geometry.pointAt(t), 24, 24);
  });

  return { shapes, connections, bounds };
}
