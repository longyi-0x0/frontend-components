import React, { useLayoutEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { appendClewCourse, appendClewOutlineMessage, appendClewSection, appendClewTopic, createClewOutline,
  type ClewOutlineAppearance } from "../components/clew/outline/outline";

const glyphs: Record<string, string> = {
  "chevron-right": "›", "chevron-down": "⌄", "plus": "+", "check": "✓", "circle-dot": "◉",
  "circle": "○", "circle-dashed": "◌", "rotate-ccw": "↶"
};
const appearance: ClewOutlineAppearance = {
  setIcon(element, name) { element.textContent = glyphs[name]; },
  setTooltip(element, text) { element.title = text; }
};

type PreviewProps = {
  status: "ready" | "empty" | "loading" | "error";
  onCreate: () => void;
  onOpenTopic: (id: string) => void;
};

function ClewOutlinePreview({ status, onCreate, onOpenTopic }: PreviewProps) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const { list, setEmpty } = createClewOutline(element, { onCreate, appearance });
    setEmpty(status === "empty");
    if (status !== "empty") {
      const course = appendClewCourse(list, { title: "网页开发入门", onOpen() {}, onExpand() {}, appearance });
      course.setExpanded(true);
      course.setActive(true);
      if (status === "loading") appendClewOutlineMessage(course.children, "正在读取课程…");
      else if (status === "error") appendClewOutlineMessage(course.children, "无法读取课程图谱", true);
      else {
        const section = appendClewSection(course.children, {
          title: "结构与样式", complete: 1, total: 3, expanded: true, appearance, onExpand() {}
        });
        const progress = [
          { id: "markup", title: "HTML 文档", state: "complete", label: "已完成", icon: "check", estimatedMinutes: 15 },
          { id: "styles", title: "CSS 样式", state: "learning", label: "学习中", icon: "circle-dot", estimatedMinutes: 20 },
          { id: "layout", title: "响应式布局", state: "blocked", label: "先修未完成", icon: "circle", estimatedMinutes: 25 }
        ];
        const rows = progress.map(topic => appendClewTopic(section.children, {
          title: topic.title,
          status: topic,
          estimatedMinutes: topic.estimatedMinutes,
          appearance,
          onOpen() {
            for (const row of rows) row.setSelected(row === rows[progress.indexOf(topic)]);
            onOpenTopic(topic.id);
          }
        }));
        rows[1].setSelected(true);
        appendClewCourse(list, { title: "交互设计基础", onOpen() {}, onExpand() {}, appearance });
      }
    }
    return () => element.replaceChildren();
  }, [status, onCreate, onOpenTopic]);
  return <div ref={host} style={{ width: "min(320px, calc(100vw - 64px))", height: 300,
    border: "1px solid #d4d2da", borderRadius: 8 }} />;
}

const meta = {
  id: "clew-course-outline",
  title: "Clew/课程侧栏",
  component: ClewOutlinePreview,
  parameters: { layout: "centered" },
  args: { status: "ready", onCreate: fn(), onOpenTopic: fn<(id: string) => void>() }
} satisfies Meta<typeof ClewOutlinePreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ready: Story = {
  name: "选中主题与课程分组",
  play: async ({ args, canvas, userEvent }) => {
    const course = canvas.getByRole("button", { name: "折叠 网页开发入门" });
    await userEvent.click(course);
    await expect(canvas.getByRole("button", { name: "展开 网页开发入门" })).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(canvas.getByRole("button", { name: "展开 网页开发入门" }));
    await userEvent.click(canvas.getByRole("button", { name: /HTML 文档/ }));
    await expect(args.onOpenTopic).toHaveBeenCalledWith("markup");
    await expect(canvas.getByRole("button", { name: /HTML 文档/ })).toHaveAttribute("aria-current", "true");
  }
};
export const Empty: Story = { name: "没有课程", args: { status: "empty" } };
export const Loading: Story = { name: "正在读取课程", args: { status: "loading" } };
export const LoadError: Story = { name: "课程读取失败", args: { status: "error" } };
