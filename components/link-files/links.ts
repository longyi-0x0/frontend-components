import "./links.css";

type LinkDraft = { title?: string; url?: string };
type LinkItem = { title: string; url: string };
type OpenLink = (url: string) => void;

export function appendLinkList(root: HTMLElement, links: readonly LinkItem[], openLink: OpenLink, treeRows = false) {
  const document = root.ownerDocument;
  for (const link of links) {
    const element = document.createElement("a");
    element.setAttribute("href", link.url);
    if (treeRows) {
      element.className = "local-link-child tree-item-self nav-file-title is-clickable";
      const label = document.createElement("span");
      label.className = "tree-item-inner nav-file-title-content";
      label.textContent = link.title;
      element.append(label);
      root.append(element);
    } else {
      element.textContent = link.title;
      const row = document.createElement("div");
      row.append(element);
      root.append(row);
    }
    element.target = "_blank";
    element.rel = "noopener noreferrer";
    element.title = link.url;
    element.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      openLink(link.url);
    });
  }
}

const linkGroupClasses = ["local-link-group", "nav-folder-title", "mod-collapsible"];

export function decorateLinkGroup(row: HTMLElement, links: readonly LinkItem[], open: boolean, openLink: OpenLink,
  drawDisclosure: (element: HTMLDivElement) => void) {
  const document = row.ownerDocument;
  row.classList.add(...linkGroupClasses);
  row.setAttribute("aria-expanded", String(open));
  const icon = document.createElement("div");
  icon.className = "tree-item-icon collapse-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.classList.toggle("is-collapsed", !open);
  drawDisclosure(icon);
  row.prepend(icon);
  let list: HTMLDivElement | undefined;
  if (open) {
    list = document.createElement("div");
    list.className = "local-link-children nav-folder-children tree-item-children";
    appendLinkList(list, links, openLink, true);
    row.after(list);
  }
  return { icon, list };
}

export function removeLinkGroup(row: HTMLElement, { icon, list }: ReturnType<typeof decorateLinkGroup>) {
  row.classList.remove(...linkGroupClasses);
  row.removeAttribute("aria-expanded");
  icon.remove();
  list?.remove();
}

export function mountLinkEditor(root: HTMLElement, {
  fileName, links, onSave, onError,
}: {
  fileName?: string;
  links: readonly LinkDraft[];
  onSave: (draft: { name: string; links: LinkItem[] }) => Promise<void>;
  onError: (error: unknown) => void;
}) {
  const document = root.ownerDocument;
  const heading = document.createElement("h2");
  heading.textContent = fileName ? "编辑 " + fileName : "新建链接文件";
  root.append(heading);
  let name: HTMLInputElement | undefined;
  if (!fileName) {
    const label = document.createElement("label");
    name = document.createElement("input");
    label.append("文件名 ", name);
    root.append(label);
  }

  const list = document.createElement("div");
  root.append(list);
  const rows = new Map<HTMLDivElement, { title: HTMLInputElement; url: HTMLInputElement }>();

  const makeButton = (label: string) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    return button;
  };
  const add = (link: LinkDraft = {}) => {
    const row = document.createElement("div");
    row.className = "local-link-edit-row";
    const title = document.createElement("input");
    title.placeholder = "显示名称（可选）";
    title.setAttribute("aria-label", "显示名称（可选）");
    title.value = link.title || "";
    const url = document.createElement("input");
    url.type = "url";
    url.placeholder = "https://example.com";
    url.setAttribute("aria-label", "网址");
    url.value = link.url || "";
    const remove = makeButton("移除");
    remove.onclick = () => {
      rows.delete(row);
      row.remove();
    };
    row.append(title, url, remove);
    list.append(row);
    rows.set(row, { title, url });
  };

  links.forEach(link => add(link));
  const addButton = makeButton("添加链接");
  addButton.onclick = () => add();
  const save = makeButton("保存");
  save.className = "mod-cta";
  save.onclick = async () => {
    save.disabled = true;
    try {
      await onSave({ name: name?.value ?? "", links: Array.from(rows.values(), row => ({ title: row.title.value, url: row.url.value })) });
    } catch (error) {
      onError(error);
    } finally {
      save.disabled = false;
    }
  };
  root.append(addButton, save);
}
