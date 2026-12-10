import "./ime-practice.css";

export type ImePracticeState =
  | {
    kind: "question";
    turn: number;
    text: string;
    language: string;
    note?: string;
    busy: boolean;
    feedback: string;
    hint?: { text: string; loading?: boolean };
  }
  | { kind: "message"; text: string; error?: boolean };

type ImePracticeActions = {
  onSubmit: (value: string) => void;
  onHint: () => void;
  onSkip: () => void;
};

export function mountImePractice(root: HTMLElement, actions: ImePracticeActions) {
  const doc = root.ownerDocument;
  const panel = doc.createElement("section");
  panel.className = "language-learning-practice";
  panel.setAttribute("aria-label", "看词打读音");
  root.append(panel);

  const question = doc.createElement("div");
  question.className = "language-learning-question";
  const word = doc.createElement("div");
  word.className = "language-learning-word";
  const note = doc.createElement("p");
  const input = doc.createElement("input");
  input.type = "text";
  input.setAttribute("aria-label", "用输入法打出原词");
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
  question.append(word, note, input, controls, feedback, help);
  const message = doc.createElement("p");
  panel.append(question, message);

  let composing = false;
  let turn: number | undefined;
  const submitInput = () => {
    if (input.value.trim() && !composing && !submit.disabled) actions.onSubmit(input.value);
  };
  input.addEventListener("compositionstart", () => { composing = true; });
  input.addEventListener("compositionend", () => { composing = false; });
  input.addEventListener("keydown", event => {
    if (event.key !== "Enter" || composing || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (!event.repeat) submitInput();
  });
  submit.onclick = submitInput;
  hint.onclick = actions.onHint;
  skip.onclick = actions.onSkip;

  return {
    render(state: ImePracticeState) {
      question.hidden = state.kind !== "question";
      message.hidden = state.kind !== "message";
      if (state.kind === "message") {
        message.setAttribute("role", state.error ? "alert" : "status");
        message.textContent = state.text;
        turn = undefined;
        return;
      }
      word.lang = state.language;
      input.lang = state.language;
      word.textContent = state.text;
      note.hidden = !state.note;
      note.textContent = state.note ?? "";
      input.readOnly = state.busy;
      submit.disabled = state.busy;
      skip.disabled = state.busy;
      hint.disabled = state.busy || Boolean(state.hint);
      feedback.textContent = state.feedback;
      help.hidden = !state.hint;
      help.textContent = state.hint?.text ?? "";
      help.setAttribute("aria-busy", String(Boolean(state.hint?.loading)));
      if (turn !== state.turn) {
        turn = state.turn;
        composing = false;
        input.value = "";
        input.focus();
      }
    },
    destroy() { panel.remove(); },
  };
}
