import "./html-files.css";

export function mountHtmlSourceEditor(parent: HTMLElement, source: string, onChange: (source: string) => void): void {
  const editor = parent.ownerDocument.createElement("textarea");
  editor.className = "local-html-files-source";
  editor.setAttribute("aria-label", "HTML 源码");
  editor.spellcheck = false;
  editor.setAttribute("autocapitalize", "off");
  editor.wrap = "off";
  editor.value = source;
  const lineEnding = source.match(/\r\n|\n|\r/)?.[0] ?? "\n";
  let previousValue = editor.value;
  editor.oninput = () => {
    if (editor.value === previousValue) return;
    previousValue = editor.value;
    onChange(previousValue.replace(/\n/g, lineEnding));
  };
  parent.append(editor);
}

export function mountCreateHtmlForm(parent: HTMLElement, create: (name: string) => Promise<void>,
  onError: (error: unknown) => void): void {
  const document = parent.ownerDocument;
  const heading = document.createElement("h2");
  heading.textContent = "新建 HTML 文件";
  const form = document.createElement("form");
  const label = document.createElement("label");
  label.textContent = "文件名 ";
  const input = document.createElement("input");
  input.type = "text";
  input.placeholder = "示例.html";
  input.required = true;
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "创建";
  submit.className = "mod-cta";
  label.append(input);
  form.append(label, submit);
  parent.append(heading, form);
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      await create(input.value);
    } catch (error) {
      onError(error);
      submit.disabled = false;
    }
  };
  input.focus();
}
