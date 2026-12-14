import type { ModelingEdit, ModelingItemEdit } from "./editor-model";
import type { ModelingLayouts, ModelingSelection, ModelingView, Point, StructureOwner, SystemModel } from "./model";

export type PlacementTool = "entity" | "stock" | "auxiliary" | "source" | "sink";
export type ConnectionTool = "relation" | "pipe" | "dependency" | "influence";
export type EditorTool = "select" | "pan" | "loop" | "structureBoundary" | PlacementTool | ConnectionTool;

export function isPlacement(tool: EditorTool): tool is PlacementTool {
  return tool === "entity" || tool === "stock" || tool === "auxiliary" || tool === "source" || tool === "sink";
}

export function isConnection(tool: EditorTool): tool is ConnectionTool {
  return tool === "relation" || tool === "pipe" || tool === "dependency" || tool === "influence";
}

export function eligibleEndpoints(model: SystemModel, tool: ConnectionTool): { start: ReadonlySet<string>; end: ReadonlySet<string> } {
  if (tool === "relation") {
    const ids = new Set(model.entities.map(item => item.id));
    return { start: ids, end: ids };
  }
  if (tool === "pipe") {
    const stocks = model.variables.filter(variable => variable.kind === "stock").map(item => item.id);
    return {
      start: new Set([...stocks, ...model.boundaries.filter(item => item.kind === "source").map(item => item.id)]),
      end: new Set([...stocks, ...model.boundaries.filter(item => item.kind === "sink").map(item => item.id)])
    };
  }
  const ids = new Set(model.variables.map(item => item.id));
  return { start: ids, end: ids };
}

export function placementEdit(tool: PlacementTool, id: string, name: string, point: Point, owner?: StructureOwner, parentId?: string): {
  edit: ModelingItemEdit; selection: ModelingSelection;
} {
  if (tool === "entity") return {
    edit: { collection: "entities", id, value: { id, name, ...(parentId && { parentId }) }, position: { view: "structure", point } },
    selection: { type: "entity", id }
  };
  if (tool === "source" || tool === "sink") return {
    edit: { collection: "boundaries", id, value: { id, name, kind: tool }, position: { view: "variables", point } },
    selection: { type: "boundary", id }
  };
  if (!owner) throw Error("请选择变量归属的实体或结构连接。");
  return {
    edit: { collection: "variables", id, value: { id, name, kind: tool, unit: "", owner }, position: { view: "variables", point } },
    selection: { type: "variable", id }
  };
}

export function connectEdit(model: SystemModel, layouts: ModelingLayouts, tool: ConnectionTool, from: string, to: string,
  id: string, owner?: StructureOwner): { edit: ModelingEdit; selection: ModelingSelection } {
  const endpoints = eligibleEndpoints(model, tool);
  if (!endpoints.start.has(from) || !endpoints.end.has(to)) throw Error("请选择高亮的连线端点。");
  if ((tool === "relation" || tool === "pipe") && from === to) throw Error("起点和终点需要是两个不同的节点。");
  if (tool === "relation") return {
    edit: { collection: "connections", id, value: { id, name: "连接", participantIds: [from, to] } },
    selection: { type: "connection", id }
  };
  if (tool === "pipe") {
    if (!owner) throw Error("请选择流量归属的实体或结构连接。");
    const start = layouts.variables.nodes[from];
    const end = layouts.variables.nodes[to];
    if (!start || !end) throw Error("当前画布上找不到管线端点。");
    const point = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 };
    return {
      edit: { collection: "batch", edits: [
        { collection: "variables", id, value: { id, name: "流量", kind: "flow", unit: "", owner }, position: { view: "variables", point } },
        { collection: "flows", id, value: { variableId: id, from, to } }
      ] }, selection: { type: "variable", id }
    };
  }
  const direction = { id, from, to };
  return tool === "influence" ? {
    edit: { collection: "influences", id, value: { ...direction, sign: "+" } }, selection: { type: "influence", id }
  } : { edit: { collection: "dependencies", id, value: direction }, selection: { type: "dependency", id } };
}

export function loopEdit(model: SystemModel, layouts: ModelingLayouts, ids: readonly string[]): ModelingItemEdit | undefined {
  const links = ids.map(id => model.influences.find(item => item.id === id));
  const first = links[0];
  const last = links.at(-1);
  if (!first || !last || first.from !== last.to) return;
  const kind = links.filter(link => link?.sign === "−").length % 2 ? "B" : "R";
  let index = 1;
  while (model.loops.some(loop => loop.label === `${kind}${index}`)) index++;
  const points = links.flatMap(link => link && layouts.variables.nodes[link.from] ? [layouts.variables.nodes[link.from]] : []);
  const sum = points.reduce((total, point) => ({ x: total.x + point.x, y: total.y + point.y }), { x: 0, y: 0 });
  const id = crypto.randomUUID();
  const view: ModelingView = "variables";
  return {
    collection: "loops", id, value: { id, label: `${kind}${index}`, kind, name: "反馈回路", influenceIds: ids },
    position: points.length ? { view, point: { x: sum.x / points.length, y: sum.y / points.length - 52 } } : undefined
  };
}
