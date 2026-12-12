import "./chat.css";

export type DrawChatIcon = (element: HTMLSpanElement, name: string) => void;

export type ChatComposerState = {
  draft: string;
  disabled: boolean;
  hasUserMessage: boolean;
  modelText: string;
  statusText: string;
  busy: boolean;
  status: string;
  canSend: boolean;
  canStop: boolean;
};

type TextOptions = {
  className?: string;
  text?: string;
  attributes?: Record<string, string>;
};

function append<K extends keyof HTMLElementTagNameMap>(
  root: HTMLElement, tag: K, { className, text, attributes }: TextOptions = {},
): HTMLElementTagNameMap[K] {
  const child = root.ownerDocument.createElement(tag);
  if (className) child.className = className;
  if (text !== undefined) child.textContent = text;
  for (const [name, value] of Object.entries(attributes ?? {})) child.setAttribute(name, value);
  root.append(child);
  return child;
}

function appendIcon(root: HTMLElement, drawIcon: DrawChatIcon, name: string, className = "ai-kit-chat-icon") {
  const span = append(root, "span", { className, attributes: { "aria-hidden": "true" } });
  drawIcon(span, name);
}

export function appendChatComposer(root: HTMLElement) {
  const form = append(root, "form", { className: "ai-kit-composer" });
  const suggestions = append(form, "div", { className: "ai-kit-chat-actions ai-kit-suggestions" });
  const surface = append(form, "div", { className: "ai-kit-composer-surface" });
  const input = append(surface, "div");
  const actions = append(surface, "div", { className: "ai-kit-chat-actions ai-kit-composer-actions" });
  const status = append(surface, "div", { className: "ai-kit-composer-status", attributes: { role: "status" } });
  return { form, suggestions, input, actions, status };
}

export function mountChatInput(root: HTMLElement, {
  compact, setDraft, send, canSend,
}: { compact: boolean; setDraft: (draft: string) => void; send: () => void; canSend: () => boolean }) {
  const prompt = append(root, "textarea", {
    className: "ai-kit-prompt", attributes: { "aria-label": "消息", placeholder: "输入消息", rows: "2" },
  });
  prompt.oninput = () => setDraft(prompt.value);
  if (compact) {
    prompt.onkeydown = event => {
      if (event.key !== "Enter" || event.shiftKey || event.isComposing || !canSend()) return;
      event.preventDefault();
      send();
    };
  }
  return (state: ChatComposerState) => {
    if (prompt.value !== state.draft) prompt.value = state.draft;
    prompt.disabled = state.disabled;
  };
}

export function mountChatActions(root: HTMLElement, {
  compact, chooseModel, stop, drawIcon,
}: { compact: boolean; chooseModel: (anchor: HTMLButtonElement) => void; stop: () => void; drawIcon: DrawChatIcon }) {
  const modelButton = append(root, "button", {
    className: "ai-kit-model-button", attributes: { type: "button", "aria-haspopup": "dialog" },
  });
  appendIcon(modelButton, drawIcon, "cpu");
  const modelLabel = append(modelButton, "span", { className: "ai-kit-model-name" });
  appendIcon(modelButton, drawIcon, "chevron-down", "ai-kit-model-chevron");
  modelButton.onclick = () => chooseModel(modelButton);

  const stopButton = append(root, "button", {
    className: "ai-kit-composer-stop", attributes: { type: "button", "aria-label": "停止生成", title: "停止生成" },
  });
  stopButton.onclick = stop;
  const sendButton = append(root, "button", {
    className: "mod-cta ai-kit-composer-send", attributes: { type: "submit", "aria-label": "发送", title: "发送" },
  });
  appendIcon(stopButton, drawIcon, "square");
  appendIcon(sendButton, drawIcon, "arrow-up");
  if (!compact) {
    append(stopButton, "span", { text: "停止生成" });
    append(sendButton, "span", { text: "发送" });
  }

  return (state: ChatComposerState) => {
    modelLabel.textContent = state.modelText;
    modelButton.setAttribute("aria-label", "模型设置，当前为 " + state.modelText);
    modelButton.title = state.modelText;
    modelButton.disabled = state.disabled;
    sendButton.disabled = !state.canSend;
    sendButton.hidden = state.busy;
    stopButton.hidden = !state.busy;
    stopButton.disabled = !state.canStop;
  };
}

