import "./ime-practice.css";
import { createDeckProgressRing, type DeckProgress } from "./progress";
import { createTypingSpeed } from "./typing-speed";

export { createDeckProgressRing, type DeckProgress } from "./progress";
export type { TypingSpeedState } from "./typing-speed";

type PracticeWord = { text: string; language: string };
export type ImeHint = {
  message?: string;
  sections?: readonly { label: string; text: string }[];
  loading?: boolean;
};

export type ImePracticeState = (
  | PracticeWord & {
    kind: "question";
    turn: number;
    previous: readonly PracticeWord[];
    upcoming: readonly PracticeWord[];
    canSkip: boolean;
    note?: string;
    busy: boolean;
    feedback: string;
    hint?: ImeHint;
    autoSpeak?: boolean;
  }
  | { kind: "message"; text: string; error?: boolean }
) & { progress?: DeckProgress };

type ImePracticeActions = {
  onSubmit: (value: string, correctedBeforeSubmit: boolean) => void;
  onHint: () => void;
  onSkip: () => void;
  onDeleteWord?: () => void;
  onSpeak?: () => void;
  onToggleAutoSpeak?: () => void;
};

const ideographicSpace = "\u3000";

export function mountImePractice(root: HTMLElement, actions: ImePracticeActions) {
  const doc = root.ownerDocument;
  const panel = doc.createElement("section");
  panel.className = "language-learning-practice";
  panel.setAttribute("aria-label", "看词打读音");
  root.append(panel);

  const header = doc.createElement("header");
  header.className = "language-learning-header";
  const title = doc.createElement("h1");
  title.textContent = "看词打读音";
  header.append(title);
  const layout = doc.createElement("div");
  layout.className = "language-learning-layout";
  const stage = doc.createElement("div");
  stage.className = "language-learning-stage";
  const statistics = doc.createElement("aside");
  statistics.className = "language-learning-statistics";
  statistics.setAttribute("aria-label", "练习统计");

  const progress = doc.createElement("section");
  progress.className = "language-learning-progress";
  const progressHeading = doc.createElement("h2");
  progressHeading.textContent = "复习进度";
  const progressOverview = doc.createElement("div");
  progressOverview.className = "language-learning-progress-overview";
  const progressRing = createDeckProgressRing(doc);
  progressRing.element.setAttribute("aria-hidden", "true");
  const progressMetrics = doc.createElement("div");
  progressMetrics.className = "language-learning-progress-metrics";
  const progressValues = [["已练", "coverage"], ["稳定记忆", "memory"], ["今日复习", "today"]].map(([label, kind]) => {
    const row = doc.createElement("div");
    row.className = `is-${kind}`;
    const value = doc.createElement("strong");
    row.append(label, value);
    progressMetrics.append(row);
    return value;
  });
  const reviewCounts = doc.createElement("p");
  reviewCounts.className = "language-learning-review-counts";
  progressOverview.append(progressRing.element, progressMetrics);
  progress.append(progressHeading, progressOverview, reviewCounts);

  const question = doc.createElement("section");
  question.className = "language-learning-question";
  const questionHeader = doc.createElement("div");
  questionHeader.className = "language-learning-question-header";
  const questionTitle = doc.createElement("h2");
  questionTitle.textContent = "当前词语";
  const speechControls = doc.createElement("div");
  speechControls.className = "language-learning-speech";
  const play = doc.createElement("button");
  play.type = "button";
  play.className = "language-learning-play";
  play.textContent = "播放读音";
  play.hidden = !actions.onSpeak;
  const autoSpeak = doc.createElement("button");
  autoSpeak.type = "button";
  autoSpeak.className = "language-learning-auto-speak";
  autoSpeak.textContent = "自动朗读";
  autoSpeak.title = "连续答错并出现提示时自动朗读";
  autoSpeak.hidden = !actions.onToggleAutoSpeak;
  speechControls.append(play, autoSpeak);
  questionHeader.append(questionTitle, speechControls);

  const prompt = doc.createElement("div");
  prompt.className = "language-learning-prompt";
  const strip = doc.createElement("div");
  strip.className = "language-learning-strip";
  strip.dir = "ltr";
  const slots = ["past", "past", "current", "next", "next"].map(position => {
    const slot = doc.createElement("div");
    slot.className = `language-learning-word is-${position}`;
    if (position !== "current") slot.setAttribute("aria-hidden", "true");
    const text = doc.createElement("span");
    text.dir = "auto";
    slot.append(text);
    strip.append(slot);
    return text;
  });
  const note = doc.createElement("p");
  note.className = "language-learning-note";
  prompt.append(strip, note);
  const fallbackAudio = doc.createElement("div");
  fallbackAudio.className = "language-learning-fallback-audio";
  const entry = doc.createElement("div");
  entry.className = "language-learning-entry";
  const editor = doc.createElement("div");
  editor.className = "language-learning-editor";
  editor.contentEditable = "plaintext-only";
  editor.dir = "auto";
  editor.setAttribute("role", "textbox");
  editor.setAttribute("aria-label", "用输入法打出原词");
  editor.setAttribute("aria-multiline", "false");
  editor.setAttribute("aria-keyshortcuts", "Enter Space");
  editor.setAttribute("autocapitalize", "off");
  editor.setAttribute("autocorrect", "off");
  editor.enterKeyHint = "done";
  editor.spellcheck = false;
  const placeholder = doc.createElement("span");
  placeholder.className = "language-learning-placeholder";
  placeholder.textContent = "输入原词";
  placeholder.setAttribute("aria-hidden", "true");
  entry.append(editor, placeholder);
  const controls = doc.createElement("div");
  controls.className = "language-learning-controls";
  const secondaryActions = doc.createElement("div");
  secondaryActions.className = "language-learning-secondary-actions";
  const inputFooter = doc.createElement("div");
  const shortcuts = doc.createElement("span");
  shortcuts.className = "language-learning-shortcuts";
  shortcuts.setAttribute("aria-label", "空格或回车提交");
  for (const key of ["空格", "Enter"]) {
    const keycap = doc.createElement("kbd");
    keycap.textContent = key;
    shortcuts.append(keycap);
  }
  shortcuts.append("提交");
  const hint = doc.createElement("button");
  const skip = doc.createElement("button");
  const deleteWord = doc.createElement("button");
  deleteWord.className = "language-learning-delete-word";
  deleteWord.hidden = !actions.onDeleteWord;
  for (const [button, label] of [[hint, "怎么打"], [skip, "跳过"], [deleteWord, "删除此词"]] as const) {
    button.type = "button";
    button.textContent = label;
  }
  secondaryActions.append(hint, skip, deleteWord);
  controls.append(shortcuts, secondaryActions);
  const feedback = doc.createElement("p");
  feedback.className = "language-learning-feedback";
  feedback.setAttribute("role", "status");
  inputFooter.append(controls, feedback);
  const help = doc.createElement("div");
  help.className = "language-learning-hint";
  help.setAttribute("aria-live", "polite");
  const helpMessage = doc.createElement("p");
  const helpSections = doc.createElement("dl");
  help.append(helpMessage, helpSections);
  question.append(questionHeader, prompt, entry, inputFooter, fallbackAudio, help);
  const message = doc.createElement("p");
  message.className = "language-learning-message";
  const speed = createTypingSpeed(doc);
  statistics.hidden = true;
  statistics.append(progress, speed.element);
  stage.append(question, message);
  layout.append(stage, statistics);
  panel.append(header, layout);

  let composing = false;
  let committedValue = "";
  let correctedBeforeSubmit = false;
  let turn: number | undefined;
  let wordSeparators = 0;
  let literalSpace = false;
  let readOnly = false;
  let renderedHint: ImeHint | undefined;
  const readValue = () => editor.textContent ?? "";
  const updatePlaceholder = () => { placeholder.hidden = Boolean(readValue()); };
  const trackCommittedEdit = (value = readValue()) => {
    if (!value.startsWith(committedValue)) correctedBeforeSubmit = true;
    committedValue = value;
  };
  const submitInput = (allowEmpty: boolean) => {
    const value = readValue();
    if (turn === undefined || composing || (value.trim() ? readOnly : !allowEmpty)) return;
    trackCommittedEdit(value);
    actions.onSubmit(value, correctedBeforeSubmit);
  };
  const atEnd = () => {
    const selection = doc.getSelection();
    if (!selection?.isCollapsed || !selection.focusNode || !editor.contains(selection.focusNode)) return false;
    const tail = doc.createRange();
    tail.selectNodeContents(editor);
    tail.setStart(selection.focusNode, selection.focusOffset);
    return tail.toString() === "";
  };
  const mayFinishWithSpace = (value: string) => (value.trim().match(/\s+/gu)?.length ?? 0) >= wordSeparators;
  const submitCommittedSpace = (data: string | null) => {
    const entered = readValue();
    if ((data !== " " && data !== ideographicSpace) || literalSpace || readOnly || !atEnd() || !entered.endsWith(data)) return false;
    const value = entered.slice(0, -1);
    if (!value.trim() || !mayFinishWithSpace(value)) return false;
    editor.textContent = value;
    doc.getSelection()?.collapse(editor, editor.childNodes.length);
    submitInput(false);
    return true;
  };
  editor.addEventListener("compositionstart", () => { composing = true; });
  editor.addEventListener("compositionend", event => {
    composing = false;
    updatePlaceholder();
    if (!submitCommittedSpace(event.data) && event.data !== "") trackCommittedEdit();
  });
  editor.addEventListener("input", event => {
    const { data, inputType, isComposing } = event as InputEvent;
    updatePlaceholder();
    if (composing || isComposing) return;
    if (inputType !== "insertText" || !submitCommittedSpace(data)) trackCommittedEdit();
    literalSpace = false;
  });
  editor.addEventListener("beforeinput", event => {
    const { inputType, isComposing } = event as InputEvent;
    if (inputType === "insertParagraph" || inputType === "insertLineBreak") {
      event.preventDefault();
      if (!isComposing) submitInput(true);
      return;
    }
    if (readOnly) {
      event.preventDefault();
      return;
    }
    if ((composing || isComposing) && (inputType === "deleteContentBackward" || inputType === "deleteContentForward")) {
      correctedBeforeSubmit = true;
    }
  });
  editor.addEventListener("paste", event => {
    const text = event.clipboardData?.getData("text/plain") ?? "";
    if (!readOnly && !/[\r\n]/.test(text)) return;
    event.preventDefault();
    if (readOnly) return;
    const selection = doc.getSelection();
    if (!selection?.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (!editor.contains(range.commonAncestorContainer)) return;
    const pasted = doc.createTextNode(text.replace(/[\r\n]+/g, " "));
    range.deleteContents();
    range.insertNode(pasted);
    selection.collapse(pasted, pasted.length);
    updatePlaceholder();
    trackCommittedEdit();
  });
  editor.addEventListener("drop", event => {
    if (readOnly || /[\r\n]/.test(event.dataTransfer?.getData("text/plain") ?? "")) event.preventDefault();
  });
  editor.addEventListener("keydown", event => {
    const space = event.key === " " || event.key === ideographicSpace || event.key === "Spacebar" || event.code === "Space";
    if (space) literalSpace = event.shiftKey;
    if (composing || event.isComposing || event.keyCode === 229) {
      if (["Backspace", "Delete"].includes(event.code || event.key)) correctedBeforeSubmit = true;
      return;
    }
    if ((!space && event.key !== "Enter") ||
      event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (space && (literalSpace || !atEnd() || !mayFinishWithSpace(readValue()))) return;
    event.preventDefault();
    if (!event.repeat) submitInput(!space);
  });
  hint.onclick = actions.onHint;
  skip.onclick = actions.onSkip;
  deleteWord.onclick = actions.onDeleteWord ?? null;
  play.onclick = actions.onSpeak ?? null;
  autoSpeak.onclick = actions.onToggleAutoSpeak ?? null;
  const updateStatistics = () => {
    statistics.hidden = progress.hidden && speed.element.hidden;
    layout.classList.toggle("has-statistics", !statistics.hidden);
  };

  const renderHint = (nextHint?: ImeHint) => {
    hint.disabled = readOnly || Boolean(nextHint);
    if (renderedHint === nextHint) return;
    const sections = nextHint?.sections ?? [];
    const addedLabels = sections.length !== (renderedHint?.sections?.length ?? 0) ||
      sections.some((section, index) => section.label !== renderedHint?.sections?.[index]?.label);
    renderedHint = nextHint;
    help.hidden = !nextHint;
    helpMessage.hidden = !nextHint?.message;
    helpMessage.textContent = nextHint?.message ?? "";
    help.setAttribute("aria-busy", String(Boolean(nextHint?.loading)));
    if (addedLabels) {
      helpSections.replaceChildren();
      for (const { label } of sections) {
        const term = doc.createElement("dt");
        term.textContent = label;
        helpSections.append(term, doc.createElement("dd"));
      }
    }
    for (const [index, { text }] of sections.entries()) {
      const description = helpSections.children[index * 2 + 1];
      if (description.textContent !== text) description.textContent = text;
    }
    helpSections.hidden = !sections.length;
  };
  help.hidden = true;

  return {
    render(state: ImePracticeState) {
      progress.hidden = !state.progress;
      updateStatistics();
      if (state.progress) {
        progressRing.render(state.progress);
        const { practiced, stable, total, dailyTotal, dailyCompleted, needsPractice } = state.progress;
        progressValues[0].textContent = `${practiced} / ${total}`;
        progressValues[1].textContent = `${stable} / ${total}`;
        progressValues[2].textContent = dailyTotal ? `${dailyCompleted} / ${dailyTotal}` : "—";
        reviewCounts.textContent = `今日待复习 ${dailyTotal - dailyCompleted} 题 · 需补练 ${needsPractice} 题`;
      }
      question.hidden = state.kind !== "question";
      message.hidden = state.kind !== "message";
      if (state.kind === "message") {
        message.setAttribute("role", state.error ? "alert" : "status");
        message.textContent = state.text;
        turn = undefined;
        return;
      }
      autoSpeak.setAttribute("aria-pressed", String(state.autoSpeak === true));
      editor.lang = state.language;
      wordSeparators = state.text.match(/\s+/gu)?.length ?? 0;
      const words = [state.previous.at(-2), state.previous.at(-1), state, state.upcoming[0], state.upcoming[1]];
      for (const [index, text] of slots.entries()) {
        const word = words[index];
        text.lang = word?.language ?? "";
        text.textContent = word?.text ?? "";
      }
      note.hidden = !state.note;
      note.textContent = state.note ?? "";
      readOnly = state.busy;
      editor.setAttribute("aria-readonly", String(readOnly));
      skip.disabled = state.busy || !state.canSkip;
      deleteWord.disabled = state.busy;
      feedback.textContent = state.feedback;
      feedback.classList.toggle("has-feedback", Boolean(state.feedback));
      renderHint(state.hint);
      if (turn !== state.turn) {
        turn = state.turn;
        composing = false;
        committedValue = "";
        correctedBeforeSubmit = false;
        literalSpace = false;
        editor.textContent = "";
        updatePlaceholder();
        editor.focus();
        doc.getSelection()?.collapse(editor, 0);
      }
    },
    renderHint,
    renderSpeed(state?: Parameters<typeof speed.render>[0]) {
      speed.render(state);
      updateStatistics();
    },
    showAudio(audio: HTMLAudioElement) { fallbackAudio.append(audio); },
    destroy() {
      speed.destroy();
      panel.remove();
    },
  };
}
