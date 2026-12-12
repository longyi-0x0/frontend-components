import React, { useLayoutEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { mountFdLayerView, type FdLayer, type FdViewState } from "../components/fd-view/layer-view";

function FdLayerView({ layers, initialMode }: { layers: FdLayer[]; initialMode: FdViewState["mode"] }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!root.current) return;
    const view = mountFdLayerView(root.current, layers, state => view.update(state));
    view.update({ mode: initialMode, layerId: layers[0].id });
  }, [layers, initialMode]);

  return <div ref={root} style={{ height: "min(620px, 85vh)" }} />;
}

const meta = {
  id: "fd-layer-view",
  title: "FD 图层/视角切换",
  component: FdLayerView,
  args: {
    initialMode: "stack",
    layers: [
      { id: "layer-1", name: "第 1 层" },
      { id: "layer-2", name: "第 2 层" },
      { id: "layer-3", name: "第 3 层" },
    ],
  },
  argTypes: { layers: { control: false } },
} satisfies Meta<typeof FdLayerView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Stack: Story = {
  name: "抽出图层再插回",
  play: async ({ canvas, userEvent }) => {
    const second = await canvas.findByRole("button", { name: "俯视第 2 层" });
    await userEvent.click(second);
    const backdrop = canvas.getByRole("button", { name: "返回多层视角" });
    const plane = canvas.getByRole("group", { name: "第 2 层画布" });
    await expect(backdrop).toBeVisible();
    await expect(canvas.queryByRole("group", { name: "第 1 层画布" })).not.toBeInTheDocument();
    await userEvent.click(plane);
    await expect(backdrop).toBeVisible();
    await userEvent.click(backdrop);
    await expect(second).toBeVisible();
    await expect(canvas.getByRole("button", { name: "俯视第 3 层" })).toBeVisible();
  },
};

export const Top: Story = {
  name: "俯视",
  args: { initialMode: "top" },
};

export const SingleLayer: Story = {
  name: "单层",
  args: { layers: [{ id: "layer-1", name: "第 1 层" }] },
};
