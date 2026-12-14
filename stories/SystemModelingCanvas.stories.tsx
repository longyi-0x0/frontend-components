import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useArgs } from "storybook/preview-api";
import { SystemModelingCanvas, type SystemModelingCanvasProps } from "../components/system-modeling";
import { serviceDeskLayouts, serviceDeskModel } from "./service-desk-modeling-fixture";
import { denseReservoirLayouts, denseReservoirModel, emptyModel, reservoirLayouts, reservoirModel } from "./system-modeling-fixture";

const meta = {
  id: "system-modeling-canvas",
  title: "重型组件/图谱与画布/系统建模画布",
  component: SystemModelingCanvas,
  parameters: { layout: "fullscreen", controls: { include: ["view", "zoom", "selection", "model", "layouts"] } },
  argTypes: {
    view: {
      options: ["structure", "variables"],
      control: { type: "radio", labels: { structure: "系统要素层", variables: "变量图" } }
    },
    zoom: { control: { type: "range", min: 0.25, max: 2.5, step: 0.05 } },
    selection: { control: "object" },
    model: { control: "object" },
    layouts: { control: "object" }
  },
  args: { model: reservoirModel, layouts: reservoirLayouts, view: "variables", selection: null, zoom: 1 },
  render: function Render(args) {
    const [, updateArgs] = useArgs<SystemModelingCanvasProps>();
    return (
      <div style={{ height: "100dvh" }}>
        <SystemModelingCanvas {...args}
          onSelectionChange={selection => updateArgs({ selection })}
          onLayoutsChange={layouts => updateArgs({ layouts })}/>
      </div>
    );
  }
} satisfies Meta<typeof SystemModelingCanvas>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Reservoir: Story = { name: "水库供水系统" };
export const Structure: Story = { name: "要素关系图", args: { view: "structure" } };
export const Ownership: Story = {
  name: "跨层归属",
  args: { view: "structure", selection: { type: "entity", id: "reservoir" } }
};
export const ServiceDesk: Story = { name: "工单处理系统", args: { model: serviceDeskModel, layouts: serviceDeskLayouts } };
export const Selected: Story = { name: "选中存量", args: { selection: { type: "variable", id: "storage" } } };
export const Empty: Story = { name: "空画布", args: { model: emptyModel, layouts: { structure: { nodes: {} }, variables: { nodes: {} } } } };
export const HighDensity: Story = { name: "高密度模型", args: { model: denseReservoirModel, layouts: denseReservoirLayouts } };
