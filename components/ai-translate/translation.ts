import "./translation.css";

type TranslationRecord = {
  id: number | string;
  source: string;
  translation: string;
};

type CopyKind = "translation" | "link";

type TranslationFieldsOptions<Record extends TranslationRecord> = {
  editable?: boolean;
  signal?: AbortSignal;
  getCopyText: (record: Record, kind: CopyKind) => string;
  writeClipboard: (text: string, document: Document) => Promise<void>;
};

type TranslationHistoryItem = {
  id: number | string;
  preview: string;
  description: string;
};

type TranslationHistoryOptions = {
  onRefresh: () => void;
  onLoadMore: () => void;
  onSelect: (id: TranslationHistoryItem["id"]) => void;
};

function append<Tag extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: Tag,
  className?: string,
  text?: string
) {
  const element = parent.ownerDocument.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  parent.append(element);
  return element;
}

export function mountTranslationFields<Record extends TranslationRecord>(
  container: HTMLElement,
  { editable = false, signal, getCopyText, writeClipboard }: TranslationFieldsOptions<Record>
) {
  const element = append(container, "div");
  const panels = append(element, "div", "local-ai-translate-panels");
  const sourcePanel = append(panels, "div", "local-ai-translate-panel");
  const sourceHeader = append(sourcePanel, "div", "local-ai-translate-panel-header");
  append(sourceHeader, "h2", undefined, "原文");
  const source = append(sourcePanel, "textarea");
  source.setAttribute("aria-label", "原文");
  source.readOnly = !editable;
  if (editable) source.placeholder = "输入或粘贴要翻译的文本";

  const outputPanel = append(panels, "div", "local-ai-translate-panel");
  const outputHeader = append(outputPanel, "div", "local-ai-translate-panel-header");
  append(outputHeader, "h2", undefined, "译文");
  const actions = append(outputHeader, "div", "local-ai-translate-output-actions");
  const copyButton = append(actions, "button", undefined, "复制译文");
  const linkButton = append(actions, "button", undefined, "复制链接");
  copyButton.type = linkButton.type = "button";
  const output = append(outputPanel, "textarea");
  output.setAttribute("aria-label", "译文");
  output.readOnly = true;
  if (editable) output.placeholder = "译文将显示在这里";

  const linkInput = append(outputPanel, "input");
  linkInput.type = "text";
  linkInput.setAttribute("aria-label", "翻译链接");
  linkInput.readOnly = true;
  const status = append(element, "div", "local-ai-translate-status");
  status.setAttribute("role", "status");
  let record: Record | null = null;

  function setRecord(value: Record | null) {
    record = value;
    if (value) source.value = value.source;
    output.value = value?.translation ?? "";
    linkInput.hidden = true;
    copyButton.disabled = linkButton.disabled = !value;
  }

  async function copy(kind: CopyKind) {
    const copiedRecord = record;
    if (!copiedRecord || signal?.aborted) return;
    const text = getCopyText(copiedRecord, kind);
    const link = kind === "link";
    try {
      await writeClipboard(text, element.ownerDocument);
      if (!signal?.aborted && record === copiedRecord) {
        status.textContent = link ? "已复制翻译链接。" : "已复制译文。";
      }
    } catch {
      if (signal?.aborted || record !== copiedRecord) return;
      const field = link ? linkInput : output;
      if (link) {
        linkInput.value = text;
        linkInput.hidden = false;
      }
      field.focus();
      field.select();
      status.textContent = link ? "请手动复制已选中的链接。" : "请手动复制已选中的译文。";
    }
  }

  copyButton.addEventListener("click", () => void copy("translation"), { signal });
  linkButton.addEventListener("click", () => void copy("link"), { signal });
  setRecord(null);

  return { element, source, status, setRecord, get record() { return record; } };
}

export function mountTranslationHistory(
  container: HTMLElement,
  { onRefresh, onLoadMore, onSelect }: TranslationHistoryOptions
) {
  const element = append(container, "section", "local-ai-translate-history");
  element.setAttribute("aria-label", "翻译历史");
  const header = append(element, "div", "local-ai-translate-panel-header");
  append(header, "h2", undefined, "翻译历史");
  const refreshButton = append(header, "button", undefined, "刷新");
  refreshButton.type = "button";
  refreshButton.onclick = onRefresh;
  const status = append(element, "div");
  status.setAttribute("role", "status");
  const list = append(element, "ul", "local-ai-translate-list");
  const moreButton = append(element, "button", undefined, "加载更多");
  moreButton.type = "button";
  moreButton.hidden = true;
  moreButton.onclick = onLoadMore;

  function markSelected(id?: TranslationHistoryItem["id"]) {
    for (const button of list.querySelectorAll("button")) {
      if (button.dataset.id === String(id)) button.setAttribute("aria-current", "true");
      else button.removeAttribute("aria-current");
    }
  }

  return {
    element,
    markSelected,
    setItems(items: readonly TranslationHistoryItem[], selectedId?: TranslationHistoryItem["id"]) {
      list.replaceChildren();
      for (const item of items) {
        const row = append(list, "li");
        const button = append(row, "button", "local-ai-translate-history-item");
        button.type = "button";
        button.dataset.id = String(item.id);
        append(button, "span", "local-ai-translate-preview", item.preview.trim() || "查看原文");
        append(button, "span", "local-ai-translate-history-meta", item.description);
        button.onclick = () => onSelect(item.id);
      }
      markSelected(selectedId);
    },
    setLoading(loading: boolean) { refreshButton.disabled = moreButton.disabled = loading; },
    setHasMore(hasMore: boolean) { moreButton.hidden = !hasMore; },
    setStatus(message: string) { status.textContent = message; }
  };
}
