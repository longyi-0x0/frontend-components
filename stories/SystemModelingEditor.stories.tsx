import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { reconcileModelingLayouts, SystemModelingEditor, type ModelingLayouts, type SystemModel } from "../components/system-modeling";
import { emptyModel, reservoirLayouts, reservoirModel } from "./system-modeling-fixture";

const meta = {
  title: "重型组件/图谱与画布/系统模型编辑器",
  id: "system-modeling-editor",
  component: SystemModelingEditor,
  parameters: { layout: "fullscreen" },
  args: { model: reservoirModel, layouts: reservoirLayouts, onEdit: () => {}, onLayoutsChange: () => {} },
  render: function Render(args) {
    type Document = { model: SystemModel; layouts: ModelingLayouts };
    const [history, setHistory] = useState<{ past: Document[]; current: Document; future: Document[] }>(
      { past: [], current: { model: args.model, layouts: args.layouts }, future: [] });
    const { past, current, future } = history;
    function update(document: Document) {
      setHistory({ past: [...past, current], current: document, future: [] });
    }
    return <div style={{ height: "100dvh" }}>
      <SystemModelingEditor model={current.model} layouts={current.layouts} history={{
        undo: past.length ? () => setHistory({ past: past.slice(0, -1), current: past.at(-1)!, future: [current, ...future] }) : undefined,
        redo: future.length ? () => setHistory({ past: [...past, current], current: future[0], future: future.slice(1) }) : undefined
      }} onEdit={(_, candidate) => {
        const model = candidate.model as SystemModel;
        update({ model, layouts: reconcileModelingLayouts(model, candidate.layouts) });
      }} onLayoutsChange={layouts => update({ ...current, layouts })}
        onDeleteStructure={args.onDeleteStructure && (target => {
          const collection = target.type === "entity" ? "entities" : target.type === "connection" ? "connections" : "structureBoundaries";
          const model = { ...current.model, [collection]: current.model[collection].filter(item => item.id !== target.id) };
          update({ model, layouts: reconcileModelingLayouts(model, current.layouts) });
        })} />
    </div>;
  }
} satisfies Meta<typeof SystemModelingEditor>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Reservoir: Story = { name: "编辑水库供水系统" };
export const Empty: Story = { name: "从空白建模", args: { model: emptyModel, layouts: { structure: { nodes: {} }, variables: { nodes: {} } } } };
export const QuickDelete: Story = {
  name: "从选中项工具条删除实体",
  args: { model: { ...emptyModel, entities: reservoirModel.entities.slice(0, 1) }, onDeleteStructure: () => {} },
};

export const NestedStructure: Story = {
  name: "递归结构与随要素打开的详情",
  args: {
    model: {
      ...emptyModel,
      entities: [
        { id: "utility", name: "供水系统", description: "负责蓄水、处理与供水。" },
        { id: "reservoir", name: "水库", parentId: "utility", description: "调节季节用水波动。" },
        { id: "gate", name: "出水闸", parentId: "reservoir" },
        { id: "city", name: "用水户" },
        { id: "station", name: "监测站" },
      ],
      connections: [
        { id: "supply", name: "供水", participantIds: ["utility", "city"] },
        { id: "monitoring", name: "流量监测", participantIds: ["gate", "station"] },
      ],
    },
    layouts: {
      structure: { nodes: {
        utility: { x: -220, y: -165 }, reservoir: { x: -185, y: -50 }, gate: { x: -150, y: 70 },
        city: { x: 250, y: -85 }, station: { x: 250, y: 116 },
      } },
      variables: { nodes: {} },
    },
  },
};

export const StructureBoundaries: Story = {
  name: "绘制和调整系统边界",
  args: {
    model: {
      ...emptyModel,
      structureBoundaries: [{ id: "boundary", name: "供水范围", width: 460, height: 280 }],
      entities: [{ id: "reservoir", name: "水库" }],
    },
    layouts: { structure: { nodes: { boundary: { x: 0, y: 0 }, reservoir: { x: 0, y: 40 } } }, variables: { nodes: {} } },
    onDeleteStructure: () => {},
  },
};
