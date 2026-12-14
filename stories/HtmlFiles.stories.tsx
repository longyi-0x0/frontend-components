import React, { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn } from "storybook/test";
import { mountCreateHtmlForm, mountHtmlSourceEditor } from "../components/html-files/html-files";

function HtmlFiles({ source, mode, onEdit, onCreate, onError }: {
  source: string;
  mode: "source" | "create";
  onEdit: (source: string) => void;
  onCreate: (name: string) => Promise<void>;
  onError: (error: unknown) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    root.replaceChildren();
    if (mode === "create") mountCreateHtmlForm(root, onCreate, onError);
    else mountHtmlSourceEditor(root, source, onEdit);
  }, [source, mode, onEdit, onCreate, onError]);
  return <div ref={ref} style={{ width: "min(620px, 100%)" }} />;
}

const meta = {
  id: "html-files",
  title: "重型组件/编辑器与表格/HTML 源码编辑器",
  component: HtmlFiles,
  args: {
    source: "<!doctype html>\r\n<h1>项目预览</h1>\r\n",
    mode: "source",
    onEdit: fn(),
    onCreate: fn(async () => {}),
    onError: fn(),
  },
} satisfies Meta<typeof HtmlFiles>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Editor: Story = {
  name: "编辑 HTML 源码",
  play: async ({ canvas, args }) => {
    const editor = canvas.getByRole("textbox", { name: "HTML 源码" });
    await fireEvent.input(editor, { target: { value: "<h1>标题</h1>\n<p>正文</p>" } });
    await expect(args.onEdit).toHaveBeenCalledWith("<h1>标题</h1>\r\n<p>正文</p>");
  },
};

export const Create: Story = {
  name: "新建 HTML 文件",
  args: { mode: "create" },
  play: async ({ canvas, userEvent, args }) => {
    const name = canvas.getByRole("textbox", { name: "文件名" });
    await userEvent.type(name, "示例.html");
    await userEvent.click(canvas.getByRole("button", { name: "创建" }));
    await expect(args.onCreate).toHaveBeenCalledWith("示例.html");
  },
};
