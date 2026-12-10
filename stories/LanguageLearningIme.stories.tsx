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

const question = {
  kind: "question", turn: 2, text: "学校", language: "ja", busy: false, feedback: "", canSkip: true,
  previous: [{ text: "山", language: "ja" }, { text: "川", language: "ja" }],
  upcoming: [{ text: "猫", language: "ja" }, { text: "図書館", language: "ja" }],
} as const;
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
  play: async ({ canvas, canvasElement, args }) => {
    const input = canvas.getByRole("textbox");
    const strip = canvasElement.querySelector(".language-learning-strip")!;
    await expect([...strip.children].map(slot => slot.textContent)).toEqual(["山", "川", "学校", "猫", "図書館"]);
    const stripBounds = strip.getBoundingClientRect();
    const currentBounds = strip.children[2].getBoundingClientRect();
    await expect(Math.abs(stripBounds.left + stripBounds.width / 2 - currentBounds.left - currentBounds.width / 2)).toBeLessThan(1);
    await fireEvent.compositionStart(input);
    await fireEvent.input(input, { target: { value: "学校" } });
    await fireEvent.keyDown(input, { key: " ", isComposing: true });
    await fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await fireEvent.compositionEnd(input);
    await fireEvent.keyDown(input, { key: " " });
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    await fireEvent.keyDown(input, { key: "Enter" });
    await expect(args.onSubmit).toHaveBeenNthCalledWith(2, "学校");
  },
};

export const Phrase: Story = {
  name: "短语中的空格",
  args: { state: { ...question, text: "New York", language: "en" } },
  play: async ({ canvas, args, userEvent }) => {
    const input = canvas.getByRole("textbox");
    await userEvent.type(input, "New York");
    await expect(input).toHaveValue("New York");
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await userEvent.keyboard(" ");
    await expect(args.onSubmit).toHaveBeenCalledWith("New York");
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
  name: "待练词完成",
  args: { state: { kind: "message", text: "待练词已全部完成。" } },
};
