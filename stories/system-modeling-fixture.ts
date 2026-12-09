import type { ModelingLayouts, StructureOwner, SystemModel } from "../components/system-modeling";

const reservoir: StructureOwner = { type: "entity", id: "reservoir" };
const inflow: StructureOwner = { type: "connection", id: "upstream-supply" };
const dispatch: StructureOwner = { type: "connection", id: "spillway-dispatch" };

export const reservoirModel: SystemModel = {
  id: "reservoir-system",
  name: "水库供水系统",
  entities: [
    { id: "upstream", name: "上游集水区", category: "水源", description: "汇集降雨与径流，为水库提供来水。" },
    { id: "reservoir", name: "水库", category: "蓄水设施", description: "接收入库来水，并为下游供水储备水量。" },
    { id: "gate", name: "闸门", category: "泄流设施", description: "根据调度规则控制出库水量。" },
    { id: "downstream", name: "下游河道", category: "受水水体", description: "接收水库经闸门释放的水量。" }
  ],
  connections: [
    { id: "upstream-supply", name: "上游补给", participantIds: ["upstream", "reservoir"], properties: [{ name: "介质", value: "水" }] },
    {
      id: "spillway-dispatch", name: "泄水调度", participantIds: ["reservoir", "gate", "downstream"],
      description: "水库提供蓄水状态，闸门执行泄流，下游河道接收出库水量。",
      properties: [{ name: "介质", value: "水" }, { name: "规则", value: "按库容占比泄流" }]
    }
  ],
  variables: [
    { id: "storage", kind: "stock", name: "水库蓄水量", unit: "m³", owner: reservoir, initialValue: 4_800_000, fill: 0.6, description: "库内累积的水量，由入库与出库的差额决定。" },
    { id: "inlet", kind: "flow", name: "入库流量", unit: "m³/s", owner: inflow, description: "单位时间内从上游汇入水库的水量。" },
    { id: "outlet", kind: "flow", name: "出库流量", unit: "m³/s", owner: dispatch, formula: "库容占比 ÷ 100 × 最大泄流速率", description: "单位时间内通过闸门流向下游的水量。" },
    { id: "occupancy", kind: "auxiliary", name: "库容占比", unit: "%", owner: reservoir, formula: "水库蓄水量 ÷ 最大库容 × 100", description: "当前水库蓄水量占最大库容的百分比。" }
  ],
  boundaries: [
    { id: "source", kind: "source", name: "上游来水" },
    { id: "sink", kind: "sink", name: "下游河道" }
  ],
  flows: [
    { variableId: "inlet", from: "source", to: "storage" },
    { variableId: "outlet", from: "storage", to: "sink" }
  ],
  dependencies: [
    { id: "storage-to-occupancy", from: "storage", to: "occupancy" },
    { id: "occupancy-to-outlet", from: "occupancy", to: "outlet" }
  ],
  influences: [
    { id: "cld-storage-occupancy", from: "storage", to: "occupancy", sign: "+" },
    { id: "cld-occupancy-outlet", from: "occupancy", to: "outlet", sign: "+" },
    { id: "cld-outlet-storage", from: "outlet", to: "storage", sign: "−" },
    { id: "cld-inlet-storage", from: "inlet", to: "storage", sign: "+" }
  ],
  loops: [
    {
      id: "release-balance", label: "B1", name: "泄流平衡", kind: "B",
      influenceIds: ["cld-storage-occupancy", "cld-occupancy-outlet", "cld-outlet-storage"],
      description: "蓄水量增加使库容占比上升，带动出库流量增加，进而减少蓄水量。"
    }
  ],
  parameters: [
    { id: "capacity", name: "最大库容", defaultValue: 8_000_000, unit: "m³", owner: reservoir, variableIds: ["occupancy"] },
    { id: "max-release", name: "最大泄流速率", defaultValue: 120, unit: "m³/s", owner: dispatch, variableIds: ["outlet"] }
  ]
};

