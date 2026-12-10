import "./ime-practice.css";
import { createDeckProgressRing, deckProgressLabels, type DeckProgress } from "./progress";

export { createDeckProgressRing, type DeckProgress } from "./progress";

type PracticeWord = { text: string; language: string };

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
    hint?: { text: string; loading?: boolean };
  }
  | { kind: "message"; text: string; error?: boolean }
) & { progress?: DeckProgress };

type ImePracticeActions = {
  onSubmit: (value: string, correctedBeforeSubmit: boolean) => void;
  onHint: () => void;
  onSkip: () => void;
};

export function mountImePractice(root: HTMLElement, actions: ImePracticeActions) {
  const doc = root.ownerDocument;
  const panel = doc.createElement("section");
  panel.className = "language-learning-practice";
  panel.setAttribute("aria-label", "看词打读音");
  root.append(panel);

  const progress = doc.createElement("div");
  progress.className = "language-learning-progress";
  const progressRing = createDeckProgressRing(doc);
  progressRing.element.setAttribute("aria-hidden", "true");
  const progressText = doc.createElement("div");
  const progressMetrics = doc.createElement("div");
  progressMetrics.className = "language-learning-progress-metrics";
  const progressLabels = ["coverage", "memory", "today"].map(kind => {
    const label = doc.createElement("span");
    label.className = `is-${kind}`;
    progressMetrics.append(label);
    return label;
  });
  const reviewCounts = doc.createElement("div");
  reviewCounts.className = "language-learning-review-counts";
  progressText.append(progressMetrics, reviewCounts);
  progress.append(progressRing.element, progressText);

  const question = doc.createElement("div");
  question.className = "language-learning-question";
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
  const input = doc.createElement("input");
  input.type = "text";
  input.setAttribute("aria-label", "用输入法打出原词");
  input.setAttribute("aria-keyshortcuts", "Enter Space");
  input.placeholder = "空格或回车提交";
  input.autocomplete = "off";
  input.setAttribute("autocapitalize", "off");
  input.spellcheck = false;
  const controls = doc.createElement("div");
  controls.className = "language-learning-controls";
  const submit = doc.createElement("button");
  const hint = doc.createElement("button");
  const skip = doc.createElement("button");
  for (const [button, label] of [[submit, "提交"], [hint, "怎么打"], [skip, "跳过"]] as const) {
    button.type = "button";
    button.textContent = label;
    controls.append(button);
  }
  submit.className = "mod-cta";
  const feedback = doc.createElement("p");
  feedback.setAttribute("role", "status");
  const help = doc.createElement("p");
  help.className = "language-learning-hint";
  help.setAttribute("aria-live", "polite");
  question.append(strip, input, note, controls, feedback, help);
  const message = doc.createElement("p");
  panel.append(progress, question, message);

  let composing = false;
  let committedValue = "";
  let correctedBeforeSubmit = false;
  let turn: number | undefined;
  let wordSeparators = 0;
  const trackCommittedEdit = () => {
    const value = input.value;
    if (!value.startsWith(committedValue)) correctedBeforeSubmit = true;
    committedValue = value;
  };
  const submitInput = () => {
    if (!input.value.trim() || composing || submit.disabled) return;
    trackCommittedEdit();
    actions.onSubmit(input.value, correctedBeforeSubmit);
  };
  input.addEventListener("compositionstart", () => { composing = true; });
  input.addEventListener("compositionend", event => {
    composing = false;
    if (event.data !== "") trackCommittedEdit();
  });
  input.addEventListener("input", event => {
    if (!composing && !(event as InputEvent).isComposing) trackCommittedEdit();
  });
  input.addEventListener("beforeinput", event => {
    const { inputType, isComposing } = event as InputEvent;
    if ((composing || isComposing) && (inputType === "deleteContentBackward" || inputType === "deleteContentForward")) {
      correctedBeforeSubmit = true;
    }
  });
  input.addEventListener("keydown", event => {
    if (composing || event.isComposing || event.keyCode === 229) {
      if (["Backspace", "Delete"].includes(event.code || event.key)) correctedBeforeSubmit = true;
      return;
    }
    const space = event.key === " ";
    if ((!space && event.key !== "Enter") ||
      event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (space && (event.shiftKey || input.selectionStart !== input.value.length || input.selectionEnd !== input.value.length ||
      (input.value.trim().match(/\s+/gu)?.length ?? 0) < wordSeparators)) return;
    event.preventDefault();
    if (!event.repeat) submitInput();
  });
  submit.onclick = submitInput;
  hint.onclick = actions.onHint;
  skip.onclick = actions.onSkip;

  return {
    render(state: ImePracticeState) {
      progress.hidden = !state.progress;
      if (state.progress) {
        progressRing.render(state.progress);
        const labels = deckProgressLabels(state.progress);
        for (const [index, label] of progressLabels.entries()) label.textContent = labels[index];
        const { dailyTotal, dailyCompleted, needsPractice } = state.progress;
        progressLabels[2].classList.toggle("is-inactive", dailyTotal === 0);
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
      help.hidden = !state.hint;
      help.textContent = state.hint?.text ?? "";
      help.setAttribute("aria-busy", String(Boolean(state.hint?.loading)));
      if (turn !== state.turn) {
        turn = state.turn;
        composing = false;
        committedValue = "";
        correctedBeforeSubmit = false;
        input.value = "";
        input.focus();
      }
    },
    destroy() { panel.remove(); },
  };
}
