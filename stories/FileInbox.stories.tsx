import React, { useEffect, useRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Download, Inbox, Upload } from "lucide-react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { mountFileInbox } from "../components/file-inbox/panel";
import type { InboxFile, InboxTransfer } from "../components/file-inbox/panel";

const icons = { inbox: Inbox, download: Download, upload: Upload };
const uploadedAt = Date.UTC(2026, 11, 15, 12, 0);
const samples: InboxFile[] = [
  { id: "receipt", name: "报销凭证.pdf", size: 1_200_000, device: "Mac", uploadedAt },
  { id: "photo", name: "白板草图.png", size: 3_800_000, device: "iPhone", uploadedAt: uploadedAt - 600_000 },
  { id: "zip", name: "字体素材.zip", size: 16_500_000, device: "Mac", uploadedAt: uploadedAt - 86_400_000 }
];

function Preview({ width, canDrop, files, transfers, onFiles }: {
  width: number;
  canDrop: boolean;
  files: InboxFile[];
  transfers: InboxTransfer[];
  onFiles: (files: File[], skippedFolders: boolean) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const panel = mountFileInbox(host.current, {
      canDrop,
      renderIcon(element, id) {
        const Icon = icons[id];
        element.innerHTML = renderToStaticMarkup(<Icon aria-hidden="true" />);
      },
      onFiles,
      downloadUrl: file => `#${file.id}`
    });
    panel.setConnection("online");
    panel.setFiles(files);
    panel.setTransfers(transfers);
    return panel.destroy;
  }, [canDrop, files, transfers, onFiles]);
  return <div ref={host} style={{ maxWidth: width, height: 570 }} />;
}

const meta = {
  id: "file-inbox",
  title: "重型组件/交互面板/文件收发面板",
  component: Preview,
  args: { width: 852, canDrop: true, files: samples, transfers: [], onFiles: fn() }
} satisfies Meta<typeof Preview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  name: "桌面浏览和整页拖入",
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("button", { name: "上传" })).toBeVisible();
    const list = canvas.getByRole("list");
    const transfer = new DataTransfer();
    const file = new File(["example"], "demo.txt");
    transfer.items.add(file);
    list.dispatchEvent(new DragEvent("dragenter", { dataTransfer: transfer, bubbles: true, cancelable: true }));
    await expect(canvas.getByText("松开以上传文件")).toBeVisible();
    const event = new DragEvent("drop", { dataTransfer: transfer, bubbles: true, cancelable: true });
    list.dispatchEvent(event);
    await expect(event.defaultPrevented).toBe(true);
    await expect(args.onFiles).toHaveBeenCalledWith([file], false);
    await expect(canvas.getByText("松开以上传文件")).not.toBeVisible();
  }
};
export const Phone: Story = { name: "手机浏览", args: { width: 328, canDrop: false } };
export const Empty: Story = { name: "空列表", args: { files: [] } };
export const Uploading: Story = {
  name: "上传中与失败重试",
  args: { transfers: [
    { name: "会议录音.m4a", percent: 68, retry: fn() },
    { name: "资料.zip", percent: 13, error: "网络中断，上传失败", retry: fn() }
  ] }
};
