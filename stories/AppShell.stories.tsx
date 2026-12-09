import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { AppShell } from "../index";

const meta = {
  id: "app-shell",
  title: "布局/应用框架",
  component: AppShell,
  args: {
    title: "项目工作区",
    links: [{ label: "概览", href: "#overview" }, { label: "项目", href: "#projects" }],
    defaultOpen: true,
    sidebarWidth: 184
  },
  render: args => (
    <AppShell {...args}>
      <section id="overview"><h2>团队概览</h2></section>
      <section id="projects"><h2>项目</h2><p>设计、开发与发布</p></section>
    </AppShell>
  )
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: "默认" };
export const Collapsed: Story = { name: "折叠侧栏", args: { defaultOpen: false } };
