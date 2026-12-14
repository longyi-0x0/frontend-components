import React, { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { renderPluginCatalog } from "../components/plugin-manager/catalog";

type Props = Parameters<typeof renderPluginCatalog>[1];

function PluginManager(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) renderPluginCatalog(ref.current, props);
  }, [props]);
  return <div ref={ref} style={{ width: "min(640px, 100%)" }} />;
}
const meta = {
  id: "plugin-catalog",
  title: "重型组件/交互面板/插件目录面板",
  component: PluginManager,
  args: {
    commit: "9f45d210cc478131c221",
    autoCheck: false,
    busy: false,
    statusLines: [],
    plugins: [
      { id: "ai-kit", name: "AI Kit", version: "1.0.0", installed: false },
      { id: "clew", name: "Clew", version: "0.1.0", installed: true },
      { id: "attachment-manager", name: "附件管理", mounted: true, installed: true },
    ],
    onAutoCheck: fn(),
    onCheck: fn(),
    onRefresh: fn(),
    onInstall: fn(),
  },
} satisfies Meta<typeof PluginManager>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Catalog: Story = {
  name: "安装和检查更新",
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("checkbox", { name: "自动检查更新" }));
    await expect(args.onAutoCheck).toHaveBeenCalledWith(true);
    await userEvent.click(canvas.getByRole("button", { name: "安装到当前仓库" }));
    await expect(args.onInstall).toHaveBeenCalledWith("ai-kit");
  },
};
export const Busy: Story = { name: "宿主处理中", args: { busy: true, statusLines: ["正在等待宿主处理请求。"] } };
export const Empty: Story = { name: "尚未收到目录", args: { commit: undefined, plugins: [] } };
