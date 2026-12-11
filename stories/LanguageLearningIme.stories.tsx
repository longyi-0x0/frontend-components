import React, { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn } from "storybook/test";
import { mountImePractice, type ImePracticeState, type TypingSpeedState } from "../components/language-learning/ime-practice";

type Props = {
  state: ImePracticeState;
  speed?: TypingSpeedState;
  onSubmit: (value: string, correctedBeforeSubmit: boolean) => void;
  onHint: () => void;
  onSkip: () => void;
  onDeleteWord: () => void;
  onSpeak: () => void;
  onToggleAutoSpeak: () => void;
};

function ImePractice(props: Props) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    const panel = mountImePractice(root.current, props);
    panel.render(props.state);
    panel.renderSpeed(props.speed);
    return () => panel.destroy();
  }, [props]);
  return <div ref={root} />;
}

const question = {
  kind: "question", turn: 2, text: "学校", language: "ja", busy: false, feedback: "", canSkip: true, autoSpeak: true,
  progress: { practiced: 40, stable: 12, total: 281, dailyCompleted: 8, dailyTotal: 12, needsPractice: 6 },
  previous: [{ text: "山", language: "ja" }, { text: "川", language: "ja" }],
  upcoming: [{ text: "猫", language: "ja" }, { text: "図書館", language: "ja" }],
} as const;
const meta = {
  id: "language-learning-ime-practice",
  title: "语言学习/看词打读音",
  component: ImePractice,
  args: { state: question, onSubmit: fn(), onHint: fn(), onSkip: fn(), onDeleteWord: fn(), onSpeak: fn(), onToggleAutoSpeak: fn() },
} satisfies Meta<typeof ImePractice>;
export default meta;
type Story = StoryObj<typeof meta>;

function setEditorText(editor: HTMLElement, value: string, event: InputEventInit = {}) {
  editor.textContent = value;
  editor.ownerDocument.getSelection()?.collapse(editor, editor.childNodes.length);
  return fireEvent.input(editor, event);
}

export const Practice: Story = {
  name: "输入法提交",
  play: async ({ canvas, canvasElement, args }) => {
    const input = canvas.getByRole("textbox");
    await expect(canvas.queryByRole("button", { name: "提交" })).toBeNull();
    await expect(canvas.getByText("40 / 281")).toBeVisible();
    await expect(canvas.getByText("12 / 281")).toBeVisible();
    await expect(canvas.getByText("8 / 12")).toBeVisible();
    await expect(canvas.getByText("今日待复习 4 题 · 需补练 6 题")).toBeVisible();
    const strip = canvasElement.querySelector(".language-learning-strip")!;
    await expect([...strip.children].map(slot => slot.textContent)).toEqual(["山", "川", "学校", "猫", "図書館"]);
    const stripBounds = strip.getBoundingClientRect();
    const currentBounds = strip.children[2].getBoundingClientRect();
    const editorBounds = input.getBoundingClientRect();
    await expect(Math.abs(stripBounds.left + stripBounds.width / 2 - currentBounds.left - currentBounds.width / 2)).toBeLessThan(1);
    await expect(Math.abs(editorBounds.left + editorBounds.width / 2 - currentBounds.left - currentBounds.width / 2)).toBeLessThan(1);
    await expect(editorBounds.top).toBeGreaterThan(currentBounds.bottom);
    await fireEvent.compositionStart(input);
    await setEditorText(input, "がっこう", { isComposing: true });
    await setEditorText(input, "学校");
    await fireEvent.keyDown(input, { key: " ", isComposing: true });
    await fireEvent.keyDown(input, { key: "Enter", isComposing: true });
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await fireEvent.compositionEnd(input);
    await fireEvent.keyDown(input, { key: " " });
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
    await fireEvent.keyDown(input, { key: "Enter" });
    await expect(args.onSubmit).toHaveBeenNthCalledWith(2, "学校", false);
  },
};

export const DeleteWord: Story = {
  name: "删除当前词语入口",
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "删除此词" }));
    await expect(args.onDeleteWord).toHaveBeenCalledOnce();
  },
};

export const HintStreaming: Story = {
  name: "正在显示收到的提示",
  args: { state: { ...question, hint: { loading: true, sections: [
    { label: "罗马音", text: "gakkou" },
    { label: "按键", text: "输入 gakkou" },
  ] } } },
};

export const Phrase: Story = {
  name: "短语中的空格",
  args: { state: { ...question, text: "New York", language: "en" } },
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole("textbox");
    await setEditorText(input, "New");
    await fireEvent.keyDown(input, { key: " " });
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await setEditorText(input, "New York");
    await expect(input).toHaveTextContent("New York");
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await fireEvent.keyDown(input, { key: " " });
    await expect(args.onSubmit).toHaveBeenCalledWith("New York", false);
  },
};

export const EmptySubmissions: Story = {
  name: "空白回车提交",
  args: { state: { ...question, busy: true } },
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole("textbox");
    await fireEvent.keyDown(input, { key: " " });
    await expect(args.onSubmit).not.toHaveBeenCalled();
    for (let press = 0; press < 3; press += 1) await fireEvent.keyDown(input, { key: "Enter" });
    await expect(args.onSubmit).toHaveBeenCalledTimes(3);
    await expect(args.onSubmit).toHaveBeenLastCalledWith("", false);
  },
};

