import React, { useLayoutEffect, useRef, type CSSProperties } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import {
  appendChatComposer, appendChatHistoryStatus, appendChatMessage, appendChatToolCard, appendStreamingText,
  mountChatActions, mountChatInput, mountChatRunStatus, mountChatSuggestions,
  type ChatComposerState, type DrawChatIcon,
} from "../components/ai-kit/chat";

const theme: CSSProperties = {
  color: "var(--text-normal)",
  background: "var(--background-primary)",
  fontFamily: "system-ui, sans-serif",
  width: "min(44rem, 100%)",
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
    "--font-monospace": "monospace",
    "--shadow-s": "0 1px 3px #201c3820",
    "--size-2-2": "4px",
    "--size-4-1": "4px",
    "--size-4-2": "8px",
    "--size-4-3": "12px",
    "--size-4-4": "16px",
  },
};

const iconPaths: Record<string, string> = {
  "arrow-up-right": "M7 17 17 7M7 7h10v10",
  "arrow-up": "M12 19V5m-7 7 7-7 7 7",
  "check": "m20 6-11 11-5-5",
  "chevron-down": "m6 9 6 6 6-6",
  "clock-3": "M12 8v4h4M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  "cpu": "M9 3v3m6-3v3M9 18v3m6-3v3M3 9h3m-3 6h3m12-6h3m-3 6h3M6 6h12v12H6zM10 10h4v4h-4z",
  "loader-circle": "M12 2a10 10 0 1 1-10 10",
  "minus": "M5 12h14",
  "sparkles": "m10 3 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Zm8 11v6m-3-3h6",
  "square": "M6 6h12v12H6z",
  "triangle-alert": "m12 3 10 18H2L12 3Zm0 7v4m0 3v.1",
  "wrench": "m14 7 4-4 3 3-4 4m4-4c1 5-3 8-7 7L6 21l-3-3 8-8c-1-4 2-8 7-7",
};

const drawIcon: DrawChatIcon = (element, name) => {
  const doc = element.ownerDocument;
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  path.setAttribute("d", iconPaths[name] ?? "");
  svg.append(path);
  element.append(svg);
};

type Scenario = "suggestions" | "compact" | "generating" | "failed" | "messages" | "tools" | "history";

