import React, { useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CommentCursor } from "../index";
import type { CommentComposerProps, CommentCursorProps } from "../index";

const surfaceStyle: CSSProperties = {
  position: "relative",
  minHeight: 180,
  overflow: "hidden",
  borderRadius: 12,
  padding: 16,
  background: "#15171c",
  color: "#f4f4f5",
  font: "14px system-ui, sans-serif"
};

function TrackingExample(args: CommentCursorProps) {
  const [point, setPoint] = useState<{ x: number; y: number }>();

  function move(event: PointerEvent<HTMLDivElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    setPoint({ x: event.clientX - rect.left, y: event.clientY - rect.top });
  }

  return (
    <div
      style={{ ...surfaceStyle, cursor: "none" }}
      onPointerMove={move}
      onPointerLeave={() => setPoint(undefined)}
    >
      <span>在这里移动鼠标</span>
      <CommentCursor {...args} {...point} />
    </div>
  );
}

function ComposerExample({ composer, ...args }: CommentCursorProps & { composer: CommentComposerProps }) {
  const [value, setValue] = useState(composer.value);
  const [dictating, setDictating] = useState(false);

  return (
    <div style={surfaceStyle}>
      <CommentCursor {...args} composer={{
        ...composer,
        value,
        onValueChange: setValue,
        onSubmit: text => {
          composer.onSubmit(text);
          setValue("");
        },
        onMicrophone: () => setDictating(true),
        dictation: dictating ? {
          onCancel: () => setDictating(false),
          onStop: () => setDictating(false),
          onConfirm: () => setDictating(false)
        } : undefined
      }} />
    </div>
  );
}

const meta = {
  id: "comment-cursor",
  title: "基础组件/评论鼠标",
  component: CommentCursor,
  args: { x: 80, y: 92 },
  argTypes: {
    x: { control: { type: "number", min: 0 } },
    y: { control: { type: "number", min: 28 } },
    number: { control: { type: "number", min: 1, step: 1 } },
    onActivate: { control: false },
    composer: { control: false }
  },
  render: args => <div style={surfaceStyle}><CommentCursor {...args} /></div>
} satisfies Meta<typeof CommentCursor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Tracking: Story = {
  name: "跟随鼠标",
  render: args => <TrackingExample {...args} />
};

export const Numbered: Story = {
  name: "编号标记",
  args: { number: 1, onActivate: fn() }
};

const composer: CommentComposerProps = {
  value: "",
  onValueChange: fn(),
  onSubmit: fn(),
  onSettings: fn()
};

export const Composing: Story = {
  name: "输入评论",
  args: { x: 24, number: 3, composer },
  render: args => <ComposerExample {...args} composer={args.composer ?? composer} />
};