export const FullwidthSpace: Story = {
  name: "日语全角空格提交",
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole("textbox");
    const space = "\u3000";
    await fireEvent.compositionStart(input);
    await setEditorText(input, "がっこう", { isComposing: true });
    await fireEvent.keyDown(input, { key: space, code: "Space", isComposing: true });
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await setEditorText(input, "学校");
    await fireEvent.compositionEnd(input, { data: "学校" });
    await fireEvent.keyDown(input, { key: space, code: "Space" });
    await expect(args.onSubmit).toHaveBeenNthCalledWith(1, "学校", false);
    await setEditorText(input, "学校" + space, { data: space, inputType: "insertText" });
    await expect(args.onSubmit).toHaveBeenNthCalledWith(2, "学校", false);
    await setEditorText(input, "学校 ", { data: " ", inputType: "insertText" });
    await expect(args.onSubmit).toHaveBeenNthCalledWith(3, "学校", false);
  },
};

export const CorrectBeforeSubmit: Story = {
  name: "提交前删掉重打",
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole("textbox");
    await setEditorText(input, "学生");
    await setEditorText(input, "", { inputType: "deleteContentBackward" });
    await setEditorText(input, "学校");
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await fireEvent.keyDown(input, { key: " " });
    await expect(args.onSubmit).toHaveBeenCalledExactlyOnceWith("学校", true);
  },
};

export const CorrectDuringComposition: Story = {
  name: "组字时按退格修正",
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole("textbox");
    await fireEvent.compositionStart(input);
    await setEditorText(input, "がっこい", { isComposing: true });
    await fireEvent.keyDown(input, { key: "Process", code: "Backspace", isComposing: true });
    await setEditorText(input, "学校", { isComposing: true });
    await fireEvent.compositionEnd(input, { data: "学校" });
    await expect(args.onSubmit).not.toHaveBeenCalled();
    await fireEvent.keyDown(input, { key: "Enter" });
    await expect(args.onSubmit).toHaveBeenCalledExactlyOnceWith("学校", true);
  },
};

export const PasteAndMobileEnter: Story = {
  name: "粘贴短语与手机回车",
  args: { state: { ...question, text: "New York", language: "en" } },
  play: async ({ canvas, args }) => {
    const input = canvas.getByRole("textbox");
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "New\nYork");
    await fireEvent(input, new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }));
    await expect(input).toHaveTextContent("New York");
    await expect(input.querySelector("br")).toBeNull();
    await fireEvent(input, new InputEvent("beforeinput", {
      bubbles: true, cancelable: true, inputType: "insertParagraph",
    }));
    await expect(args.onSubmit).toHaveBeenCalledExactlyOnceWith("New York", false);
  },
};

export const Hint: Story = {
  name: "第三次答错后的提示",
  args: { state: { ...question, feedback: "再试一次（答错 3 次）。", hint: { sections: [
    { label: "罗马音", text: "gakkou" },
    { label: "按键", text: "键入 gakkou，按空格转换后选择「学校」。" },
    { label: "解释", text: "「っ」是促音，键入双写的 k。" },
  ] } } },
  play: async ({ canvas }) => {
    for (const label of ["罗马音", "按键", "解释"]) await expect(canvas.getByText(label, { exact: true })).toBeVisible();
  },
};

export const HintLoading: Story = {
  name: "正在获取提示",
  args: { state: { ...question, hint: { message: "正在获取输入提示…", loading: true } } },
};

export const HintUnavailable: Story = {
  name: "AI 不可用",
  args: { state: { ...question, hint: {
    message: "AI 提示暂不可用。",
    sections: [{ label: "题库读音", text: "がっこう（gakkou）" }],
  } } },
};

export const Done: Story = {
  name: "待练词完成",
  args: { state: { kind: "message", text: "待练词已全部完成。",
    progress: { practiced: 281, stable: 281, total: 281, dailyCompleted: 0, dailyTotal: 0, needsPractice: 0 } } },
};

export const SpeedTrend: Story = {
  name: "练习速度趋势",
  args: { speed: { current: 12, today: "2026-12-11", dailyBest: {
    "2026-11-29": 7, "2026-11-30": 10, "2026-12-03": 9,
    "2026-12-04": 14, "2026-12-05": 13, "2026-12-09": 16, "2026-12-11": 18,
  } } },
  play: async ({ canvas, args, userEvent }) => {
    await expect(canvas.getByText("12", { exact: true })).toBeVisible();
    await expect(canvas.getByText("18", { exact: true })).toBeVisible();
    await expect(canvas.getByRole("img", { name: /2026-12-11：18 词\/分钟/ })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "播放读音" }));
    await expect(args.onSpeak).toHaveBeenCalledOnce();
    const autoSpeak = canvas.getByRole("button", { name: "自动朗读", pressed: true });
    await userEvent.click(autoSpeak);
    await expect(args.onToggleAutoSpeak).toHaveBeenCalledOnce();
  },
};

export const SpeedEmpty: Story = {
  name: "尚无速度记录",
  args: { speed: { current: 0, today: "2026-12-11", dailyBest: {} } },
};