function ChatPreview({ scenario }: { scenario: Scenario }) {
  const hostRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    if (scenario === "messages") {
      host.style.display = "grid";
      host.style.gap = "16px";
      appendChatMessage(host, "user", drawIcon).textContent = "帮我提炼这节课的重点。";
      appendStreamingText(appendChatMessage(host, "assistant", drawIcon), "这节课有三个重点。首先，区分组件状态与业务数据。");
    } else if (scenario === "tools") {
      host.style.display = "grid";
      host.style.gap = "8px";
      appendChatToolCard(host, { name: "search_notes", status: "pending", args: { query: "课程提纲" }, drawIcon });
      appendChatToolCard(host, { name: "read_note", status: "running", args: { id: "lesson-intro" }, drawIcon });
      appendChatToolCard(host, {
        name: "get_outline", status: "completed", result: { content: "{\"title\":\"课程提纲\"}" }, drawIcon,
      });
      appendChatToolCard(host, {
        name: "read_optional_reference", status: "error", result: { content: "找不到参考资料。", error: true }, drawIcon,
      });
      appendChatToolCard(host, { name: "read_previous_result", status: "unavailable", drawIcon });
    } else if (scenario === "history") {
      const history = host.ownerDocument.createElement("div");
      history.className = "ai-kit-history-status";
      const retry = () => {
        history.replaceChildren();
        appendChatHistoryStatus(history, { text: "正在加载…", canRetry: false, hasOlder: false, loadingOlder: false, retry, loadOlder });
      };
      const loadOlder = () => {
        history.replaceChildren();
        appendChatHistoryStatus(history, { text: "", canRetry: false, hasOlder: true, loadingOlder: true, retry, loadOlder });
      };
      appendChatHistoryStatus(history, {
        text: "无法读取聊天记录。", canRetry: true, hasOlder: true, loadingOlder: false, retry, loadOlder,
      });
      host.append(history);
    } else {
      const compact = scenario === "compact";
      const { form, input, actions, status, suggestions } = appendChatComposer(host);
      const state: ChatComposerState = {
        draft: scenario === "failed" ? "帮我生成摘要。" : "",
        disabled: false,
        hasUserMessage: scenario === "generating" || scenario === "failed",
        modelText: "示例模型 · 中",
        statusText: scenario === "generating" ? "正在生成…" : scenario === "failed" ? "生成失败：请稍后重试。" : "",
        status: scenario === "generating" ? "running" : scenario === "failed" ? "error" : "idle",
        busy: scenario === "generating",
        canSend: scenario === "failed",
        canStop: scenario === "generating",
      };
      function setDraft(text: string) {
        state.draft = text;
        state.canSend = Boolean(text.trim()) && !state.busy;
        update();
      }
      const updateInput = mountChatInput(input, { compact, setDraft, send: () => form.requestSubmit(), canSend: () => state.canSend });
      const updateActions = mountChatActions(actions, {
        compact, drawIcon,
        chooseModel: () => { state.modelText = state.modelText === "示例模型 · 中" ? "示例模型 · 高" : "示例模型 · 中"; update(); },
        stop: () => {
          Object.assign(state, { busy: false, status: "cancelled", statusText: "已停止。", canStop: false });
          update();
        },
      });
      const updateStatus = mountChatRunStatus(status);
      const updateSuggestions = mountChatSuggestions(suggestions, {
        prompts: ["帮我提炼重点", "生成三道练习题"], drawIcon,
        onSelect: text => { setDraft(text); input.querySelector("textarea")?.focus(); },
      });
      function update() {
        for (const render of [updateInput, updateActions, updateStatus, updateSuggestions]) render(state);
      }
      form.onsubmit = event => {
        event.preventDefault();
        if (!state.canSend) return;
        Object.assign(state, {
          draft: "", hasUserMessage: true, busy: true, status: "running", statusText: "正在生成…", canSend: false, canStop: true,
        });
        update();
      };
      update();
    }
    return () => {
      host.replaceChildren();
      host.style.removeProperty("display");
      host.style.removeProperty("gap");
    };
  }, [scenario]);
  return <div ref={hostRef} style={theme} />;
}

const meta = {
  title: "重型组件/交互面板/聊天面板",
  id: "ai-kit-chat",
  component: ChatPreview,
  args: { scenario: "suggestions" },
} satisfies Meta<typeof ChatPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Suggestions: Story = {
  name: "输入和建议",
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: "发送" })).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "帮我提炼重点" }));
    await expect(canvas.getByRole("textbox", { name: "消息" })).toHaveValue("帮我提炼重点");
    await expect(canvas.getByRole("button", { name: "发送" })).toBeEnabled();
  },
};

export const Compact: Story = {
  name: "紧凑输入区",
  args: { scenario: "compact" },
  play: async ({ canvas, userEvent }) => {
    const textbox = canvas.getByRole("textbox", { name: "消息" });
    await userEvent.type(textbox, "继续");
    await userEvent.keyboard("{Shift>}{Enter}{/Shift}");
    await expect(textbox).toHaveValue("继续\n");
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByRole("button", { name: "停止生成" })).toBeEnabled();
    await userEvent.click(canvas.getByRole("button", { name: "停止生成" }));
    await expect(canvas.getByRole("status")).toHaveTextContent("已停止。");
  },
};
export const Generating: Story = { name: "生成中", args: { scenario: "generating" } };
export const GenerationError: Story = { name: "生成失败", args: { scenario: "failed" } };
export const StreamingMessages: Story = { name: "流式消息", args: { scenario: "messages" } };
export const ToolCalls: Story = {
  name: "工具调用状态",
  args: { scenario: "tools" },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("执行中")).toBeVisible();
    await userEvent.click(canvas.getByText("get_outline"));
    await expect(canvas.getByLabelText("结果", { exact: true })).toHaveTextContent("课程提纲");
  },
};
export const HistoryError: Story = { name: "历史和重试", args: { scenario: "history" } };