export function mountChatSuggestions(root: HTMLElement, {
  prompts, onSelect, drawIcon,
}: { prompts: readonly string[]; onSelect: (text: string) => void; drawIcon: DrawChatIcon }) {
  for (const text of prompts) {
    const button = append(root, "button", { className: "ai-kit-suggestion", attributes: { type: "button" } });
    append(button, "span", { text });
    appendIcon(button, drawIcon, "arrow-up-right");
    button.onclick = () => onSelect(text);
  }
  return (state: ChatComposerState) => {
    root.hidden = !prompts.length || state.hasUserMessage || state.disabled;
  };
}

export function mountChatRunStatus(root: HTMLElement) {
  const label = append(root, "span");
  return (state: ChatComposerState) => {
    root.hidden = !state.statusText;
    root.dataset.status = state.status;
    if (label.textContent !== state.statusText) label.textContent = state.statusText;
  };
}

export function appendChatHistoryStatus(root: HTMLElement, {
  text, canRetry, hasOlder, loadingOlder, retry, loadOlder,
}: { text: string; canRetry: boolean; hasOlder: boolean; loadingOlder: boolean; retry: () => void; loadOlder: () => void }) {
  if (text) append(root, "div", { className: "ai-kit-status", text, attributes: { role: "status" } });
  if (canRetry) {
    const button = append(root, "button", { className: "ai-kit-older", text: "重新加载", attributes: { type: "button" } });
    button.onclick = () => void retry();
  }
  if (hasOlder) {
    const button = append(root, "button", {
      className: "ai-kit-older", text: loadingOlder ? "正在加载…" : "加载更早消息", attributes: { type: "button" },
    });
    button.disabled = loadingOlder;
    button.onclick = () => void loadOlder();
  }
}

export function appendChatMessage(root: HTMLElement, role: string, drawIcon: DrawChatIcon) {
  const user = role === "user";
  const row = append(root, "div", {
    className: "ai-kit-message " + (user ? "ai-kit-message-user" : "ai-kit-message-assistant"),
    attributes: { role: "group", "aria-label": user ? "你的消息" : "AI 回复" },
  });
  if (!user) appendIcon(row, drawIcon, "sparkles", "ai-kit-assistant-icon");
  return append(row, "div", { className: "ai-kit-message-body" });
}

export function appendStreamingText(root: HTMLElement, text: string) {
  append(root, "span", { className: "ai-kit-streaming-text", text });
  append(root, "span", { className: "ai-kit-streaming-caret", attributes: { "aria-hidden": "true" } });
}

export type ChatToolStatus = "pending" | "running" | "completed" | "error" | "unavailable";

const toolAppearance: Record<ChatToolStatus, { label: string; icon: string }> = {
  pending: { label: "等待", icon: "clock-3" },
  running: { label: "执行中", icon: "loader-circle" },
  completed: { label: "已完成", icon: "check" },
  error: { label: "失败", icon: "triangle-alert" },
  unavailable: { label: "结果不可用", icon: "minus" },
};

type ChatToolCardOptions = {
  name: string;
  args?: unknown;
  status: ChatToolStatus;
  result?: { content: string; error?: unknown };
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  drawIcon: DrawChatIcon;
};

export function appendChatToolCard(root: HTMLElement, { name, args, status, result, open, onOpenChange, drawIcon }: ChatToolCardOptions) {
  const options = { className: "ai-kit-tool-card", attributes: { "data-status": status } };
  const details = args !== undefined || result ? append(root, "details", options) : null;
  const card = details ?? append(root, "div", options);
  const header = append(card, details ? "summary" : "div", { className: "ai-kit-tool-header" });
  appendIcon(header, drawIcon, "wrench");
  append(header, "span", { className: "ai-kit-tool-name", text: name, attributes: { title: name } });
  const badge = append(header, "span", { className: "ai-kit-tool-state" });
  const appearance = toolAppearance[status];
  appendIcon(badge, drawIcon, appearance.icon);
  append(badge, "span", { text: appearance.label });
  if (!details) return;

  appendIcon(header, drawIcon, "chevron-down", "ai-kit-tool-chevron");
  details.open = open ?? false;
  details.ontoggle = () => {
    if (details.isConnected) onOpenChange?.(details.open);
  };
  const body = append(details, "div", { className: "ai-kit-tool-body" });
  const renderValue = (label: string, text: string) => {
    append(body, "div", { className: "ai-kit-tool-label", text: label });
    append(body, "pre", { text, attributes: { tabindex: "0", "aria-label": label } });
  };
  if (args !== undefined) renderValue("参数", JSON.stringify(args, null, 2));
  if (result) {
    let text = result.content;
    try {
      const value = JSON.parse(text);
      text = typeof value === "string" ? value : JSON.stringify(value, null, 2);
    } catch { /* Older results can be plain text. */ }
    renderValue(result.error ? "错误" : "结果", text);
  }
}

