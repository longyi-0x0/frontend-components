import "./outline.css";

export type ClewOutlineAppearance = {
  setIcon: (element: HTMLElement, name: string) => void;
  setTooltip: (element: HTMLElement, text: string) => void;
};

function append<K extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement, tag: K, className?: string, text?: string
): HTMLElementTagNameMap[K] {
  const element = parent.ownerDocument.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  parent.append(element);
  return element;
}

function button(parent: HTMLElement, className: string, text?: string) {
  const control = append(parent, "button", className, text);
  control.type = "button";
  return control;
}

export function createClewOutline(
  host: HTMLElement, { logo, onCreate, appearance }: { logo?: string; onCreate: () => void; appearance: ClewOutlineAppearance }
) {
  const panel = append(host, "div", "clew-course-list");
  const toolbar = append(panel, "div", "nav-header clew-course-list-toolbar");
  const brand = append(toolbar, "div", "clew-course-brand");
  if (logo) {
    const image = append(brand, "img");
    Object.assign(image, { src: logo, alt: "", width: 20, height: 20 });
  }
  append(brand, "span", undefined, "Clew");
  const actions = append(toolbar, "div", "nav-buttons-container");
  const create = button(actions, "clickable-icon");
  create.setAttribute("aria-label", "新建 Clew 课程");
  appearance.setIcon(create, "plus");
  appearance.setTooltip(create, "新建 Clew 课程");
  create.onclick = onCreate;

  const list = append(panel, "ul", "clew-course-list-items");
  list.setAttribute("aria-label", "Clew 课程");
  const empty = append(panel, "div", "clew-course-list-empty", "暂无课程");
  return {
    list,
    setEmpty(isEmpty: boolean) { empty.hidden = !isEmpty; }
  };
}

export function appendClewCourse(
  list: HTMLUListElement,
  { title, onOpen, onExpand, appearance }: {
    title: string; onOpen: () => void; onExpand: (open: boolean) => void; appearance: ClewOutlineAppearance;
  }
) {
  const wrapper = append(list, "li");
  const row = append(wrapper, "div", "clew-outline-row clew-outline-course");
  const toggle = button(row, "clew-outline-toggle");
  const label = button(row, "clew-outline-label");
  const children = append(wrapper, "ul", "clew-outline-branch");
  let name = title;

  function setExpanded(open: boolean) {
    children.hidden = !open;
    const description = `${open ? "折叠" : "展开"} ${name}`;
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", description);
    appearance.setTooltip(toggle, description);
    appearance.setIcon(toggle, open ? "chevron-down" : "chevron-right");
  }

  function setTitle(title: string) {
    name = title;
    label.textContent = title;
    appearance.setTooltip(label, title);
    setExpanded(!children.hidden);
  }

  children.hidden = true;
  setTitle(title);
  label.onclick = onOpen;
  toggle.onclick = () => {
    const open = children.hidden;
    setExpanded(open);
    onExpand(open);
  };
  return { wrapper, row, children, setTitle, setExpanded, setActive(active: boolean) { row.classList.toggle("is-active", active); } };
}

export function appendClewSection(
  list: HTMLUListElement,
  { title, complete, total, expanded, onExpand, appearance }: {
    title: string; complete: number; total: number; expanded: boolean;
    onExpand: (open: boolean) => void; appearance: ClewOutlineAppearance;
  }
) {
  const wrapper = append(list, "li");
  const row = button(wrapper, "clew-outline-row clew-outline-section");
  const icon = append(row, "span", "clew-outline-section-icon");
  icon.setAttribute("aria-hidden", "true");
  append(row, "span", "clew-outline-text", title);
  const count = `${complete}/${total}`;
  append(row, "span", "clew-outline-count", count);
  appearance.setTooltip(row, `${title} · 已完成 ${count} 个主题`);

  const children = append(wrapper, "ul", "clew-outline-branch");
  function setExpanded(open: boolean) {
    children.hidden = !open;
    row.setAttribute("aria-expanded", String(open));
    appearance.setIcon(icon, open ? "chevron-down" : "chevron-right");
  }
  row.onclick = () => {
    const open = children.hidden;
    setExpanded(open);
    onExpand(open);
  };
  setExpanded(expanded);
  return { children, setExpanded };
}

export function appendClewTopic(
  list: HTMLUListElement,
  { title, status, estimatedMinutes, onOpen, appearance }: {
    title: string; status: { state: string; label: string; icon: string }; estimatedMinutes: number;
    onOpen: () => void; appearance: ClewOutlineAppearance;
  }
) {
  const name = title.trim() || "未命名主题";
  const time = estimatedMinutes > 0 ? ` · 预计 ${estimatedMinutes} 分钟` : "";
  const tooltip = `${name} · ${status.label}${time}`;
  const row = button(append(list, "li"), "clew-outline-row clew-outline-topic");
  row.setAttribute("aria-label", tooltip);
  appearance.setTooltip(row, tooltip);
  const icon = append(row, "span", "clew-outline-status");
  icon.setAttribute("aria-hidden", "true");
  icon.dataset.state = status.state;
  appearance.setIcon(icon, status.icon);
  append(row, "span", "clew-outline-text", name);
  row.onclick = onOpen;
  return {
    button: row,
    setSelected(selected: boolean) {
      row.classList.toggle("is-selected", selected);
      if (selected) row.setAttribute("aria-current", "true");
      else row.removeAttribute("aria-current");
    }
  };
}

export function appendClewOutlineMessage(list: HTMLUListElement, message: string, announce = false) {
  const row = append(list, "li", "clew-course-list-empty", message);
  if (announce) row.setAttribute("role", "status");
  return row;
}
