import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useArgs } from "storybook/preview-api";
import { SystemModelingCanvas, type SystemModelingCanvasProps } from "../components/system-modeling";
import { serviceDeskLayouts, serviceDeskModel } from "./service-desk-modeling-fixture";
import { denseReservoirLayouts, denseReservoirModel, emptyModel, reservoirLayouts, reservoirModel } from "./system-modeling-fixture";

const meta = {
  id: "system-modeling-canvas",
  title: "建模/系统建模画布",
  component: SystemModelingCanvas,
  parameters: { layout: "fullscreen", controls: { include: ["view", "zoom", "selection", "model", "layouts"] } },
  argTypes: {
    view: {
      options: ["structure", "sfd", "cld"],
      control: { type: "radio", labels: { structure: "系统要素层", sfd: "存量流量图", cld: "因果回路图" } }
    },
    zoom: { control: { type: "range", min: 0.25, max: 2.5, step: 0.05 } },
    selection: { control: "object" },
    model: { control: "object" },
    layouts: { control: "object" }
  },
  args: { model: reservoirModel, layouts: reservoirLayouts, view: "sfd", selection: null, zoom: 1 },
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
export const ServiceDesk: Story = { name: "工单处理系统", args: { model: serviceDeskModel, layouts: serviceDeskLayouts } };
export const Selected: Story = { name: "选中存量", args: { selection: { type: "variable", id: "storage" } } };
export const Empty: Story = { name: "空画布", args: { model: emptyModel, layouts: { structure: { nodes: {} }, sfd: { nodes: {} }, cld: { nodes: {} } } } };
export const HighDensity: Story = { name: "高密度模型", args: { model: denseReservoirModel, layouts: denseReservoirLayouts } };
