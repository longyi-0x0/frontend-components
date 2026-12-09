import type { ModelingLayouts, StructureOwner, SystemModel } from "../components/system-modeling";

const team: StructureOwner = { type: "entity", id: "support-team" };
const intake: StructureOwner = { type: "connection", id: "case-intake" };
const delivery: StructureOwner = { type: "connection", id: "resolution-delivery" };

export const serviceDeskModel: SystemModel = {
  id: "service-desk",
  name: "工单处理系统",
  entities: [
    { id: "request-channel", name: "受理渠道", category: "收件入口" },
    { id: "support-team", name: "支持团队", category: "处理单元", description: "团队维护待处理队列与在办队列，并在内部将待处理工单分派给成员。" },
    { id: "requester", name: "工单申请人", category: "服务对象" }
  ],
  connections: [
    { id: "case-intake", name: "工单接收", participantIds: ["request-channel", "support-team"] },
    { id: "resolution-delivery", name: "处理答复", participantIds: ["support-team", "requester"] }
  ],
  variables: [
    { id: "received", name: "接单速率", kind: "flow", unit: "件/小时", owner: intake },
    { id: "pending", name: "待处理工单", kind: "stock", unit: "件", initialValue: 42, owner: team },
    {
      id: "assigned", name: "分派速率", kind: "flow", unit: "件/小时", owner: team,
      description: "支持团队在单位时间内分派到在办队列的工单数。",
      formula: "min(积压压力 ÷ 100, 1) × 分派上限"
    },
    { id: "in-progress", name: "在办工单", kind: "stock", unit: "件", initialValue: 18, owner: team },
    { id: "completed", name: "结单速率", kind: "flow", unit: "件/小时", owner: delivery },
    {
      id: "pressure", name: "积压压力", kind: "auxiliary", unit: "%", owner: team,
      formula: "待处理工单 ÷ 队列参考量 × 100"
    }
  ],
  boundaries: [
    { id: "new-requests", name: "新提交工单", kind: "source" },
    { id: "closed-requests", name: "已答复工单", kind: "sink" }
  ],
  flows: [
    { variableId: "received", from: "new-requests", to: "pending" },
    { variableId: "assigned", from: "pending", to: "in-progress" },
    { variableId: "completed", from: "in-progress", to: "closed-requests" }
  ],
  dependencies: [
    { id: "pending-to-pressure", from: "pending", to: "pressure" },
    { id: "pressure-to-assignment", from: "pressure", to: "assigned" }
  ],
  influences: [
    { id: "receiving-adds-pending", from: "received", to: "pending", sign: "+" },
    { id: "pending-raises-pressure", from: "pending", to: "pressure", sign: "+" },
    { id: "pressure-raises-assignment", from: "pressure", to: "assigned", sign: "+", delay: true },
    { id: "assignment-reduces-pending", from: "assigned", to: "pending", sign: "−" },
    { id: "assignment-adds-in-progress", from: "assigned", to: "in-progress", sign: "+" },
    { id: "in-progress-raises-completion", from: "in-progress", to: "completed", sign: "+" },
    { id: "completion-reduces-in-progress", from: "completed", to: "in-progress", sign: "−" }
  ],
  loops: [
    {
      id: "backlog-balance", label: "B1", name: "积压调节", kind: "B",
      description: "工单积压触发分派调整，团队经过一段响应时间后提高分派速率，减少待处理工单。",
      influenceIds: ["pending-raises-pressure", "pressure-raises-assignment", "assignment-reduces-pending"]
    },
    {
      id: "completion-balance", label: "B2", name: "在办消化", kind: "B",
      influenceIds: ["in-progress-raises-completion", "completion-reduces-in-progress"]
    }
  ],
  parameters: [
    { id: "queue-reference", name: "队列参考量", defaultValue: 60, unit: "件", owner: team, variableIds: ["pressure"] },
    { id: "assignment-limit", name: "分派上限", defaultValue: 24, unit: "件/小时", owner: team, variableIds: ["assigned"] }
  ]
};

export const serviceDeskLayouts: ModelingLayouts = {
  structure: {
    nodes: {
      "request-channel": { x: 145, y: 250 }, "support-team": { x: 506, y: 250 }, requester: { x: 865, y: 250 }
    }
  },
  sfd: {
    nodes: {
      "new-requests": { x: 65, y: 325 }, received: { x: 211, y: 325 }, pending: { x: 390, y: 325 },
      assigned: { x: 587, y: 325 }, "in-progress": { x: 776, y: 325 }, completed: { x: 961, y: 325 },
      "closed-requests": { x: 1115, y: 325 }, pressure: { x: 587, y: 128 }
    },
    routes: {
      "pending-to-pressure": { from: "top", to: "left", curve: [106, 81] },
      "pressure-to-assignment": { from: "bottom", to: "top", curve: 0 }
    }
  },
  cld: {
    nodes: {
      received: { x: 85, y: 314 }, pending: { x: 341, y: 138 }, pressure: { x: 714, y: 138 },
      assigned: { x: 714, y: 405 }, "in-progress": { x: 1045, y: 405 }, completed: { x: 1045, y: 640 },
      "backlog-balance": { x: 540, y: 277 }, "completion-balance": { x: 1165, y: 522 }
    },
    routes: {
      "receiving-adds-pending": { from: "right", to: "left", curve: [53, 76], labelAt: 0.83 },
      "pending-raises-pressure": { from: "right", to: "left", curve: 0 },
      "pressure-raises-assignment": { from: "bottom", to: "top", curve: 0 },
      "assignment-reduces-pending": { from: "left", to: "bottom", curve: [177, 131], labelAt: 0.79 },
      "assignment-adds-in-progress": { from: "right", to: "left", curve: 0 },
      "in-progress-raises-completion": { from: "bottom", to: "top", curve: 0 },
      "completion-reduces-in-progress": { from: "right", to: "right", curve: 146 }
    }
  }
};
