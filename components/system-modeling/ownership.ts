import { binaryConnectionGeometry, type DiagramScene } from "./geometry";
import type { DiagramLayout, ModelingSelection, Point, StructureOwner, SystemModel } from "./model";

export type NamedOwner = StructureOwner & { name: string };

export function selectionOwner(model: SystemModel, selection: ModelingSelection | null): NamedOwner | undefined {
  const owner = selection?.type === "variable" ? model.variables.find(item => item.id === selection.id)?.owner : selection;
  if (owner?.type !== "entity" && owner?.type !== "connection") return undefined;
  const items = owner.type === "entity" ? model.entities : model.connections;
  const item = items.find(item => item.id === owner.id);
  return item && { type: owner.type, id: owner.id, name: item.name };
}

export function sameOwner(left: StructureOwner, right: StructureOwner) {
  return left.type === right.type && left.id === right.id;
}

export function structureAnchors(model: SystemModel, scene: DiagramScene, layout: DiagramLayout) {
  const relations = new Map<string, Point>(scene.connections);
  for (const relation of model.connections) {
    const link = binaryConnectionGeometry(relation, layout, scene.shapes);
    if (link) relations.set(relation.id, link.label);
  }
  return { entity: scene.shapes, connection: relations };
}
