import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { SystemModelingCanvas } from "../components/system-modeling";
import { serviceDeskLayouts, serviceDeskModel } from "./service-desk-modeling-fixture";
import { denseReservoirLayouts, denseReservoirModel, emptyModel, reservoirLayouts, reservoirModel } from "./system-modeling-fixture";

const meta = {
  id: "system-modeling-canvas",
  title: "建模/系统建模画布",
  component: SystemModelingCanvas,
  parameters: { layout: "fullscreen", controls: { disable: true } },
  args: { model: reservoirModel, initialLayouts: reservoirLayouts },
  render: args => (
    <div style={{ height: "100dvh" }}>
      <SystemModelingCanvas key={`${args.model.id}/${args.initialView ?? "sfd"}/${args.initialSelection?.id ?? ""}`} {...args}/>
    </div>
  )
} satisfies Meta<typeof SystemModelingCanvas>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Reservoir: Story = { name: "水库供水系统" };
export const ServiceDesk: Story = { name: "工单处理系统", args: { model: serviceDeskModel, initialLayouts: serviceDeskLayouts } };
export const Selected: Story = { name: "选中存量", args: { initialSelection: { type: "variable", id: "storage" } } };
export const Empty: Story = { name: "空画布", args: { model: emptyModel, initialLayouts: { structure: { nodes: {} }, sfd: { nodes: {} }, cld: { nodes: {} } } } };
export const HighDensity: Story = { name: "高密度模型", args: { model: denseReservoirModel, initialLayouts: denseReservoirLayouts } };
