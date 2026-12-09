import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { applyModelingEdit, reconcileModelingLayouts, SystemModelingEditor, type SystemModel } from "../components/system-modeling";
import { emptyModel, reservoirLayouts, reservoirModel } from "./system-modeling-fixture";

const meta = {
  title: "建模/系统模型编辑器",
  id: "system-modeling-editor",
  component: SystemModelingEditor,
  parameters: { layout: "fullscreen" },
  args: { model: reservoirModel, layouts: reservoirLayouts, onEdit: () => {}, onLayoutsChange: () => {} },
  render: function Render(args) {
    const [model, setModel] = useState(args.model);
    const [layouts, setLayouts] = useState(args.layouts);
    return <div style={{ height: "100dvh" }}>
      <SystemModelingEditor model={model} layouts={layouts} saveStatus="Storybook 样例"
        onEdit={edit => {
          const next = applyModelingEdit(model, edit) as SystemModel;
          setModel(next);
          setLayouts(reconcileModelingLayouts(next, layouts));
        }} onLayoutsChange={setLayouts} />
    </div>;
  }
} satisfies Meta<typeof SystemModelingEditor>;

export default meta;
type Story = StoryObj<typeof meta>;
export const Reservoir: Story = { name: "编辑水库供水系统" };
export const Empty: Story = { name: "从空白建模", args: { model: emptyModel, layouts: { structure: { nodes: {} }, variables: { nodes: {} } } } };
