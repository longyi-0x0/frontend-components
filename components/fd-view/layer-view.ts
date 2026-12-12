import "./layer-view.css";
import { mountDrawing, type FdBrush, type FdStroke } from "./drawing";

export type { FdStroke } from "./drawing";

export interface FdLayer {
  id: string;
  name: string;
  strokes?: readonly FdStroke[];
}

export interface FdViewState {
  mode: "stack" | "top" | "tiles" | "detail";
  layerId: string;
}

export function mountFdLayerView(
  root: HTMLElement,
  initialLayers: readonly FdLayer[],
  onChange: (state: FdViewState) => void,
  onEdit: (layers: readonly FdLayer[]) => void,
) {
  const document = root.ownerDocument;
  const stage = document.createElement("div");
  stage.className = "fd-layer-view";

  function button(label: string, action: (event: MouseEvent) => void) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    element.addEventListener("click", action);
    return element;
  }

  const backdrop = button("", () => returnToOverview(document.activeElement === backdrop));
  backdrop.className = "fd-layer-backdrop";

  const scene = document.createElement("div");
  scene.className = "fd-layer-scene";

  const menu = document.createElement("div");
  menu.className = "fd-floating-menu";
  const modes = document.createElement("div");
  modes.className = "fd-menu-actions fd-view-modes";
  modes.setAttribute("role", "group");
  modes.setAttribute("aria-label", "视角");
  const stackMode = button("多层", () => onChange({ ...state, mode: "stack" }));
  const topMode = button("俯瞰", () => onChange({ ...state, mode: "top" }));
  const tilesMode = button("平铺", () => onChange({ ...state, mode: "tiles" }));
  modes.append(stackMode, topMode, tilesMode);

  const management = document.createElement("div");
  management.className = "fd-menu-actions";
  management.setAttribute("role", "group");
  management.setAttribute("aria-label", "图层管理");
  const picker = document.createElement("select");
  picker.setAttribute("aria-label", "当前图层");
  picker.addEventListener("change", () => onChange({ mode: overviewMode, layerId: picker.value }));
  const renameForm = document.createElement("form");
  renameForm.className = "fd-layer-rename";
  const name = document.createElement("input");
  name.type = "text";
  name.required = true;
  name.setAttribute("aria-label", "图层名称");
  const rename = button("改名", () => renameForm.requestSubmit());
  renameForm.append(name, rename);
  renameForm.addEventListener("submit", event => {
    event.preventDefault();
    const value = name.value.trim();
    if (value) editLayer(state.layerId, layer => value === layer.name ? layer : { ...layer, name: value });
  });

  let serial = 0;
  const add = button("新增", () => {
    let id: string;
    do { id = `layer-${++serial}`; } while (layers.some(layer => layer.id === id));
    const layer = { id, name: `新图层 ${serial}` };
    edit([layer, ...layers]);
    onChange({ mode: overviewMode, layerId: id });
    name.select();
  });

  function move(offset: number) {
    const from = layers.findIndex(layer => layer.id === state.layerId);
    const to = from + offset;
    if (!layers[to]) return;
    const next = [...layers];
    [next[from], next[to]] = [next[to], next[from]];
    edit(next);
  }

  const up = button("上移", () => move(-1));
  const down = button("下移", () => move(1));
  const actions = document.createElement("div");
  actions.className = "fd-menu-actions";
  const confirmation = document.createElement("div");
  confirmation.className = "fd-menu-actions";
  confirmation.hidden = true;
  const deleteLabel = document.createElement("span");
  const remove = button("删除", () => {
    const layer = layers.find(item => item.id === state.layerId);
    if (layers.length < 2 || !layer) return;
    deleteLabel.textContent = `删除「${layer.name}」及其笔迹？`;
    actions.hidden = true;
    confirmation.hidden = false;
    cancelDelete.focus();
  });
  const cancelDelete = button("取消", () => {
    actions.hidden = false;
    confirmation.hidden = true;
    remove.focus();
  });
  const confirmDelete = button("确认删除", () => {
    const index = layers.findIndex(layer => layer.id === state.layerId);
    if (layers.length < 2 || index < 0) return;
    const next = layers.filter((_, layerIndex) => layerIndex !== index);
    edit(next);
    onChange({ mode: overviewMode, layerId: next[Math.min(index, next.length - 1)].id });
    picker.focus();
  });
  confirmation.append(deleteLabel, cancelDelete, confirmDelete);
  actions.append(picker, renameForm, add, up, down, remove);
  management.append(actions, confirmation);

  const defaultInk = root.closest(".theme-dark") ? "#e5e9f0" : "#202936";
  const brush: FdBrush = { tool: "pen", color: defaultInk, width: 8 };
  const tools = document.createElement("div");
  tools.className = "fd-menu-actions";
  tools.setAttribute("role", "group");
  tools.setAttribute("aria-label", "绘制工具");
  function selectTool(tool: FdBrush["tool"]) {
    brush.tool = tool;
    pen.setAttribute("aria-pressed", String(tool === "pen"));
    eraser.setAttribute("aria-pressed", String(tool === "eraser"));
    color.disabled = tool === "eraser";
  }
  const pen = button("画笔", () => selectTool("pen"));
  const eraser = button("橡皮", () => selectTool("eraser"));
  const color = document.createElement("input");
  color.type = "color";
  color.value = brush.color;
  color.setAttribute("aria-label", "画笔颜色");
  color.addEventListener("input", () => { brush.color = color.value; });
  const width = document.createElement("input");
  width.type = "range";
  width.min = "1";
  width.max = "60";
  width.value = String(brush.width);
  width.setAttribute("aria-label", "笔触粗细");
  width.addEventListener("input", () => { brush.width = width.valueAsNumber; });
  const undo = button("撤销", () => {
    editLayer(state.layerId, layer => ({ ...layer, strokes: layer.strokes?.slice(0, -1) }));
  });
  tools.append(pen, eraser, color, width, undo);
  selectTool("pen");

  function createEntry(id: string) {
    const slot = document.createElement("div");
    slot.className = "fd-layer-slot";

    const plane = document.createElement("div");
    plane.className = "fd-layer-plane";
    plane.setAttribute("role", "group");

    const surface = document.createElement("div");
    surface.className = "fd-layer-surface";
    const drawing = mountDrawing(surface, () => brush, stroke => {
      editLayer(id, layer => ({ ...layer, strokes: [...(layer.strokes ?? []), stroke] }));
    });

    const target = button("", () => onChange({ mode: overviewMode, layerId: id }));
    target.className = "fd-layer-target";
    target.addEventListener("dblclick", () => onChange({ mode: "detail", layerId: id }));

    const caption = document.createElement("span");
    caption.className = "fd-layer-caption";
    caption.setAttribute("aria-hidden", "true");
    plane.append(surface, target);
    slot.append(plane, caption);
    return { slot, plane, caption, drawing, target };
  }

  let layers = initialLayers;
  let state: FdViewState = { mode: "stack", layerId: layers[0]?.id ?? "" };
  let overviewMode: Exclude<FdViewState["mode"], "detail"> = "stack";
  const entries = new Map<string, ReturnType<typeof createEntry>>();

  function update(next: FdViewState) {
    if (next.mode !== state.mode) stage.dataset.previousMode = state.mode;
    state = next;
    if (state.mode !== "detail") overviewMode = state.mode;
    const detail = state.mode === "detail";
    const index = layers.findIndex(layer => layer.id === state.layerId);
    const selected = layers[index];
    stage.dataset.mode = state.mode;
    const overviewLabel = { stack: "多层", top: "俯瞰", tiles: "平铺" }[overviewMode];
    backdrop.hidden = !detail;
    backdrop.setAttribute("aria-label", `返回${overviewLabel}视角`);
    stackMode.setAttribute("aria-pressed", String(state.mode === "stack"));
    topMode.setAttribute("aria-pressed", String(state.mode === "top"));
    tilesMode.setAttribute("aria-pressed", String(state.mode === "tiles"));
    management.hidden = detail;
    actions.hidden = false;
    confirmation.hidden = true;
    tools.hidden = !detail;
    picker.value = state.layerId;
    name.value = selected?.name ?? "";
    up.disabled = index < 1;
    down.disabled = index < 0 || index === layers.length - 1;
    remove.disabled = layers.length < 2;
    undo.disabled = !selected?.strokes?.length;
    for (const [id, { slot, drawing, target }] of entries) {
      const current = id === state.layerId;
      const extracted = detail && current;
      slot.classList.toggle("is-extracted", extracted);
      slot.classList.toggle("is-current", !detail && current);
      slot.setAttribute("aria-hidden", String(detail && !extracted));
      target.hidden = detail || (state.mode === "top" && !current);
      target.setAttribute("aria-pressed", String(!detail && current));
      drawing.setEditable(extracted);
    }
  }

  function syncLayers() {
    const ids = new Set(layers.map(layer => layer.id));
    for (const [id, entry] of entries) {
      if (ids.has(id)) continue;
      entry.drawing.destroy();
      entry.slot.remove();
      entries.delete(id);
    }

    const options = [...picker.options];
    if (options.length !== layers.length ||
        layers.some((layer, index) => options[index].value !== layer.id || options[index].text !== layer.name)) {
      picker.replaceChildren(...layers.map(layer => {
        const option = document.createElement("option");
        option.value = layer.id;
        option.text = layer.name;
        return option;
      }));
    }

    layers.forEach((layer, index) => {
      let entry = entries.get(layer.id);
      if (!entry) {
        entry = createEntry(layer.id);
        entries.set(layer.id, entry);
      }
      const { slot, plane, caption, drawing, target } = entry;
      const depth = layers.length > 1 ? 0.5 - index / (layers.length - 1) : 0;
      slot.style.setProperty("--fd-depth", String(depth));
      plane.setAttribute("aria-label", `${layer.name}画布`);
      caption.textContent = layer.name;
      target.setAttribute("aria-label", `选择${layer.name}`);
      if (scene.children[index] !== slot) scene.insertBefore(slot, scene.children[index] ?? null);
      drawing.setStrokes(layer.strokes);
    });
    update(state);
  }

  function edit(next: readonly FdLayer[]) {
    layers = next;
    syncLayers();
    onEdit(layers);
  }

  function editLayer(id: string, apply: (layer: FdLayer) => FdLayer) {
    const next = layers.map(layer => layer.id === id ? apply(layer) : layer);
    if (next.some((layer, index) => layer !== layers[index])) edit(next);
  }

  function returnToOverview(restoreFocus: boolean) {
    onChange({ ...state, mode: overviewMode });
    if (restoreFocus) entries.get(state.layerId)?.target.focus({ preventScroll: true });
  }

  stage.addEventListener("keydown", event => {
    if (event.key !== "Escape" || state.mode !== "detail") return;
    event.preventDefault();
    event.stopPropagation();
    returnToOverview(true);
  });

  menu.append(modes, management, tools);
  stage.append(backdrop, scene, menu);
  root.replaceChildren(stage);
  syncLayers();

  return {
    update,
    destroy() {
      for (const { drawing } of entries.values()) drawing.destroy();
      stage.remove();
    },
  };
}
