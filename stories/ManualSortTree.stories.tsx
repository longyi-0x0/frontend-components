import React, { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { mountManualSortTree } from "../components/manual-sort-tree/tree";

type Row = Parameters<ReturnType<typeof mountManualSortTree>["render"]>[0][number];

function ManualSortPreview({ empty, onMove }: {
  empty: boolean;
  onMove: (source: string, target: string, after: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const container = root.current;
    if (!container) return;
    let expanded = false;
    const notes = [
      { path: "课程/第一课.md", label: "第一课" },
      { path: "课程/第二课.md", label: "第二课" }
    ];
    const tree = mountManualSortTree(container, {
      renderIcon(element, icon) {
        element.textContent = { "folder-open": "▾", "folder": "▸", "file-text": "▤" }[icon];
      },
      onMove(source, target, after) {
        onMove(source, target, after);
        const sourceIndex = notes.findIndex(note => note.path === source);
        if (sourceIndex < 0 || !notes.some(note => note.path === target)) return;
        const [note] = notes.splice(sourceIndex, 1);
        notes.splice(notes.findIndex(item => item.path === target) + Number(after), 0, note);
        render();
      }
    });
    function render() {
      const rows: Row[] = [{
        path: "课程", parentPath: "/", label: "课程", depth: 0,
        expanded,
        activate: () => { expanded = !expanded; render(); }
      }];
      if (expanded) for (const note of notes) rows.push({
        ...note, parentPath: "课程", depth: 1, activate: () => {}
      });
      tree.render(empty ? [] : rows);
    }
    render();
    return () => container.replaceChildren();
  }, [empty, onMove]);
  return <div ref={root} />;
}

const meta = {
  id: "manual-sort-tree",
  title: "手动排序文件树/文件树",
  component: ManualSortPreview,
  args: { empty: false, onMove: fn() }
} satisfies Meta<typeof ManualSortPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Reorder: Story = {
  name: "拖动同级文件",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "课程" }));
    const source = canvas.getByRole("button", { name: "第二课" });
    const target = canvas.getByRole("button", { name: "第一课" });
    await expect(source).toHaveAttribute("draggable", "true");
    const transfer = new DataTransfer();
    const clientY = target.getBoundingClientRect().top + 1;
    source.dispatchEvent(new DragEvent("dragstart", { dataTransfer: transfer }));
    target.dispatchEvent(new DragEvent("dragover", { dataTransfer: transfer, clientY, cancelable: true }));
    await expect(target).toHaveClass("mst-before");
    target.dispatchEvent(new DragEvent("drop", { dataTransfer: transfer, clientY, cancelable: true }));
    await expect(args.onMove).toHaveBeenCalledWith("课程/第二课.md", "课程/第一课.md", false);
  }
};

export const Empty: Story = { name: "空笔记库", args: { empty: true } };
