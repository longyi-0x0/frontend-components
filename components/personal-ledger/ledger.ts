import "./ledger.css";

export { mountLedgerSnapshotChart } from "./snapshot-chart";
export type { LedgerSnapshotPoint } from "./snapshot-chart";

type TableCell = string | number | null | undefined | ((cell: HTMLTableCellElement) => void);
type LedgerTag = { name: string; tone: string; icon?: string | null };
type NavigationItem = { id: string; label: string; icon: string };
type RenderIcon = (target: HTMLElement, icon: string) => void;
type FormOptions = {
  label: string;
  populate: (form: HTMLFormElement) => () => Promise<unknown>;
  onCancel: () => void;
  onSave: () => void;
  onError: (error: unknown) => string;
};

export function mountLedgerForm(parent: HTMLElement, { label, populate, onCancel, onSave, onError }: FormOptions): void {
  const document = parent.ownerDocument;
  const form = document.createElement("form");
  form.className = "personal-ledger-form";
  parent.append(form);
  const save = populate(form);
  const status = document.createElement("p");
  status.className = "personal-ledger-error";
  status.setAttribute("role", "alert");
  const controls = document.createElement("div");
  controls.className = "personal-ledger-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "取消";
  cancel.onclick = onCancel;
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "mod-cta";
  submit.textContent = label;
  controls.append(cancel, submit);
  form.append(status, controls);
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    status.textContent = "";
    submit.disabled = true;
    try {
      await save();
    } catch (error) {
      status.textContent = onError(error);
      submit.disabled = false;
      return;
    }
    onSave();
  };
}

export function mountLedgerTable(parent: HTMLElement, headings: readonly string[],
  rows: readonly (readonly TableCell[])[]): void {
  const document = parent.ownerDocument;
  const wrapper = document.createElement("div");
  wrapper.className = "personal-ledger-table";
  const table = document.createElement("table");
  wrapper.append(table);
  parent.append(wrapper);

  const header = table.createTHead().insertRow();
  for (const heading of headings) {
    const cell = document.createElement("th");
    cell.textContent = heading;
    cell.scope = "col";
    header.append(cell);
  }
  const body = table.createTBody();
  for (const row of rows) {
    const element = body.insertRow();
    for (const value of row) {
      const cell = element.insertCell();
      if (typeof value === "function") value(cell);
      else cell.textContent = value == null ? "" : String(value);
    }
  }
}

export function mountLedgerTag(parent: HTMLElement, tag: LedgerTag, renderIcon: RenderIcon): void {
  const document = parent.ownerDocument;
  const mark = document.createElement("span");
  mark.className = "personal-ledger-tag";
  mark.dataset.tone = tag.tone;
  const iconSlot = document.createElement("span");
  iconSlot.setAttribute("aria-hidden", "true");
  const label = document.createElement("span");
  label.textContent = tag.name;
  mark.append(iconSlot, label);
  parent.append(mark);
  renderIcon(iconSlot, tag.icon ?? "tag");
}

export function mountLedgerNavigation(parent: HTMLElement, items: readonly NavigationItem[],
  onSelect: (section: string) => void, renderIcon: RenderIcon): (section: string) => void {
  const document = parent.ownerDocument;
  const nav = document.createElement("nav");
  nav.className = "personal-ledger-nav";
  nav.setAttribute("aria-label", "账本");
  parent.append(nav);
  const buttons = new Map<string, HTMLButtonElement>();
  for (const { id, icon, label } of items) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.section = id;
    const iconSlot = document.createElement("span");
    iconSlot.setAttribute("aria-hidden", "true");
    const text = document.createElement("span");
    text.textContent = label;
    button.append(iconSlot, text);
    nav.append(button);
    renderIcon(iconSlot, icon);
    buttons.set(id, button);
    button.addEventListener("click", () => onSelect(id));
  }
  return selected => {
    for (const [id, button] of buttons) {
      if (id === selected) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
  };
}
