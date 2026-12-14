import React, { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { appendChatMessage, appendTaskSummary, type DrawChatIcon, type TaskSummaryProps } from "../components/ai-kit/chat";

const theme: CSSProperties = {
  display: "grid",
  gap: "12px",
  maxWidth: "100%",
  boxSizing: "border-box",
  margin: 0,
  padding: "12px",
  border: "1px solid var(--background-modifier-border)",
  borderRadius: "12px",
  color: "var(--text-normal)",
  background: "var(--background-primary)",
  fontFamily: "system-ui, sans-serif",
  ...{
    "--background-primary": "#fff",
    "--background-secondary": "#f6f7f9",
    "--background-modifier-border": "#d1d5dd",
    "--background-modifier-hover": "#e8ebef",
    "--interactive-accent": "#6655bf",
    "--text-accent": "#5847ad",
    "--text-normal": "#27252e",
    "--text-muted": "#5d5968",
    "--text-error": "#b42318",
    "--font-ui-medium": "1rem",
    "--font-ui-small": "0.875rem",
    "--font-ui-smaller": "0.75rem",
    "--size-2-2": "4px",
    "--size-4-1": "4px",
    "--size-4-2": "8px",
    "--size-4-3": "12px",
    "--size-4-4": "16px",
  },
};

const drawAssistantIcon: DrawChatIcon = element => {
  const icon = element.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "svg");
  const path = element.ownerDocument.createElementNS("http://www.w3.org/2000/svg", "path");
  icon.setAttribute("viewBox", "0 0 24 24");
  path.setAttribute("d", "m10 3 2 5 5 2-5 2-2 5-2-5-5-2 5-2Zm8 11v6m-3-3h6");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "2");
  icon.append(path);
  element.append(icon);
};

function ChatMessages({ request, reply }: { request: string; reply?: string }) {
  const messages = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const root = messages.current;
    if (!root) return;
    appendChatMessage(root, "user", drawAssistantIcon).textContent = request;
    if (reply) appendChatMessage(root, "assistant", drawAssistantIcon).textContent = reply;
    return () => root.replaceChildren();
  }, [request, reply]);
  return <div ref={messages} style={{ display: "grid", gap: "12px" }} />;
}

const fileTask: Omit<Extract<TaskSummaryProps, { status: string }>, "title"> = {
  status: "completed",
  model: "示例对话模型",
  durationMs: 1640,
  steps: [
    { kind: "request", name: "demo · chat-v1", status: "completed", durationMs: 640 },
    { kind: "tool", name: "read_current_file", status: "completed", durationMs: 18 },
    { kind: "tool", name: "propose_current_file_edit", status: "completed", durationMs: 27 },
    { kind: "request", name: "demo · chat-v1", status: "completed", durationMs: 955 },
  ],
};
const loadExampleFileTask = async () => fileTask;

const translatedText = "一只白鹭在清晨掠过河面。";
const proposalText = "清晨在北岸观察到两只白鹭。";
const ledgerNotice = "已登记，回复未完成。模型请求超时，请核对流水。";
const receipt = { id: "L-0042", description: "公交车费", amount: "¥3.00" };

const taskSummaries = {
  translation: {
    title: "任务详情",
    status: "completed",
    model: "示例翻译模型",
    durationMs: 820,
    steps: [{ kind: "request", name: "demo · translation-v1", status: "completed", durationMs: 820 }],
  },
  ledger: {
    title: "任务详情",
    status: "failed",
    model: "示例记账模型",
    durationMs: 31200,
    notice: ledgerNotice,
    steps: [
      { kind: "request", name: "demo · ledger-chat", status: "completed", durationMs: 1100 },
      { kind: "tool", name: "record_ledger_transaction", status: "completed", durationMs: 100 },
      { kind: "request", name: "demo · ledger-chat", status: "failed", durationMs: 30000 },
    ],
  },
} satisfies Record<string, TaskSummaryProps>;

const titles = { file: "观鸟手记", translation: "独立翻译任务", ledger: "AI 记账" };
type Scenario = keyof typeof titles;

