import React, { type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { ClewTopicDetails, ClewTopicPractice } from "../components/clew/graph";

type PracticeProps = ComponentProps<typeof ClewTopicPractice>;
type PreviewProps = Omit<ComponentProps<typeof ClewTopicDetails>, "practice"> & { practice: PracticeProps };

function TopicDetailsPreview({ practice, ...details }: PreviewProps) {
  return <ClewTopicDetails {...details} practice={<ClewTopicPractice {...practice} />} />;
}

const practice: PracticeProps = {
  loading: false,
  opening: false,
  pending: false,
  progress: "",
  error: "",
  onStart: fn(),
  onReplace: fn()
};

const topic = {
  title: "响应式布局",
  state: "not_started",
  description: "用网格和媒体查询让同一页面适应手机、平板与桌面。",
  estimated_minutes: 25,
  level: 2,
  resources: [{ id: "mdn-responsive", label: "MDN 响应式设计", url: "https://developer.mozilla.org/zh-CN/docs/Learn_web_development/Core/CSS_layout/Responsive_Design" }]
};

const meta = {
  id: "clew-topic-details",
  title: "重型组件/交互面板/主题详情与练习面板",
  component: TopicDetailsPreview,
  parameters: { layout: "centered" },
  decorators: [Story => (
    <aside aria-label="主题详情" style={{ display: "flex", flexDirection: "column", width: "min(390px, calc(100vw - 64px))",
      minHeight: 280, boxSizing: "border-box", padding: 16, border: "1px solid #d4d2da", borderRadius: 12 }}>
      <Story />
    </aside>
  )],
  args: {
    topic,
    state: "ready",
    label: "可以开始",
    prerequisites: [{ id: "styles", title: "CSS 样式", label: "已完成" }],
    starting: false,
    startError: "",
    practice,
    onStartLearning: fn(),
    onStudyTopic: fn(),
    onFocusTopic: fn<(id: string) => void>(),
    onClose: fn()
  }
} satisfies Meta<typeof TopicDetailsPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ready: Story = {
  name: "可开始学习",
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "CSS 样式" }));
    await expect(args.onFocusTopic).toHaveBeenCalledWith("styles");
  }
};

export const Empty: Story = {
  name: "缺少介绍、先修与资源",
  args: { topic: { ...topic, description: "", resources: [] }, prerequisites: [] }
};

export const Generating: Story = {
  name: "正在生成练习",
  args: { practice: { ...practice, pending: true, progress: "已生成 2/6 道题" } }
};

export const PreviousScore: Story = {
  name: "已有成绩与重新生成确认",
  args: { practice: { ...practice, quiz: { questionCount: 6, lastScore: 4 } } },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /^重新生成$/ }));
    await expect(canvas.getByRole("button", { name: "确认重新生成" })).toBeVisible();
  }
};

export const PracticeError: Story = {
  name: "练习生成失败",
  args: { practice: { ...practice, error: "无法生成测试，请重试" } }
};
