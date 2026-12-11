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
  const input = doc.createElement("input");
  input.type = "text";
  input.setAttribute("aria-label", "用输入法打出原词");
  input.setAttribute("aria-keyshortcuts", "Enter Space");
  input.placeholder = "输入原词";
  input.autocomplete = "off";
  input.setAttribute("autocapitalize", "off");
  input.spellcheck = false;
  const controls = doc.createElement("div");
  controls.className = "language-learning-controls";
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
  const submit = doc.createElement("button");
  const hint = doc.createElement("button");
  const skip = doc.createElement("button");
  for (const [button, label] of [[submit, "提交"], [hint, "怎么打"], [skip, "跳过"]] as const) {
    button.type = "button";
    button.textContent = label;
  }
  submit.className = "mod-cta language-learning-submit";
  entry.append(input, submit);
  controls.append(hint, skip, shortcuts);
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
  question.append(questionHeader, prompt, fallbackAudio, entry, inputFooter, help);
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
  let renderedHint: ImeHint | undefined;
  const trackCommittedEdit = () => {
    const value = input.value;
    if (!value.startsWith(committedValue)) correctedBeforeSubmit = true;
    committedValue = value;
  };
  const submitInput = (allowEmpty: boolean) => {
    const empty = !input.value.trim();
    if (turn === undefined || composing || (empty ? !allowEmpty : submit.disabled)) return;
    trackCommittedEdit();
    actions.onSubmit(input.value, correctedBeforeSubmit);
  };
  const atEnd = () => input.selectionStart === input.value.length && input.selectionEnd === input.value.length;
  const mayFinishWithSpace = (value: string) => (value.trim().match(/\s+/gu)?.length ?? 0) >= wordSeparators;
  const submitCommittedSpace = (data: string | null) => {
    if ((data !== " " && data !== ideographicSpace) || literalSpace || submit.disabled || !atEnd() || !input.value.endsWith(data)) return false;
    const value = input.value.slice(0, -1);
    if (!value.trim() || !mayFinishWithSpace(value)) return false;
    input.value = value;
    submitInput(false);
    return true;
  };
  input.addEventListener("compositionstart", () => { composing = true; });
  input.addEventListener("compositionend", event => {
    composing = false;
    if (!submitCommittedSpace(event.data) && event.data !== "") trackCommittedEdit();
  });
  input.addEventListener("input", event => {
    const { data, inputType, isComposing } = event as InputEvent;
    if (composing || isComposing) return;
    if (inputType !== "insertText" || !submitCommittedSpace(data)) trackCommittedEdit();
    literalSpace = false;
  });
  input.addEventListener("beforeinput", event => {
    const { inputType, isComposing } = event as InputEvent;
    if ((composing || isComposing) && (inputType === "deleteContentBackward" || inputType === "deleteContentForward")) {
      correctedBeforeSubmit = true;
    }
  });
  input.addEventListener("keydown", event => {
    const space = event.key === " " || event.key === ideographicSpace || event.key === "Spacebar" || event.code === "Space";
    if (space) literalSpace = event.shiftKey;
    if (composing || event.isComposing || event.keyCode === 229) {
      if (["Backspace", "Delete"].includes(event.code || event.key)) correctedBeforeSubmit = true;
      return;
    }
    if ((!space && event.key !== "Enter") ||
      event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (space && (literalSpace || !atEnd() || !mayFinishWithSpace(input.value))) return;
    event.preventDefault();
    if (!event.repeat) submitInput(!space);
  });
  submit.onclick = () => submitInput(true);
  hint.onclick = actions.onHint;
  skip.onclick = actions.onSkip;
  play.onclick = actions.onSpeak ?? null;
  autoSpeak.onclick = actions.onToggleAutoSpeak ?? null;
  const updateStatistics = () => {
    statistics.hidden = progress.hidden && speed.element.hidden;
    layout.classList.toggle("has-statistics", !statistics.hidden);
  };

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
      input.lang = state.language;
      wordSeparators = state.text.match(/\s+/gu)?.length ?? 0;
      const words = [state.previous.at(-2), state.previous.at(-1), state, state.upcoming[0], state.upcoming[1]];
      for (const [index, text] of slots.entries()) {
        const word = words[index];
        text.lang = word?.language ?? "";
        text.textContent = word?.text ?? "";
      }
      note.hidden = !state.note;
      note.textContent = state.note ?? "";
      input.readOnly = state.busy;
      submit.disabled = state.busy;
      skip.disabled = state.busy || !state.canSkip;
      hint.disabled = state.busy || Boolean(state.hint);
      feedback.textContent = state.feedback;
      feedback.classList.toggle("has-feedback", Boolean(state.feedback));
      help.hidden = !state.hint;
      if (renderedHint !== state.hint) {
        renderedHint = state.hint;
        helpMessage.hidden = !renderedHint?.message;
        helpMessage.textContent = renderedHint?.message ?? "";
        helpSections.replaceChildren();
        for (const { label, text } of renderedHint?.sections ?? []) {
          const term = doc.createElement("dt");
          term.textContent = label;
          const description = doc.createElement("dd");
          description.textContent = text;
          helpSections.append(term, description);
        }
        helpSections.hidden = !renderedHint?.sections?.length;
        help.setAttribute("aria-busy", String(Boolean(renderedHint?.loading)));
      }
      if (turn !== state.turn) {
        turn = state.turn;
        composing = false;
        committedValue = "";
        correctedBeforeSubmit = false;
        literalSpace = false;
        input.value = "";
        input.focus();
      }
    },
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
