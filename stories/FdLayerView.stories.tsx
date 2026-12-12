import React, { useLayoutEffect, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { mountFdLayerView, type FdLayer, type FdViewState } from "../components/fd-view/layer-view";

function FdLayerView({ layers, initialMode }: { layers: FdLayer[]; initialMode: FdViewState["mode"] }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<ReturnType<typeof mountFdLayerView> | null>(null);
  const [state, setState] = useState<FdViewState>({ mode: initialMode, layerId: layers[0].id });

  useLayoutEffect(() => {
    if (!root.current) return;
    view.current = mountFdLayerView(root.current, layers, setState);
    setState({ mode: initialMode, layerId: layers[0].id });
  }, [layers, initialMode]);

  useLayoutEffect(() => view.current?.update(state), [state]);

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
  name: "多层切换到俯视",
  play: async ({ canvas, userEvent }) => {
    const stack = await canvas.findByRole("button", { name: "多层" });
    const top = canvas.getByRole("button", { name: "俯视" });
    const second = canvas.getByRole("button", { name: "第 2 层" });
    await expect(stack).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(second);
    await expect(top).toHaveAttribute("aria-pressed", "true");
    await expect(second).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(stack);
    await expect(stack).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(top);
    await expect(second).toHaveAttribute("aria-pressed", "true");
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
