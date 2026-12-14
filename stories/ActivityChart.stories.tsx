import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ActivityChart, type ActivityChartProps } from "../components/activity-timeline/chart";

const HOUR = 3_600_000;
const DAY = HOUR * 24;
const start = Date.UTC(2026, 0, 12);
const categories = [
  { id: "工作", label: "工作", color: "#486cf0" },
  { id: "学习", label: "学习", color: "#8d56cd" },
  { id: "暂停收集", label: "暂停收集", color: "#8492a4", paused: true },
];

function InteractiveChart(props: ActivityChartProps) {
  const [selected, onSelect] = useState(props.selected);
  return <ActivityChart {...props} selected={selected} onSelect={onSelect} />;
}

const meta = {
  id: "activity-timeline-activity-chart",
  title: "重型组件/图表/活动用时图表",
  component: ActivityChart,
  render: args => <InteractiveChart {...args} />,
  args: { categories, selected: null },
} satisfies Meta<typeof ActivityChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Hourly: Story = {
  args: {
    hourly: true,
    periods: Array.from({ length: 24 }, (_, hour) => ({
      start: start + hour * HOUR,
      label: `${String(hour).padStart(2, "0")}:00`,
      axisLabel: hour % 6 === 0 ? String(hour).padStart(2, "0") : undefined,
      durations: new Map(hour >= 9 && hour < 16
        ? [["工作", HOUR / 2], [hour === 12 ? "暂停收集" : "学习", HOUR / 4]]
        : []),
    })),
  },
};

export const Daily: Story = {
  args: {
    periods: Array.from({ length: 7 }, (_, day) => ({
      start: start + day * DAY,
      label: `2026-01-${day + 12}`,
      axisLabel: `1/${day + 12}`,
      durations: new Map(day < 5 ? [["工作", (day + 1) * HOUR], ["学习", 2 * HOUR], ["暂停收集", HOUR]] : []),
    })),
  },
};
