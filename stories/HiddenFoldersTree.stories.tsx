import React, { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { renderHiddenFolders } from "../components/hidden-folders/tree";

type Entry = Parameters<typeof renderHiddenFolders>[1][number];

function HiddenFoldersPreview({
  empty,
  onOpen,
  onRestore
}: {
  empty: boolean;
  onOpen: (path: string) => void;
  onRestore: (path: string) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = root.current;
    if (!container) return;
    const path = "示例/已归档";
    const note = `${path}/课程笔记.md`;
    const expanded = new Set<string>();
    let roots: Entry[] = empty ? [] : [{
      kind: "folder",
      path,
      label: path,
      restore: () => {
        onRestore(path);
        roots = [];
        render();
      },
      children: () => [{ kind: "file", path: note, label: "课程笔记", open: () => onOpen(note) }]
    }];
    function render() {
      if (!container) return;
      renderHiddenFolders(container, roots, {
        isExpanded: path => expanded.has(path),
        toggle: path => { if (!expanded.delete(path)) expanded.add(path); },
        renderIcon(element, icon) {
          element.textContent = { "file": "▤", "chevron-down": "▾", "chevron-right": "▸", "eye": "◉" }[icon];
        }
      });
    }
    render();
    return () => container.replaceChildren();
  }, [empty, onOpen, onRestore]);
  return <div ref={root} />;
}

const meta = {
  id: "hidden-folders-tree",
  title: "隐藏文件夹/文件夹列表",
  component: HiddenFoldersPreview,
  args: { empty: false, onOpen: fn(), onRestore: fn() }
} satisfies Meta<typeof HiddenFoldersPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Browse: Story = {
  name: "展开与打开文件",
  play: async ({ args, canvas, userEvent }) => {
    const folder = await canvas.findByRole("button", { name: /^示例\/已归档$/ });
    await userEvent.click(folder);
    await expect(folder).toHaveAttribute("aria-expanded", "true");
    await userEvent.click(canvas.getByRole("button", { name: "课程笔记" }));
    await expect(args.onOpen).toHaveBeenCalledWith("示例/已归档/课程笔记.md");
  }
};

export const Restore: Story = {
  name: "恢复文件夹",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "在文件列表中显示「示例/已归档」" }));
    await expect(args.onRestore).toHaveBeenCalledWith("示例/已归档");
    await expect(await canvas.findByText(/在文件列表中右键点击文件夹/)).toBeVisible();
  }
};

export const Empty: Story = { name: "没有隐藏文件夹", args: { empty: true } };