export const reservoirLayouts: ModelingLayouts = {
  sfd: {
    nodes: {
      source: { x: 83, y: 325 }, inlet: { x: 270, y: 325 }, storage: { x: 480, y: 325 },
      outlet: { x: 690, y: 325 }, sink: { x: 886, y: 325 }, occupancy: { x: 690, y: 130 }
    },
    routes: {
      "storage-to-occupancy": { from: "top", to: "left", curve: [105, 85] },
      "occupancy-to-outlet": { from: "bottom", to: "top", curve: 0 }
    }
  },
  cld: {
    nodes: {
      inlet: { x: 99, y: 311 }, storage: { x: 368, y: 148 }, occupancy: { x: 774, y: 162 },
      outlet: { x: 774, y: 450 }, "release-balance": { x: 597, y: 292 }
    },
    routes: {
      "cld-storage-occupancy": { from: "right", to: "left", curve: 88, labelAt: 0.82 },
      "cld-occupancy-outlet": { from: "bottom", to: "top", curve: 0, labelAt: 0.82 },
      "cld-outlet-storage": { from: "left", to: "bottom", curve: [192, 166], labelAt: 0.86 },
      "cld-inlet-storage": { from: "right", to: "left", curve: [55, 78], labelAt: 0.84 }
    }
  },
  structure: {
    nodes: {
      upstream: { x: 101, y: 336 }, reservoir: { x: 365, y: 336 }, gate: { x: 620, y: 336 },
      downstream: { x: 878, y: 336 }, "spillway-dispatch": { x: 620, y: 133 }
    },
    routes: {
      "spillway-dispatch/reservoir": { from: "top", to: "left", curve: [114, 100] },
      "spillway-dispatch/gate": { from: "top", to: "bottom", curve: 0 },
      "spillway-dispatch/downstream": { from: "top", to: "right", curve: [114, 100] }
    }
  }
};

export const denseReservoirModel: SystemModel = {
  ...reservoirModel,
  id: "extended-reservoir-system",
  name: "水库供水系统 · 扩展",
  entities: [
    ...reservoirModel.entities,
    { id: "station", name: "来水监测站", category: "监测设施" },
    { id: "treatment", name: "净水厂", category: "处理设施" },
    { id: "town", name: "城区管网", category: "用水设施" }
  ],
  connections: [
    ...reservoirModel.connections,
    { id: "forecast-link", name: "径流监测", participantIds: ["upstream", "station"] },
    { id: "treatment-link", name: "抽水输送", participantIds: ["reservoir", "treatment"], properties: [{ name: "介质", value: "原水" }] },
    { id: "distribution-link", name: "城区配水", participantIds: ["treatment", "town"] }
  ],
  variables: [
    ...reservoirModel.variables,
    { id: "forecast", kind: "auxiliary", name: "预报来水量", unit: "m³/s", owner: { type: "connection", id: "forecast-link" } },
    { id: "raw-storage", kind: "stock", name: "原水池水量", unit: "m³", fill: 0.36, owner: { type: "entity", id: "treatment" }, initialValue: 7200 },
    { id: "clean-storage", kind: "stock", name: "清水池水量", unit: "m³", fill: 0.52, owner: { type: "entity", id: "treatment" }, initialValue: 9600 },
    { id: "pump", kind: "flow", name: "抽水流量", unit: "m³/s", owner: { type: "connection", id: "treatment-link" } },
    { id: "treat", kind: "flow", name: "净化流量", unit: "m³/s", owner: { type: "entity", id: "treatment" } },
    { id: "supply", kind: "flow", name: "配水流量", unit: "m³/s", owner: { type: "connection", id: "distribution-link" } },
    { id: "demand", kind: "auxiliary", name: "城区用水需求", unit: "m³/s", owner: { type: "entity", id: "town" } }
  ],
  boundaries: [...reservoirModel.boundaries, { id: "users", name: "城区用户", kind: "sink" }],
  flows: [
    ...reservoirModel.flows,
    { variableId: "pump", from: "storage", to: "raw-storage" },
    { variableId: "treat", from: "raw-storage", to: "clean-storage" },
    { variableId: "supply", from: "clean-storage", to: "users" }
  ],
  dependencies: [
    ...reservoirModel.dependencies,
    { id: "forecast-inlet", from: "forecast", to: "inlet" },
    { id: "demand-supply", from: "demand", to: "supply" }
  ],
  influences: [
    ...reservoirModel.influences,
    { id: "forecast-affects-inlet", from: "forecast", to: "inlet", sign: "+", delay: true },
    { id: "storage-affects-pump", from: "storage", to: "pump", sign: "+" },
    { id: "pump-affects-raw", from: "pump", to: "raw-storage", sign: "+" },
    { id: "raw-affects-treat", from: "raw-storage", to: "treat", sign: "+" },
    { id: "treat-affects-clean", from: "treat", to: "clean-storage", sign: "+" },
    { id: "clean-affects-supply", from: "clean-storage", to: "supply", sign: "+" },
    { id: "demand-affects-supply", from: "demand", to: "supply", sign: "+" },
    { id: "supply-affects-clean", from: "supply", to: "clean-storage", sign: "−" }
  ],
  loops: [
    ...reservoirModel.loops,
    { id: "supply-balance", label: "B2", name: "配水平衡", kind: "B", influenceIds: ["clean-affects-supply", "supply-affects-clean"] }
  ]
};

