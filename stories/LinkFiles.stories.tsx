import React, { useLayoutEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { appendLinkList, decorateLinkGroup, mountLinkEditor, removeLinkGroup } from "../components/link-files/links";

const links = [
  { title: "课程提纲", url: "https://example.org/outline" },
  { title: "练习参考", url: "https://example.org/practice" },
];

type Scenario = "create" | "edit" | "conflict" | "list" | "tree";

function LinkFilesPreview({ scenario }: { scenario: Scenario }) {
  const mount = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = mount.current;
    if (!root) return;
    const document = root.ownerDocument;
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    const open = (url: string) => { status.textContent = "已打开 " + url; };
    if (scenario === "list") appendLinkList(root, links, open);
    else if (scenario === "tree") {
      const group = document.createElement("button");
      group.textContent = "课程资料.link";
      root.append(group);
      const decorate = (expanded: boolean) => decorateLinkGroup(group, links, expanded, open, icon => {
        icon.textContent = expanded ? "▾" : "▸";
        icon.style.display = "inline-block";
        icon.style.marginInlineEnd = "0.25em";
      });
      let expanded = false;
      let decoration = decorate(expanded);
      group.onclick = () => {
        removeLinkGroup(group, decoration);
        expanded = !expanded;
        decoration = decorate(expanded);
      };
    } else {
      mountLinkEditor(root, {
        fileName: scenario === "create" ? undefined : "课程资料.link",
        links: scenario === "create" ? [{}] : links,
        onSave: async draft => {
          if (scenario === "conflict") throw new Error("文件已变更，请重新打开编辑器");
          status.textContent = `已保存 ${draft.name || "课程资料.link"}（${draft.links.length} 个链接）`;
        },
        onError: error => { status.textContent = `未保存：${error instanceof Error ? error.message : String(error)}`; },
      });
    }
    root.append(status);
    return () => root.replaceChildren();
  }, [scenario]);
  return <div ref={mount} style={{ width: "min(36rem, 100%)" }} />;
}

const meta = {
  id: "link-files",
  title: "重型组件/编辑器与表格/链接列表与编辑器",
  component: LinkFilesPreview,
  args: { scenario: "create" },
} satisfies Meta<typeof LinkFilesPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Create: Story = {
  name: "新建链接文件",
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole("textbox", { name: "文件名" }), "阅读清单");
    await userEvent.type(canvas.getByRole("textbox", { name: "网址" }), "https://example.org/reading");
    await userEvent.click(canvas.getByRole("button", { name: "添加链接" }));
    await expect(canvas.getAllByRole("textbox", { name: "网址" })).toHaveLength(2);
    await userEvent.click(canvas.getAllByRole("button", { name: "移除" })[1]);
    await userEvent.click(canvas.getByRole("button", { name: "保存" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("已保存 阅读清单（1 个链接）");
  },
};

export const Edit: Story = { name: "编辑已有链接", args: { scenario: "edit" } };

export const Conflict: Story = {
  name: "文件修改冲突",
  args: { scenario: "conflict" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "保存" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("文件已变更，请重新打开编辑器");
    await expect(canvas.getByRole("button", { name: "保存" })).toBeEnabled();
  },
};

export const List: Story = { name: "查看链接列表", args: { scenario: "list" } };

export const Tree: Story = {
  name: "在文件树中展开",
  args: { scenario: "tree" },
  play: async ({ canvas, userEvent }) => {
    const group = canvas.getByRole("button", { name: "课程资料.link" });
    await expect(group).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(group);
    await expect(group).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(canvas.getByRole("link", { name: "课程提纲" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("已打开 https://example.org/outline");
  },
};
