import "./tree.css";

type Icon = "folder-open" | "folder" | "file-text";
type Entry = {
  path: string;
  parentPath: string;
  label: string;
  depth: number;
  expanded?: boolean;
  activate: () => void;
  showMenu?: (event: MouseEvent) => void;
};

type TreeOptions = {
  renderIcon: (element: HTMLElement, icon: Icon) => void;
  onMove: (source: string, target: string, after: boolean) => void;
};

function append<Tag extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: Tag, className?: string) {
  const element = parent.ownerDocument.createElement(tag);
  if (className) element.className = className;
  parent.append(element);
  return element;
}

export function mountManualSortTree(panel: HTMLElement, { renderIcon, onMove }: TreeOptions) {
  let mark: HTMLButtonElement | null = null;
  let dragged: Entry | null = null;
  panel.classList.add("mst-panel");

  function clearMark() {
    mark?.classList.remove("mst-before", "mst-after");
    mark = null;
  }

  function render(entries: readonly Entry[]) {
    clearMark();
    dragged = null;
    const scrollTop = panel.scrollTop;
    panel.replaceChildren();
    append(panel, "div", "mst-hint").textContent = "拖动同级项目排序 · 不移动文件";
    for (const entry of entries) {
      const row = append(panel, "button", "mst-row");
      row.type = "button";
      row.title = entry.path;
      row.style.setProperty("--mst-depth", String(entry.depth));
      row.draggable = true;
      if (entry.expanded !== undefined) row.setAttribute("aria-expanded", String(entry.expanded));
      const icon = append(row, "span");
      icon.setAttribute("aria-hidden", "true");
      renderIcon(icon, entry.expanded === undefined ? "file-text" : entry.expanded ? "folder-open" : "folder");
      append(row, "span").textContent = entry.label;
      row.onclick = entry.activate;
      const showMenu = entry.showMenu;
      if (showMenu) {
        row.oncontextmenu = event => {
          event.preventDefault();
          showMenu(event);
        };
      }
      row.ondragstart = event => {
        if (!event.dataTransfer) return;
        dragged = entry;
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("application/x-manual-sort-tree", entry.path);
      };
      const validTarget = () => dragged && dragged.path !== entry.path && dragged.parentPath === entry.parentPath;
      const after = (event: DragEvent) => event.clientY >= row.getBoundingClientRect().top + row.offsetHeight / 2;
      row.ondragover = event => {
        if (!validTarget() || !event.dataTransfer) return;
        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";
        clearMark();
        mark = row;
        row.classList.add(after(event) ? "mst-after" : "mst-before");
      };
      row.ondragleave = event => {
        if (mark === row && !row.contains(event.relatedTarget as Node | null)) clearMark();
      };
      row.ondrop = event => {
        if (!dragged || !validTarget()) return;
        event.preventDefault();
        event.stopPropagation();
        const source = dragged.path;
        dragged = null;
        clearMark();
        onMove(source, entry.path, after(event));
      };
      row.ondragend = () => {
        dragged = null;
        clearMark();
      };
    }
    if (!entries.length) append(panel, "div", "mst-hint").textContent = "笔记库暂无文件";
    panel.scrollTop = scrollTop;
  }

  return { render };
}
