import React, { useLayoutEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { mountFdLayerView, type FdLayer, type FdViewState } from "../components/fd-view/layer-view";

function FdLayerView({ layers, initialMode }: { layers: FdLayer[]; initialMode: FdViewState["mode"] }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!root.current) return;
    const view = mountFdLayerView(root.current, layers, state => view.update(state), () => {});
    view.update({ mode: initialMode, layerId: layers[0].id });
    return () => view.destroy();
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
      {
        id: "layer-1",
        name: "第 1 层",
        strokes: [{ tool: "pen", color: "#526ebb", width: 8, points: [280, 520, 450, 280, 580, 420, 760, 280, 920, 520] }],
      },
      { id: "layer-2", name: "第 2 层" },
      {
        id: "layer-3",
        name: "第 3 层",
        strokes: [{ tool: "pen", color: "#22856d", width: 8, points: [365, 590, 540, 470, 705, 550, 830, 458] }],
      },
    ],
  },
  argTypes: { layers: { control: false } },
} satisfies Meta<typeof FdLayerView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Stack: Story = {
  name: "抽出图层再插回",
  play: async ({ canvas, userEvent }) => {
    const second = await canvas.findByRole("button", { name: "选择第 2 层" });
    await userEvent.click(second);
    await expect(second).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("button", { name: "多层", exact: true })).toHaveAttribute("aria-pressed", "true");
    await userEvent.dblClick(second);
    const backdrop = canvas.getByRole("button", { name: "返回多层视角" });
    const plane = canvas.getByRole("group", { name: "第 2 层画布" });
    await expect(backdrop).toBeVisible();
    await expect(canvas.getByRole("group", { name: "绘制工具" })).toBeVisible();
    await expect(canvas.queryByRole("group", { name: "第 1 层画布" })).not.toBeInTheDocument();
    await userEvent.click(plane);
    await expect(backdrop).toBeVisible();
    await userEvent.click(backdrop);
    await expect(second).toBeVisible();
    await expect(canvas.getByRole("group", { name: "图层管理" })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "选择第 3 层" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "俯瞰", exact: true }));
    for (const number of [1, 2, 3]) {
      await expect(canvas.getByRole("group", { name: `第 ${number} 层画布` })).toBeVisible();
    }
    await expect(canvas.queryByRole("group", { name: "绘制工具" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "多层", exact: true }));
    await expect(second).toHaveAttribute("aria-pressed", "true");
  },
};

export const Top: Story = {
  name: "俯瞰全部图层",
  args: { initialMode: "top" },
  play: async ({ canvas, userEvent }) => {
    const picker = await canvas.findByRole("combobox", { name: "当前图层" });
    await userEvent.selectOptions(picker, "layer-3");
    await expect(canvas.getByRole("group", { name: "第 1 层画布" })).toBeVisible();
    await userEvent.dblClick(canvas.getByRole("button", { name: "选择第 3 层" }));
    await expect(canvas.getByRole("group", { name: "绘制工具" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "返回俯瞰视角" }));
    await expect(canvas.getByRole("group", { name: "第 1 层画布" })).toBeVisible();
    await expect(canvas.getByRole("group", { name: "第 3 层画布" })).toBeVisible();
  },
};

export const Detail: Story = {
  name: "绘制单层",
  args: { initialMode: "detail" },
};

export const SingleLayer: Story = {
  name: "单层",
  args: { layers: [{ id: "layer-1", name: "第 1 层" }] },
};

export const Manage: Story = {
  name: "管理图层",
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "新增" }));
    const name = canvas.getByRole("textbox", { name: "图层名称" });
    await userEvent.clear(name);
    await userEvent.type(name, "草图{Enter}");
    const picker = canvas.getByRole("combobox", { name: "当前图层" });
    await expect(picker).toHaveDisplayValue("草图");
    await userEvent.click(canvas.getByRole("button", { name: "下移" }));
    await expect(canvas.getAllByRole("option")[1]).toHaveTextContent("草图");
    await userEvent.click(canvas.getByRole("button", { name: "删除", exact: true }));
    await userEvent.click(canvas.getByRole("button", { name: "取消" }));
    await expect(picker).toHaveDisplayValue("草图");
    await userEvent.click(canvas.getByRole("button", { name: "删除", exact: true }));
    await userEvent.click(canvas.getByRole("button", { name: "确认删除" }));
    await expect(canvas.queryByRole("option", { name: "草图" })).not.toBeInTheDocument();
  },
};

export const Tiles: Story = {
  name: "平铺全部图层",
  args: { initialMode: "tiles" },
  play: async ({ canvas, userEvent }) => {
    const tiles = await canvas.findByRole("button", { name: "平铺", exact: true });
    const second = canvas.getByRole("button", { name: "选择第 2 层" });
    await expect(tiles).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(second);
    await expect(tiles).toHaveAttribute("aria-pressed", "true");
    await userEvent.dblClick(second);
    await expect(canvas.getByRole("group", { name: "绘制工具" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "返回平铺视角" }));
    await expect(tiles).toHaveAttribute("aria-pressed", "true");
    await expect(second).toHaveAttribute("aria-pressed", "true");
  },
};
