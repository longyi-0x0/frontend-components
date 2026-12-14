import "./panel.css";

export type InboxFile = {
  id: string;
  name: string;
  size: number;
  device: string;
  uploadedAt: number;
};

export type InboxTransfer = {
  name: string;
  percent: number;
  queued?: boolean;
  error?: string;
  retry: () => void;
};

type Icon = "inbox" | "upload" | "download";
type Connection = "loading" | "online" | "offline";

type Options = {
  canDrop: boolean;
  renderIcon: (element: HTMLElement, icon: Icon) => void;
  onFiles: (files: File[], skippedFolders: boolean) => void;
  downloadUrl: (file: InboxFile) => string;
};

function append<Tag extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement, tag: Tag, className: string, label?: string
) {
  const element = parent.ownerDocument.createElement(tag);
  element.className = className;
  if (label !== undefined) element.textContent = label;
  parent.append(element);
  return element;
}

function fileSize(bytes: number) {
  if (bytes < 1000) return `${bytes} B`;
  const scale = bytes < 1_000_000 ? 1000 : 1_000_000;
  return `${(bytes / scale).toLocaleString("zh-CN", { maximumFractionDigits: 1 })} ${scale === 1000 ? "KB" : "MB"}`;
}

const timeFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "short", timeStyle: "short" });

