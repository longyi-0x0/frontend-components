import "./catalog.css";

type PluginEntry = { id: string; name?: string; version?: string; mounted?: boolean; installed: boolean };
type CatalogOptions = {
  commit?: string;
  statusLines: readonly string[];
  plugins: readonly PluginEntry[];
  busy: boolean;
  autoCheck: boolean;
  onAutoCheck: (value: boolean) => void;
  onRefresh: () => void;
  onCheck: () => void;
  onInstall: (id: string) => void;
};

export function renderPluginCatalog(root: HTMLElement, options: CatalogOptions): void {
  const document = root.ownerDocument;
  const panel = document.createElement("div");
  panel.className = "local-plugin-manager-panel";
  const heading = document.createElement("h2");
  heading.textContent = "本地插件管理器";
  panel.append(heading);
  const initialStatus = options.commit
    ? `目录提交：${options.commit.slice(0, 12)}`
    : "尚未收到宿主程序发布的插件目录。";
  for (const text of [initialStatus, ...options.statusLines]) {
    const status = document.createElement("p");
    status.textContent = text;
    panel.append(status);
  }

  function row(name: string, description?: string) {
    const element = document.createElement("div");
    element.className = "local-plugin-manager-row";
    const info = document.createElement("div");
    const title = document.createElement("div");
    title.className = "local-plugin-manager-name";
    title.textContent = name;
    info.append(title);
    if (description) {
      const text = document.createElement("div");
      text.className = "local-plugin-manager-description";
      text.textContent = description;
      info.append(text);
    }
    const controls = document.createElement("div");
    controls.className = "local-plugin-manager-controls";
    element.append(info, controls);
    panel.append(element);
    return controls;
  }

  function button(parent: HTMLElement, text: string, action: () => void, disabled = false) {
    const control = document.createElement("button");
    control.type = "button";
    control.textContent = text;
    control.disabled = disabled;
    control.onclick = action;
    parent.append(control);
  }

  const auto = row("自动检查更新", "每 5 分钟检查一次 Git。");
  const toggle = document.createElement("input");
  toggle.type = "checkbox";
  toggle.setAttribute("aria-label", "自动检查更新");
  toggle.checked = options.autoCheck;
  toggle.disabled = options.busy;
  toggle.onchange = () => options.onAutoCheck(toggle.checked);
  auto.append(toggle);

  const actions = row("Git 插件目录");
  button(actions, "刷新显示", options.onRefresh);
  button(actions, "检查更新", options.onCheck, options.busy);
  for (const plugin of options.plugins) {
    const status = plugin.mounted ? "由 Compose 挂载" : plugin.installed ? "已安装" : "未安装";
    const controls = row(plugin.name || plugin.id, [plugin.id, plugin.version, status].filter(Boolean).join(" · "));
    if (!plugin.installed && !plugin.mounted) {
      button(controls, "安装到当前仓库", () => options.onInstall(plugin.id), options.busy);
    }
  }
  root.replaceChildren(panel);
}
