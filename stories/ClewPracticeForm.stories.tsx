import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { ClewPracticeForm } from "../index";

const questions = [
  {
    prompt: "浏览器用什么描述网页的结构？",
    choices: ["CSS", "HTML", "JSON", "SVG"],
    correctIndex: 1,
    explanation: "HTML 元素用于描述标题、段落和表单等网页结构。"
  },
  {
    prompt: "CSS 的主要用途是什么？",
    choices: ["设置页面样式", "保存草稿", "校验 JSON", "读取数据库"],
    correctIndex: 0,
    explanation: "CSS 控制网页的布局、颜色和排版。"
  }
];

const meta = {
  id: "clew-practice-form",
  title: "Clew/答题表单",
  component: ClewPracticeForm,
  args: {
    quiz: { questions },
    onAnswerChange: fn(async () => {}),
    onAnswerSaveError: fn(),
    onClose: fn(),
    onSubmit: fn(async (answers: readonly number[]) => ({
      score: answers.filter((answer, index) => answer === questions[index].correctIndex).length,
      message: "这次练习的结果已保存。"
    }))
  },
  parameters: { layout: "centered" },
  decorators: [Story => <div style={{ width: "min(700px, calc(100vw - 32px))" }}><Story /></div>]
} satisfies Meta<typeof ClewPracticeForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unanswered: Story = { name: "待答题" };

export const Draft: Story = {
  name: "恢复草稿",
  args: { quiz: { questions, draftAnswers: [1, -1] } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("radio", { name: "HTML" })).toBeChecked();
    await expect(canvas.getByRole("button", { name: "提交测试" })).toBeDisabled();
  }
};

const completedDraft = { questions, draftAnswers: [1, 2] };

export const Submitting: Story = {
  name: "提交中",
  args: {
    quiz: completedDraft,
    onSubmit: fn((_answers: readonly number[]) => new Promise<{ score: number; message: string }>(() => {}))
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "提交测试" }));
    await expect(canvas.getByRole("button", { name: "正在提交…" })).toBeDisabled();
  }
};

export const SubmitError: Story = {
  name: "提交失败",
  args: {
    quiz: completedDraft,
    onSubmit: fn(async (_answers: readonly number[]): Promise<{ score: number; message: string }> => {
      throw new Error("无法保存测试结果，请重试");
    })
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "提交测试" }));
    await expect(await canvas.findByRole("alert")).toHaveTextContent("无法保存测试结果，请重试");
    await expect(canvas.getByRole("button", { name: "提交测试" })).toBeEnabled();
  }
};

export const Results: Story = {
  name: "答题解析",
  args: { quiz: completedDraft },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "提交测试" }));
    await expect(await canvas.findByText("答对 1 / 2 题")).toBeVisible();
    await expect(canvas.getByText("答错了")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "完成" })).toBeEnabled();
  }
};
