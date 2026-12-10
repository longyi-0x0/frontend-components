import React, { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn } from "storybook/test";
import { mountImePractice, type ImePracticeState } from "../components/language-learning/ime-practice";

type Props = { state: ImePracticeState; onSubmit: (value: string) => void; onHint: () => void; onSkip: () => void };

function ImePractice(props: Props) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    const panel = mountImePractice(root.current, props);
    panel.render(props.state);
    return () => panel.destroy();
  }, [props]);
  return <div ref={root} />;
}

const question = { kind: "question", turn: 1, text: "学校", language: "ja", busy: false, feedback: "" } as const;
const meta = {
  id: "language-learning-ime-practice",
  title: "语言学习/看词打读音",
  component: ImePractice,
  args: { state: question, onSubmit: fn(), onHint: fn(), onSkip: fn() },
} satisfies Meta<typeof ImePractice>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Practice: Story = {
  name: "输入法提交",
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole("textbox");
    await fireEvent.compositionStart(input);
    await fireEvent.input(input, { target: { value: "学校" } });
    await fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await fireEvent.compositionEnd(input);
    await fireEvent.keyDown(input, { key: "Enter" });
    await expect(args.onSubmit).toHaveBeenCalledWith("学校");
  },
};

export const Hint: Story = {
  name: "第三次答错后的提示",
  args: { state: { ...question, feedback: "再试一次（答错 3 次）。", hint: { text: "输入 gakkou，转换后选择「学校」。" } } },
};

export const HintLoading: Story = {
  name: "正在获取提示",
  args: { state: { ...question, hint: { text: "正在获取输入提示…", loading: true } } },
};

export const HintUnavailable: Story = {
  name: "AI 不可用",
  args: { state: { ...question, hint: { text: "题库读音：がっこう（gakkou）。AI 提示暂不可用。" } } },
};

export const Done: Story = {
  name: "本轮完成",
  args: { state: { kind: "message", text: "本轮完成。" } },
};
