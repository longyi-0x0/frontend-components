import React, { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { mountModoraTestPanel } from "../components/modora-test/panel";

function sampleImage(document: Document) {
  const canvas = document.createElement("canvas");
  canvas.width = 420;
  canvas.height = 180;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#dcebe7";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#31746a";
  context.beginPath();
  context.arc(210, 90, 45, 0, Math.PI * 2);
  context.fill();
  return canvas.toDataURL();
}

function ModoraTestPreview({ mode }: { mode: "ready" | "streaming" | "image" | "error" }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    const models = [
      { label: "默认对话模型", chat: true, stream: true, image: false },
      { label: "示例供应商 / 生图模型", chat: false, stream: false, image: true }
    ];
    const image = sampleImage(root.current.ownerDocument);
    let busy = mode === "streaming";
    const updateControls = () => panel.updateControls({
      ...models[panel.modelIndex],
      ready: true,
      busy,
      canStop: busy
    });
    const panel = mountModoraTestPanel(root.current, {
      onModelChange: updateControls,
      onRefresh: () => panel.setStatus("已加载 2 个模型。"),
      onSend: operation => {
        if (!panel.prompt.trim()) {
          panel.setStatus(operation === "image" ? "请输入生图提示词。" : "请输入测试消息。");
          return;
        }
        panel.resetOutput(operation === "image");
        if (operation === "image") {
          panel.setImages([image]);
          panel.setStatus("已生成 1 张图片。");
        } else if (operation === "stream") {
          busy = true;
          panel.appendText("这是示例回复的第一段。");
          panel.setStatus("正在接收流式回复…");
        } else {
          panel.completeText("这是测试消息的一条完整回复。");
          panel.setStatus("完成。");
        }
        updateControls();
      },
      onStop: () => {
        busy = false;
        panel.setStatus("已停止。");
        updateControls();
      }
    });
    panel.setModels(models, mode === "image" ? 1 : 0);
    updateControls();
    if (mode === "streaming") {
      panel.appendText("这是示例回复的第一段。");
      panel.setStatus("正在接收流式回复…");
    } else if (mode === "image") {
      panel.resetOutput(true);
      panel.setImages([image]);
      panel.setStatus("已生成 1 张图片。");
    } else if (mode === "error") {
      panel.setStatus("请求失败：REQUEST_TIMEOUT");
    } else {
      panel.setStatus("已加载 2 个模型。");
    }
    return () => panel.element.remove();
  }, [mode]);
  return <div ref={root} />;
}

const meta = {
  id: "modora-test-panel",
  title: "重型组件/交互面板/模型请求调试面板",
  component: ModoraTestPreview,
  args: { mode: "ready" }
} satisfies Meta<typeof ModoraTestPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Chat: Story = {
  name: "发送测试消息",
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(await canvas.findByRole("textbox", { name: "测试消息" }), "你好");
    await userEvent.click(canvas.getByRole("button", { name: "普通回复" }));
    await expect(await canvas.findByText("这是测试消息的一条完整回复。")).toBeVisible();
  }
};

export const Streaming: Story = {
  name: "流式回复",
  args: { mode: "streaming" },
  play: async ({ canvas, userEvent }) => {
    const stop = await canvas.findByRole("button", { name: "停止" });
    await expect(canvas.getByRole("button", { name: "流式回复" })).toBeDisabled();
    await userEvent.click(stop);
    await expect(canvas.getByRole("status")).toHaveTextContent("已停止。");
  }
};

export const Image: Story = {
  name: "生成图片",
  args: { mode: "image" }
};

export const Error: Story = {
  name: "请求失败",
  args: { mode: "error" }
};
