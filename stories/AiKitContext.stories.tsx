import React, { useLayoutEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent, within } from "storybook/test";
import { mountContextEditor } from "../components/ai-kit/chat";
import "../components/ai-kit/chat.css";

function ContextEditor({ persistent, onSave }: { persistent: boolean; onSave: ReturnType<typeof fn> }) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    mountContextEditor(element, {}, {
      persistent,
      defaults: persistent ? {} : { instructions: "用中文简洁答复。" },
      tools: ["read_current_file"],
      model: "示例模型",
      onSave,
    });
    return () => element.replaceChildren();
  }, [persistent, onSave]);
  return <div ref={host} style={{ width: "min(100%, 330px)", padding: 16, display: "grid", gap: 8 }} />;
}

const meta = { id: "ai-kit-context", title: "基础组件/对话上下文编辑表单", component: ContextEditor, args: { persistent: false, onSave: fn() } } satisfies Meta<typeof ContextEditor>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Turn: Story = {
  name: "窄栏中添加本轮资料",
  async play({ canvasElement, args }) {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "添加资料" }));
    await userEvent.type(canvas.getByLabelText("名称"), "选区");
    await userEvent.type(canvas.getByLabelText("正文"), "访谈摘要");
    await userEvent.click(canvas.getByText("发送内容预览"));
    await expect(canvas.getByText("选区 · 仅本轮使用")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "保存" }));
    await expect(args.onSave).toHaveBeenCalledWith({
      instructions: "", data: [{ label: "选区", text: "访谈摘要", retention: "temporary" }],
    });
  },
};

export const Session: Story = { name: "持续使用的会话资料", args: { persistent: true } };
