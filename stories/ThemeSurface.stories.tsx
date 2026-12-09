import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ThemeSurface } from "../index";

const meta = {
  id: "theme-tokens",
  title: "设计系统/主题令牌",
  component: ThemeSurface,
  args: { accent: "iris", radius: 12 },
  render: args => (
    <ThemeSurface {...args}>
      <section style={{ padding: 24 }}><h2>主题配色</h2><p>组件沿用同一组颜色和圆角变量。</p></section>
    </ThemeSurface>
  )
} satisfies Meta<typeof ThemeSurface>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: "默认" };
export const Pine: Story = { name: "苔绿", args: { accent: "pine" } };
