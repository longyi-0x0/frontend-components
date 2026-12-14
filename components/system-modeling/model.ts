export type ModelingView = "structure" | "variables";
export type ModelingViewInput = ModelingView | "sfd" | "cld";

export type Point = { x: number; y: number };
export type Port = "top" | "right" | "bottom" | "left";

export type RelationRoute = {
  from?: Port;
  to?: Port;
  /** Shift an explicit port along its node edge, rightward or downward when positive. */
  fromOffset?: number;
  toOffset?: number;
  /** Control point distances along the two endpoint ports. */
  curve?: number | [number, number];
  labelAt?: number;
};

export type DiagramLayout = {
  /** Node IDs are scoped to a view and must be unique within that view. */
  nodes: Readonly<Record<string, Point>>;
  /** Optional routing by edge ID. Structure spokes use `relationId/entityId`. */
  routes?: Readonly<Record<string, RelationRoute>>;
  /** Optional offsets from the valve's default label placement, by flow variable ID. */
  flowLabelOffsets?: Readonly<Record<string, Point>>;
};

export type ModelingLayouts = Record<ModelingView, DiagramLayout>;
export type ModelingLayoutsInput = ModelingLayouts | Record<"structure" | "sfd" | "cld", DiagramLayout>;

export function normalizeLayouts(layouts: ModelingLayoutsInput): ModelingLayouts {
  if ("variables" in layouts) return layouts;
  return {
    structure: layouts.structure,
    variables: {
      ...layouts.sfd,
      nodes: { ...layouts.cld.nodes, ...layouts.sfd.nodes },
      routes: { ...layouts.cld.routes, ...layouts.sfd.routes }
    }
  };
}

export type StructureOwner = { type: "entity" | "connection"; id: string };
export type StructureSelection = StructureOwner | { type: "structureBoundary"; id: string };
export type ModelingSelection = StructureSelection | { type: "variable" | "loop" | "boundary" | "dependency" | "influence"; id: string };

type NamedItem = { id: string; name: string; description?: string };

export type SystemEntity = NamedItem & { category?: string; parentId?: string };
export type StructureBoundary = Pick<NamedItem, "id" | "name"> & { width: number; height: number };
export type StructureConnection = NamedItem & {
  participantIds: readonly string[];
  properties?: readonly { name: string; value: string }[];
};
export type SystemVariable = NamedItem & {
  kind: "stock" | "flow" | "auxiliary";
  unit: string;
  owner: StructureOwner;
  initialValue?: number;
  formula?: string;
  /** Optional fraction from 0 to 1 for the stock's level indicator. */
  fill?: number;
};
export type SystemBoundary = NamedItem & { kind: "source" | "sink" };
export type SystemFlow = {
  variableId: string;
  /** Stock variable or boundary IDs. */
  from: string;
  to: string;
};
export type CalculationDependency = { id: string; from: string; to: string };
export type CausalInfluence = CalculationDependency & { sign: "+" | "−"; delay?: boolean };
export type FeedbackLoop = NamedItem & {
  label: string;
  kind: "R" | "B";
  /** Influence IDs in the order they are traversed. */
  influenceIds: readonly string[];
};
export type ModelParameter = NamedItem & {
  defaultValue: number | string;
  unit: string;
  owner: StructureOwner;
  variableIds: readonly string[];
};

export type SystemModel = NamedItem & {
  entities: readonly SystemEntity[];
  structureBoundaries: readonly StructureBoundary[];
  connections: readonly StructureConnection[];
  variables: readonly SystemVariable[];
  boundaries: readonly SystemBoundary[];
  flows: readonly SystemFlow[];
  dependencies: readonly CalculationDependency[];
  influences: readonly CausalInfluence[];
  loops: readonly FeedbackLoop[];
  parameters: readonly ModelParameter[];
};

export const variableLabels = { stock: "存量", flow: "流量", auxiliary: "辅助变量" };
const numbers = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 12 });

export function formatValue(value: string | number) {
  return typeof value === "number" ? numbers.format(value) : value;
}
