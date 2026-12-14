import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { reconcileModelingLayouts, SystemModelingEditor, type ModelingLayouts, type SystemModel } from "../components/system-modeling";
import { emptyModel, reservoirLayouts, reservoirModel } from "./system-modeling-fixture";

const meta = {
  title: "建模/系统模型编辑器",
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
          const collection = target.type === "entity" ? "entities" : "connections";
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
