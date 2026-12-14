import React, { useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { OutlineNavigator } from "../index";
import type { OutlineItem, OutlineNavigatorProps } from "../index";

const items: OutlineItem[] = [
  { id: "overview", title: "概览", summary: "这份指南介绍如何为项目建立可检索、可维护的文档目录。" },
  { id: "structure", title: "目录结构", summary: "将入门、参考和维护资料放入独立目录。在根目录提供统一的索引。" },
  { id: "headings", title: "标题与锚点", summary: "用简短标题概括章节主题，保留稳定的锚点，方便从其他页面链接到章节。" },
  { id: "examples", title: "示例与截图", summary: "把可复现的操作示例放在说明附近。截图应展示操作后的结果，并替换会过期的个人信息和样例数据。" },
  { id: "accessibility", title: "无障碍", summary: "为图片提供替代文本，检查键盘操作和颜色对比度。" },
  { id: "review", title: "审阅流程", summary: "提交前核对步骤、链接和示例。让熟悉该功能的成员按说明完成一次操作。" },
  { id: "publish", title: "发布检查", summary: "确认页面已更新、目录可用，并检查旧链接能否打开对应的章节。" },
  { id: "maintenance", title: "维护记录", summary: "记录影响使用方式的变更，定期清理过时的说明和已失效的链接。" }
];

function Example(args: OutlineNavigatorProps) {
  const pane = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string>();
  const onRight = args.side === "right";

  return (
    <div style={{
      "--text-normal": "#ededed",
      "--text-muted": "#aaa",
      "--background-secondary": "#252525",
      "--background-modifier-border": "#353535",
      "--outline-preview-max-width": "min(368px, calc(100vw - 114px))",
      display: "grid",
      gridTemplateColumns: onRight ? "minmax(0, 1fr) 60px" : "60px minmax(0, 1fr)",
      alignItems: "center",
      gap: 24,
      minBlockSize: 320,
      maxInlineSize: 640,
      padding: "12px 20px",
      borderRadius: 12,
      background: "#151515",
      color: "#ededed",
      fontFamily: "Inter, system-ui, sans-serif"
    } as CSSProperties}>
      <div style={{ gridColumn: onRight ? 2 : 1, gridRow: 1 }}>
        <OutlineNavigator
          {...args}
          currentId={selectedId ?? args.currentId}
          onSelect={id => {
            const index = args.items.findIndex(item => item.id === id);
            const section = pane.current?.children.item(index);
            if (section instanceof HTMLElement) pane.current?.scrollTo({ top: section.offsetTop });
            setSelectedId(id);
            args.onSelect(id);
          }}
        />
      </div>
      <div ref={pane} style={{
        gridColumn: onRight ? 1 : 2,
        gridRow: 1,
        position: "relative",
        blockSize: 192,
        overflow: "auto"
      }}>
        {args.items.map(item => (
          <section key={item.id} style={{ minBlockSize: "100%", paddingInlineEnd: 16 }}>
            <h3>{item.title}</h3>
            <p style={{ color: "#aaa", lineHeight: 1.6 }}>{item.summary}</p>
          </section>
        ))}
      </div>
    </div>
  );
}

const meta = {
  id: "outline-navigator",
  title: "基础组件/导航/大纲导航",
  component: OutlineNavigator,
  args: {
    items,
    visibleIds: [],
    side: "left",
    onSelect: () => {}
  },
  argTypes: {
    side: { control: "inline-radio", options: ["left", "right"] },
    currentId: { control: "select", options: items.map(item => item.id) },
    visibleIds: { control: "check", options: items.map(item => item.id) }
  },
  render: args => <Example {...args} />
} satisfies Meta<typeof OutlineNavigator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Left: Story = { name: "左侧大纲" };
export const Right: Story = { name: "右侧大纲", args: { side: "right" } };
