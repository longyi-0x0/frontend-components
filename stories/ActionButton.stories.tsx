import React, { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ActionButton } from "../index";

function ClickCounter(props: React.ComponentProps<typeof ActionButton>) {
  const [count, setCount] = useState(0);
  return (
    <>
      <ActionButton {...props} onClick={() => setCount(count + 1)} />
      <p role="status">已点击 {count} 次</p>
    </>
  );
}

const meta = {
  id: "action-button",
  title: "基础组件/操作按钮",
  component: ActionButton,
  args: { label: "保存更改", variant: "primary", size: "md", loading: false, disabled: false },
  argTypes: {
    variant: { control: "select", options: ["primary", "secondary", "ghost"] },
    size: { control: "select", options: ["sm", "md", "lg"] }
  },
  render: args => <ClickCounter {...args} />
} satisfies Meta<typeof ActionButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: "默认" };
export const Loading: Story = { name: "加载中", args: { loading: true, label: "正在保存" } };