export const denseReservoirLayouts: ModelingLayouts = {
  sfd: {
    nodes: {
      source: { x: 62, y: 242 }, inlet: { x: 232, y: 242 }, storage: { x: 442, y: 242 },
      outlet: { x: 666, y: 242 }, sink: { x: 872, y: 242 },
      forecast: { x: 232, y: 61 }, occupancy: { x: 666, y: 61 },
      pump: { x: 306, y: 387 }, "raw-storage": { x: 442, y: 555 },
      treat: { x: 634, y: 555 }, "clean-storage": { x: 837, y: 555 },
      supply: { x: 1034, y: 555 }, users: { x: 1203, y: 555 },
      demand: { x: 1034, y: 375 }
    },
    routes: reservoirLayouts.sfd.routes,
    flowLabelOffsets: { pump: { x: -63, y: -17 } }
  },
  cld: {
    nodes: {
      forecast: { x: 62, y: 522 }, inlet: { x: 62, y: 306 }, storage: { x: 332, y: 152 },
      occupancy: { x: 746, y: 152 }, outlet: { x: 746, y: 385 }, "release-balance": { x: 580, y: 255 },
      pump: { x: 305, y: 385 }, "raw-storage": { x: 305, y: 595 }, treat: { x: 545, y: 595 },
      "clean-storage": { x: 813, y: 595 }, supply: { x: 1100, y: 595 }, demand: { x: 1100, y: 385 },
      "supply-balance": { x: 959, y: 654 }
    },
    routes: {
      ...reservoirLayouts.cld.routes,
      "cld-storage-occupancy": { from: "top", to: "left", curve: [92, 105], labelAt: 0.82 },
      "cld-outlet-storage": { from: "left", to: "right", curve: [225, 99], labelAt: 0.78 },
      "storage-affects-pump": { from: "bottom", to: "top", curve: 48 },
      "clean-affects-supply": { from: "right", to: "left", curve: 0 },
      "supply-affects-clean": { from: "bottom", to: "bottom", curve: 128, labelAt: 0.77 }
    }
  },
  structure: {
    nodes: {
      ...reservoirLayouts.structure.nodes, station: { x: 101, y: 535 },
      treatment: { x: 365, y: 535 }, town: { x: 715, y: 535 }
    },
    routes: reservoirLayouts.structure.routes
  }
};

export const emptyModel: SystemModel = {
  id: "empty-system", name: "未命名系统", entities: [], connections: [], variables: [],
  boundaries: [], flows: [], dependencies: [], influences: [], loops: [], parameters: []
};