function TaskPreview({ scenario, loadFileTask = loadExampleFileTask }: {
  scenario: Scenario;
  loadFileTask?: () => Promise<typeof fileTask>;
}) {
  const taskRoot = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<"translation" | "ledger" | null>(null);
  useLayoutEffect(() => {
    const root = taskRoot.current;
    if (!root) return;
    const props: TaskSummaryProps = scenario === "file" ? { title: "本轮详情", load: loadFileTask } : {
      ...taskSummaries[scenario],
      action: { text: scenario === "translation" ? "查看任务详情" : "核对流水", onClick: () => setOpened(scenario) },
    };
    appendTaskSummary(root, props);
    return () => root.replaceChildren();
  }, [scenario, loadFileTask]);

  return <section aria-label={titles[scenario]} style={{ ...theme, width: scenario === "file" ? 320 : 560 }}>
    <h2 style={{ margin: 0, fontSize: "1.125rem" }}>{titles[scenario]}</h2>
    {scenario === "file" && <>
      <ChatMessages request="把今早的观察写进手记。" reply="已生成一条修改提案。" />
      <details>
        <summary>预览修改</summary>
        <p>{proposalText}</p>
      </details>
    </>}
    {scenario === "translation" && <div>
      <p lang="en">An egret flew over the river at dawn.</p>
      <p>{translatedText}</p>
    </div>}
    {scenario === "ledger" && <ChatMessages request={`记一笔${receipt.amount}的${receipt.description}。`} />}
    <div ref={taskRoot} />
    {scenario === "translation" && opened === "translation" && <section aria-label="翻译任务记录">
      <h3>翻译任务记录</h3>
      <p>任务 T-0017 · 已完成 · 1 次模型请求</p>
      <button type="button" onClick={() => setOpened(null)}>返回译文</button>
    </section>}
    {scenario === "ledger" && opened === "ledger" && <section aria-label="已登记流水">
      <h3>已登记流水</h3>
      <p>{receipt.id} · {receipt.description} · {receipt.amount}</p>
    </section>}
  </section>;
}

const meta = {
  title: "重型组件/交互面板/任务详情面板",
  id: "ai-kit-task",
  component: TaskPreview,
  args: { scenario: "file" },
} satisfies Meta<typeof TaskPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FileConversation: Story = {
  name: "320px 文件对话",
  args: { loadFileTask: fn(loadExampleFileTask) },
  play: async ({ args, canvas, userEvent }) => {
    const pane = canvas.getByRole("region", { name: "观鸟手记" });
    await expect(pane.getBoundingClientRect().width).toBeLessThanOrEqual(320);
    await userEvent.click(canvas.getByText("预览修改", { exact: true }));
    await expect(canvas.getByText(proposalText)).toBeVisible();
    await expect(args.loadFileTask).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByText("本轮详情", { exact: true }));
    await expect(await canvas.findByText(/read_current_file$/)).toBeVisible();
    await expect(canvas.getByText(/propose_current_file_edit$/)).toBeVisible();
    await expect(args.loadFileTask).toHaveBeenCalledTimes(1);
    await expect(pane.scrollWidth).toBeLessThanOrEqual(pane.clientWidth);
  },
};

export const IndependentTranslation: Story = {
  name: "独立翻译任务",
  args: { scenario: "translation" },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText(translatedText)).toBeVisible();
    await expect(canvas.queryByRole("link", { name: /会话/ })).not.toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: /会话/ })).not.toBeInTheDocument();
    const step = canvas.getByText(/demo · translation-v1$/);
    await expect(step).not.toBeVisible();
    await userEvent.click(canvas.getByText("任务详情", { exact: true }));
    await expect(step).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "查看任务详情" }));
    await expect(canvas.getByRole("region", { name: "翻译任务记录" })).toHaveTextContent("T-0017");
    await userEvent.click(canvas.getByRole("button", { name: "返回译文" }));
    await expect(canvas.queryByRole("region", { name: "翻译任务记录" })).not.toBeInTheDocument();
  },
};

export const LedgerWriteThenTimeout: Story = {
  name: "已登记流水，回复超时",
  args: { scenario: "ledger" },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText(ledgerNotice)).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "核对流水" }));
    const written = canvas.getByRole("region", { name: "已登记流水" });
    await expect(written).toHaveTextContent(receipt.id);
    await expect(written).toHaveTextContent(receipt.amount);
    await userEvent.click(canvas.getByText("任务详情", { exact: true }));
    const write = canvas.getByText(/record_ledger_transaction$/);
    const followUp = canvas.getAllByText(/demo · ledger-chat$/)[1];
    await expect(write).toBeVisible();
    await expect(write.closest("li")).toHaveTextContent("完成");
    await expect(followUp).toBeVisible();
    await expect(followUp.closest("li")).toHaveTextContent("失败");
    await expect(canvas.queryByText(/重试|再次记账|重新提交/)).not.toBeInTheDocument();
  },
};
