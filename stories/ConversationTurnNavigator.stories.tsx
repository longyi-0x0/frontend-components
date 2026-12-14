import React, { useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ConversationTurnNavigator } from "../index";
import type { ConversationTurn, ConversationTurnNavigatorProps } from "../index";

const items: ConversationTurn[] = [
  { id: "outline", title: "先确定发布面板要展示什么", summary: "顶部显示版本与发布状态，下方展示构建耗时、待审核记录和发布操作。" },
  { id: "metrics", title: "这几个指标应该排在一起吗？", summary: "把彼此需要横向比较的指标放在同一排，并用标题交代各自的统计口径。" },
  { id: "trend", title: "加一张能查到异常构建的趋势图", summary: "用最近十次构建耗时呈现波动，标出失败构建，并保留对应的日志入口。" },
  { id: "layout", title: "用完整的发布面板示例", summary: "同一张画布上包含标题、版本信息、审核徽标、指标卡、趋势图和操作栏。每个区域保留自己的边界与布局。" },
  { id: "details", title: "指标卡展开后显示哪些细节？", summary: "展开后显示构建序号、运行时间和执行环境，方便和趋势图中的记录对照。" },
  { id: "layers", title: "按实际叠放顺序组织面板", summary: "发布面板为底层。标题、指标卡和趋势图按各自的位置摆放，选择菜单浮在当前卡片上方。" },
  { id: "verify", title: "再核对一下窄窗口布局", summary: "窗口变窄后让指标卡换行，先保留版本和发布状态，再显示趋势图与审核信息。" },
  { id: "handoff", title: "保存这个发布面板", summary: "保留当前布局与示例数据，之后可以继续调整每个区域的样式和交互。" }
];

function Example(args: ConversationTurnNavigatorProps) {
  const pane = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState<string>();

  return (
    <div style={{
      "--text-normal": "#ededed",
      "--text-muted": "#aaa",
      "--background-secondary": "#252525",
      "--background-modifier-border": "#353535",
      "--turn-preview-max-width": "min(368px, calc(100vw - 114px))",
      display: "grid",
      gridTemplateColumns: "60px minmax(0, 1fr)",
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
      <ConversationTurnNavigator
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
      <div ref={pane} style={{ position: "relative", blockSize: 192, overflow: "auto" }}>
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
  id: "conversation-turn-navigator",
  title: "基础组件/对话轮次导航",
  component: ConversationTurnNavigator,
  args: {
    items,
    visibleIds: ["verify", "handoff"],
    onSelect: () => {}
  },
  argTypes: {
    currentId: { control: "select", options: items.map(item => item.id) },
    visibleIds: { control: "check", options: items.map(item => item.id) }
  },
  render: args => <Example {...args} />
} satisfies Meta<typeof ConversationTurnNavigator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: "悬停预览与点击定位" };
