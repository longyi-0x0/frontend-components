import "./tree.css";

type Icon = "file" | "chevron-down" | "chevron-right" | "eye";

type Entry = {
  path: string;
  label: string;
} & ({
  kind: "file";
  open: () => void;
} | {
  kind: "folder";
  children: () => readonly Entry[];
  restore?: () => void;
});

type TreeOptions = {
  isExpanded: (path: string) => boolean;
  toggle: (path: string) => void;
  renderIcon: (element: HTMLElement, icon: Icon) => void;
  onRestoreMenu?: (event: MouseEvent, restore: () => void) => void;
};

function append<Tag extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: Tag, className?: string) {
  const element = parent.ownerDocument.createElement(tag);
  if (className) element.className = className;
  parent.append(element);
  return element;
}

export function renderHiddenFolders(panel: HTMLElement, roots: readonly Entry[], options: TreeOptions) {
  const scrollTop = panel.scrollTop;
  panel.classList.add("local-hidden-folders-panel");
  panel.replaceChildren();
  if (!roots.length) {
    append(panel, "div", "local-hidden-folders-empty").textContent = "在文件列表中右键点击文件夹，选择「隐藏文件夹」。";
    return;
  }

  const list = append(panel, "ul", "local-hidden-folders-list");
  list.setAttribute("aria-label", "隐藏文件夹");
  for (const entry of roots) renderEntry(list, entry);
  panel.scrollTop = scrollTop;

  function renderEntry(parent: HTMLElement, entry: Entry) {
    const item = append(parent, "li");
    const row = append(item, "div", "local-hidden-folders-row");
    const button = append(row, "button", "local-hidden-folders-entry");
    button.type = "button";
    button.title = entry.path;
    const icon = append(button, "span", "local-hidden-folders-icon");
    icon.setAttribute("aria-hidden", "true");
    append(button, "span", "local-hidden-folders-label").textContent = entry.label;

    if (entry.kind === "file") {
      options.renderIcon(icon, "file");
      button.onclick = entry.open;
      return;
    }

    const childEntries = entry.children;
    const children = append(item, "ul", "local-hidden-folders-list");
    function renderBranch() {
      const expanded = options.isExpanded(entry.path);
      button.setAttribute("aria-expanded", String(expanded));
      options.renderIcon(icon, expanded ? "chevron-down" : "chevron-right");
      children.hidden = !expanded;
      children.replaceChildren();
      if (expanded) for (const child of childEntries()) renderEntry(children, child);
    }
    button.onclick = () => {
      options.toggle(entry.path);
      renderBranch();
    };
    renderBranch();

    const restore = entry.restore;
    if (!restore) return;
    const action = append(row, "button", "local-hidden-folders-restore");
    const title = `在文件列表中显示「${entry.path}」`;
    action.type = "button";
    action.title = title;
    action.setAttribute("aria-label", title);
    options.renderIcon(action, "eye");
    action.onclick = restore;

    const onRestoreMenu = options.onRestoreMenu;
    if (onRestoreMenu) {
      row.oncontextmenu = event => {
        event.preventDefault();
        onRestoreMenu(event, restore);
      };
    }
  }
}