export function mountFileInbox(panel: HTMLElement, options: Options) {
  const { canDrop, renderIcon, onFiles, downloadUrl } = options;
  const root = append(panel, "section", "fi-panel");
  const frame = append(root, "div", "fi-frame");
  const head = append(frame, "header", "fi-header");
  const brand = append(head, "span", "fi-brand");
  brand.setAttribute("aria-hidden", "true");
  renderIcon(brand, "inbox");
  const identity = append(head, "div", "fi-identity");
  append(identity, "h1", "fi-title", "文件中转站");
  if (canDrop) append(identity, "div", "fi-drag-help", "可将文件直接拖入此面板");
  const status = append(head, "span", "fi-status");
  status.setAttribute("role", "status");
  const picker = append(head, "input", "fi-picker");
  picker.type = "file";
  picker.multiple = true;
  picker.hidden = true;
  const choose = append(head, "button", "fi-action");
  choose.type = "button";
  renderIcon(append(choose, "span", "fi-icon"), "upload");
  append(choose, "span", "fi-action-text", "上传");
  choose.onclick = () => picker.click();
  picker.onchange = () => {
    const files = Array.from(picker.files ?? []);
    picker.value = "";
    if (files.length) onFiles(files, false);
  };

  const scroller = append(frame, "div", "fi-scroll");
  const feedback = append(scroller, "div", "fi-feedback");
  feedback.setAttribute("role", "status");
  feedback.hidden = true;
  const queue = append(scroller, "div", "fi-queue");
  queue.hidden = true;
  const listTitle = append(scroller, "div", "fi-list-title");
  append(listTitle, "h2", "fi-subtitle", "全部文件");
  const count = append(listTitle, "span", "fi-count");
  append(listTitle, "span", "fi-sort", "最近上传在前");
  const columns = append(scroller, "div", "fi-columns");
  columns.setAttribute("aria-hidden", "true");
  append(columns, "span", "fi-column-name", "文件名");
  append(columns, "span", "fi-column-device", "来源设备");
  append(columns, "span", "fi-column-time", "上传时间");
  const empty = append(scroller, "p", "fi-empty", "正在读取文件");
  const list = append(scroller, "ul", "fi-list");
  list.setAttribute("aria-label", "全部文件");

  const drop = append(root, "div", "fi-drop");
  drop.hidden = true;
  drop.setAttribute("aria-hidden", "true");
  const dropMessage = append(drop, "span", "fi-drop-message");
  renderIcon(append(dropMessage, "span", "fi-icon"), "upload");
  append(dropMessage, "span", "fi-action-text", "松开以上传文件");

  let depth = 0;
  function resetDrag() {
    depth = 0;
    drop.hidden = true;
  }

  function acceptsFile(event: DragEvent) {
    return Boolean(canDrop && event.dataTransfer?.types.includes("Files"));
  }

  root.ondragenter = event => {
    if (!acceptsFile(event)) return;
    event.preventDefault();
    event.stopPropagation();
    depth++;
    drop.hidden = false;
  };
  root.ondragover = event => {
    if (!acceptsFile(event) || !event.dataTransfer) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "copy";
    drop.hidden = false;
  };
  root.ondragleave = () => {
    if (depth > 0) depth--;
    if (depth === 0) resetDrag();
  };
  root.ondrop = event => {
    resetDrag();
    if (!acceptsFile(event) || !event.dataTransfer) return;
    event.preventDefault();
    event.stopPropagation();
    const items = Array.from(event.dataTransfer.items).filter(item => item.kind === "file");
    if (!items.length) {
      onFiles(Array.from(event.dataTransfer.files), false);
      return;
    }
    const files: File[] = [];
    let skippedFolders = false;
    for (const item of items) {
      if (item.webkitGetAsEntry?.()?.isDirectory) {
        skippedFolders = true;
        continue;
      }
      const file = item.getAsFile();
      if (file) files.push(file);
    }
    onFiles(files, skippedFolders);
  };
  root.ondragend = resetDrag;

  function setConnection(connection: Connection, message = "") {
    status.dataset.connection = connection;
    status.textContent = { loading: "正在连接", online: "已连接服务端", offline: "连接不可用" }[connection];
    feedback.hidden = !message;
    feedback.textContent = message;
    empty.textContent = { loading: "正在读取文件", online: "还没有文件", offline: "当前无法读取文件" }[connection];
  }

  function setFiles(files: readonly InboxFile[]) {
    count.textContent = `${files.length} 个`;
    empty.hidden = !!files.length;
    columns.hidden = !files.length;
    list.replaceChildren();
    for (const file of files) {
      const row = append(list, "li", "fi-row");
      const name = append(row, "div", "fi-file");
      const extension = /\.([a-z\d]{1,4})$/i.exec(file.name)?.[1].toUpperCase() ?? "文件";
      const badge = append(name, "span", "fi-badge", extension);
      badge.dataset.kind = extension;
      badge.setAttribute("aria-hidden", "true");
      const text = append(name, "div", "fi-file-text");
      const label = append(text, "span", "fi-name", file.name);
      label.title = file.name;
      append(text, "span", "fi-details", fileSize(file.size));
      append(text, "span", "fi-mobile-details", `${file.device} · ${fileSize(file.size)}`);
      append(row, "span", "fi-device", file.device);
      append(row, "span", "fi-time", timeFormat.format(file.uploadedAt));
      const download = append(row, "a", "fi-action");
      download.href = downloadUrl(file);
      download.download = file.name;
      download.setAttribute("aria-label", `下载 ${file.name}`);
      renderIcon(append(download, "span", "fi-icon"), "download");
      append(download, "span", "fi-action-text", "下载");
    }
  }

  function setTransfers(transfers: readonly InboxTransfer[]) {
    queue.hidden = !transfers.length;
    queue.replaceChildren();
    for (const transfer of transfers) {
      const row = append(queue, "div", "fi-transfer");
      const name = append(row, "span", "fi-name", transfer.name);
      name.title = transfer.name;
      if (transfer.error) {
        const retry = append(row, "button", "fi-action", "重试");
        retry.type = "button";
        retry.onclick = transfer.retry;
        append(row, "span", "fi-transfer-error", transfer.error);
      } else if (transfer.queued) {
        append(row, "span", "fi-percent", "等待上传");
      } else {
        const label = transfer.percent === 100 ? "正在保存到服务端" : `上传中 · ${transfer.percent}%`;
        append(row, "span", "fi-percent", label);
        const progress = append(row, "progress", "fi-progress");
        progress.max = 100;
        progress.value = transfer.percent;
        progress.setAttribute("aria-label", `${transfer.name} 上传进度`);
      }
    }
  }

  setConnection("loading");
  setFiles([]);
  return { setConnection, setFiles, setTransfers, destroy: () => root.remove() };
}