type TaskSummaryData = {
  status: "completed" | "failed" | "cancelled" | "running";
  model?: string;
  durationMs?: number;
  steps?: Array<{ kind: "request" | "tool"; name: string; status: string; durationMs?: number }>;
};

export type TaskSummaryProps = {
  title: string;
  expanded?: boolean;
  notice?: string;
  action?: { text: string; onClick: () => void };
  onOpen?: () => void;
  onStep?: (index: number) => void;
} & (TaskSummaryData | { load: () => Promise<TaskSummaryData> });

const taskStates = new Map([
  ["completed", "完成"], ["failed", "失败"], ["running", "进行中"],
  ["cancelled", "已取消"], ["interrupted", "已中断"], ["error", "失败"],
]);

function elapsed(ms: number) {
  return ms < 1000 ? ms + " ms" : (ms / 1000).toFixed(1) + " 秒";
}

export function appendTaskSummary(host: HTMLElement, props: TaskSummaryProps) {
  const root = append(host, "div", { className: "ai-kit-task-summary" });
  if (props.notice) append(root, "p", { text: props.notice, className: "ai-kit-task-notice" });
  const details = append(root, "details");
  const summary = append(details, "summary");
  append(summary, "span", { text: props.title });
  const state = append(summary, "span", { className: "ai-kit-task-state" });
  const body = append(details, "div", { className: "ai-kit-task-steps" });

  function render(data: TaskSummaryData) {
    body.replaceChildren();
    state.textContent = taskStates.get(data.status) ?? data.status;
    state.dataset.state = data.status;
    const meta = [data.model, data.durationMs == null ? undefined : elapsed(data.durationMs)].filter(Boolean);
    if (meta.length) append(body, "div", { text: meta.join(" · "), className: "ai-kit-task-meta" });
    if (!data.steps?.length) {
      append(body, "div", { text: data.steps ? "尚无执行步骤" : "未记录步骤顺序" });
      return;
    }
    const list = append(body, "ol");
    data.steps.forEach((step, index) => {
      const row = append(list, "li");
      const label = (step.kind === "tool" ? "工具" : "请求") + " · " + step.name;
      if (props.onStep) {
        const link = append(row, "button", { text: label, attributes: { type: "button" } });
        link.onclick = () => props.onStep?.(index);
      } else append(row, "span", { text: label });
      const result = append(row, "span", { className: "ai-kit-task-state",
        text: [taskStates.get(step.status) ?? step.status, step.durationMs == null ? undefined : elapsed(step.durationMs)]
          .filter(Boolean).join(" · "),
      });
      result.dataset.state = step.status;
    });
  }

  if ("load" in props) {
    let loading = false;
    const load = async () => {
      if (loading) return;
      loading = true;
      body.replaceChildren();
      append(body, "div", { text: "正在读取步骤…", attributes: { role: "status" } });
      try {
        const data = await props.load();
        render(data);
        if (data.status !== "running") details.ontoggle = null;
      } catch {
        body.replaceChildren();
        append(body, "span", { text: "未能读取步骤。", attributes: { role: "status" } });
        append(body, "button", { text: "重试", attributes: { type: "button" } }).onclick = load;
      } finally {
        loading = false;
      }
    };
    details.ontoggle = () => { if (details.open) void load(); };
  } else render(props);
  details.open = Boolean(props.expanded);
  if (props.onOpen) {
    append(details, "button", { text: "打开任务详情", attributes: { type: "button" } }).onclick = props.onOpen;
  }
  if (props.action) {
    const button = append(root, "button", { text: props.action.text, attributes: { type: "button" } });
    button.onclick = props.action.onClick;
  }
  return root;
}

