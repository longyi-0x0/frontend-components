import "./panel.css";

type Operation = "chat" | "stream" | "image";

type PanelActions = {
  onModelChange: () => void;
  onRefresh: () => void;
  onSend: (operation: Operation) => void;
  onStop: () => void;
};

type PanelControls = {
  busy: boolean;
  ready: boolean;
  canStop: boolean;
  chat?: boolean;
  stream?: boolean;
  image?: boolean;
};

type ModelOption = { label: string; disabled?: boolean };

function append<Tag extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: Tag,
  className?: string
) {
  const element = parent.ownerDocument.createElement(tag);
  if (className) element.className = className;
  parent.append(element);
  return element;
}

function action(parent: HTMLElement, text: string, callback: () => void, className?: string) {
  const button = append(parent, "button", className);
  button.type = "button";
  button.textContent = text;
  button.onclick = callback;
  return button;
}

export function mountModoraTestPanel(
  container: HTMLElement,
  { onModelChange, onRefresh, onSend, onStop }: PanelActions
) {
  const element = append(container, "div", "modora-test-panel");
  append(element, "p").textContent = "仅发送下方输入的内容给模型供应商，不读取或保存笔记。";

  const picker = append(element, "div", "modora-test-row");
  const model = append(picker, "select");
  model.setAttribute("aria-label", "模型");
  model.onchange = onModelChange;
  const refreshButton = action(picker, "刷新模型", onRefresh);

  const prompt = append(element, "textarea");
  prompt.rows = 3;
  const actions = append(element, "div", "modora-test-row");
  const chatButton = action(actions, "普通回复", () => onSend("chat"));
  const streamButton = action(actions, "流式回复", () => onSend("stream"), "mod-cta");
  const imageButton = action(actions, "生成图片", () => onSend("image"), "mod-cta");
  const stopButton = action(actions, "停止", onStop);

  const status = append(element, "p");
  status.setAttribute("role", "status");
  const output = append(element, "pre", "modora-test-output");
  output.setAttribute("aria-label", "模型回复");
  const images = append(element, "div", "modora-test-images");
  images.setAttribute("aria-label", "生成的图片");
  images.hidden = true;

  return {
    element,
    get modelIndex() { return Number(model.value); },
    get prompt() { return prompt.value; },
    setModels(options: readonly ModelOption[], selectedIndex: number) {
      model.replaceChildren();
      for (const [index, option] of options.entries()) {
        const item = append(model, "option");
        item.textContent = option.label;
        item.value = String(index);
        item.disabled = Boolean(option.disabled);
      }
      model.value = String(selectedIndex);
    },
    updateControls({ busy, ready, canStop, chat, stream, image }: PanelControls) {
      const imageOnly = image && !chat;
      prompt.setAttribute("aria-label", imageOnly ? "生图提示词" : "测试消息");
      prompt.placeholder = imageOnly ? "例如，一只戴贝雷帽的水獭" : "例如，请用一句话介绍你自己。";
      refreshButton.disabled = busy;
      model.disabled = busy || !ready;
      chatButton.hidden = !chat;
      streamButton.hidden = !stream;
      imageButton.hidden = !image;
      chatButton.disabled = streamButton.disabled = imageButton.disabled = busy || !ready;
      stopButton.disabled = !canStop;
    },
    setStatus(text: string) { status.textContent = text; },
    resetOutput(image: boolean) {
      output.textContent = "";
      output.hidden = image;
      images.replaceChildren();
      images.hidden = true;
    },
    appendText(text: string) {
      output.append(text);
      output.scrollTop = output.scrollHeight;
    },
    completeText(text?: string | null) {
      if (text != null) output.textContent = text;
      return output.textContent;
    },
    setImages(sources: readonly string[]) {
      images.replaceChildren();
      images.hidden = sources.length === 0;
      for (const [index, source] of sources.entries()) {
        const preview = append(images, "img");
        preview.alt = `生成的图片 ${index + 1}`;
        preview.decoding = "async";
        preview.referrerPolicy = "no-referrer";
        preview.addEventListener("error", () => preview.replaceWith("图片预览加载失败。"), { once: true });
        preview.src = source;
      }
    }
  };
}