type ContextData = { label: string; text: string; retention: "history" | "temporary" };
type EditorContext = { instructions?: string; data?: ContextData[]; business?: unknown };
type ContextEditorOptions = {
  persistent?: boolean;
  defaults?: EditorContext;
  tools?: string[];
  model?: string;
  onSave(context: { instructions: string; data: ContextData[] }): void | Promise<void>;
};

export function mountContextEditor(parent: HTMLElement, context: EditorContext,
  { persistent, defaults = {}, tools = [], model, onSave }: ContextEditorOptions) {
  const form = append(parent, "form", { className: "ai-kit-context-editor" });
  append(form, "div", { className: "ai-kit-status", text: persistent ? "持续用于此会话" : "随本轮发送" });
  const instructions = append(append(form, "label", { text: "附加指令" }), "textarea", { attributes: { rows: "3" } });
  instructions.value = context.instructions ?? "";
  const blocks = append(form, "div", { className: "ai-kit-context-blocks" });
  const add = append(form, "button", { attributes: { type: "button" }, text: "添加资料" });
  const preview = append(form, "details");
  append(preview, "summary", { text: "发送内容预览" });
  const summary = append(preview, "div");
  const error = append(form, "div", { className: "ai-kit-status", attributes: { role: "alert" } });
  const save = append(form, "button", { attributes: { type: "submit" }, text: "保存", className: "mod-cta" });
  const rows = new Set<{ label: HTMLInputElement; text: HTMLTextAreaElement; retention: HTMLSelectElement }>();
  const defaultRetention = persistent ? "history" : "temporary";

  function refresh() {
    add.disabled = rows.size >= 8;
    summary.replaceChildren();
    if (model) append(summary, "div", { text: "所选模型 · " + model });
    if (defaults.instructions) append(summary, "div", { text: "会话指令 · 随请求发送" });
    if (instructions.value) append(summary, "div", { text: "附加指令 · 随请求发送" });
    if (defaults.business) append(summary, "div", { text: "业务资料 · 由原插件提供" });
    const data = [...(defaults.data ?? []), ...[...rows].map(row => ({
      label: row.label.value, retention: row.retention.value,
    }))];
    for (const { label, retention } of data) append(summary, "div", {
      text: (label.trim() || "未命名资料") + " · " + (retention === "history" ? "保留在历史" : "仅本轮使用"),
    });
    if (tools.length) append(summary, "div", { text: "按需调用 · " + tools.join("、") });
    if (!summary.childElementCount) append(summary, "div", { text: "没有附加资料或工具" });
  }

  function addBlock({ label = "", text = "", retention = defaultRetention }: Partial<ContextData> = {}) {
    const field = append(blocks, "fieldset");
    const title = append(append(field, "label", { text: "名称" }), "input", { attributes: { type: "text" } });
    title.value = label;
    const body = append(append(field, "label", { text: "正文" }), "textarea", { attributes: { rows: "3" } });
    body.value = text;
    const mode = append(append(field, "label", { text: "历史留存" }), "select");
    append(mode, "option", { attributes: { value: "temporary" }, text: "仅本轮使用" });
    append(mode, "option", { attributes: { value: "history" }, text: "保留在历史" });
    mode.value = retention;
    const row = { label: title, text: body, retention: mode };
    rows.add(row);
    append(field, "button", { attributes: { type: "button" }, text: "移除资料" }).onclick = () => {
      rows.delete(row);
      field.remove();
      refresh();
    };
    refresh();
    return title;
  }

  for (const block of context.data ?? []) addBlock(block);
  add.onclick = () => addBlock().focus();
  form.addEventListener("input", refresh);
  refresh();
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    save.disabled = true;
    error.textContent = "";
    try {
      await onSave({ instructions: instructions.value,
        data: [...rows].map(row => ({ label: row.label.value.trim(), text: row.text.value,
          retention: row.retention.value === "history" ? "history" : "temporary" })),
      });
    } catch (cause) {
      error.textContent = cause instanceof Error ? cause.message : String(cause);
    } finally {
      save.disabled = false;
    }
  };
}
