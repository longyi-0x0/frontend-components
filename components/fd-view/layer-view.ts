import "./layer-view.css";
import { mountDrawing, type FdBrush, type FdStroke } from "./drawing";

export type { FdStroke } from "./drawing";

export interface FdLayer {
  id: string;
  name: string;
  strokes?: readonly FdStroke[];
}

export interface FdViewState {
  mode: "stack" | "top";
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

  const backdrop = button("", () => returnToStack(document.activeElement === backdrop));
  backdrop.className = "fd-layer-backdrop";
  backdrop.setAttribute("aria-label", "返回多层视角");

  const scene = document.createElement("div");
  scene.className = "fd-layer-scene";

  const management = document.createElement("div");
  management.className = "fd-floating-menu";
  management.setAttribute("role", "group");
  management.setAttribute("aria-label", "图层管理");
  const picker = document.createElement("select");
  picker.setAttribute("aria-label", "当前图层");
  picker.addEventListener("change", () => onChange({ mode: "stack", layerId: picker.value }));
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
    onChange({ mode: "stack", layerId: id });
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
    onChange({ mode: "stack", layerId: next[Math.min(index, next.length - 1)].id });
    picker.focus();
  });
  confirmation.append(deleteLabel, cancelDelete, confirmDelete);
  actions.append(picker, renameForm, add, up, down, remove);
  management.append(actions, confirmation);

  const brush: FdBrush = { tool: "pen", color: "#202936", width: 8 };
  const tools = document.createElement("div");
  tools.className = "fd-floating-menu";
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

    const target = button("", event => {
      onChange({ mode: "top", layerId: id });
      if (event.detail === 0) pen.focus({ preventScroll: true });
    });
    target.className = "fd-layer-target";

    plane.append(surface, target);
    slot.append(plane);
    return { slot, plane, drawing, target };
  }

  let layers = initialLayers;
  let state: FdViewState = { mode: "stack", layerId: layers[0]?.id ?? "" };
  const entries = new Map<string, ReturnType<typeof createEntry>>();

  function update(next: FdViewState) {
    state = next;
    const top = state.mode === "top";
    const index = layers.findIndex(layer => layer.id === state.layerId);
    const selected = layers[index];
    stage.dataset.mode = state.mode;
    backdrop.hidden = !top;
    management.hidden = top;
    actions.hidden = false;
    confirmation.hidden = true;
    tools.hidden = !top;
    picker.value = state.layerId;
    name.value = selected?.name ?? "";
    up.disabled = index < 1;
    down.disabled = index < 0 || index === layers.length - 1;
    remove.disabled = layers.length < 2;
    undo.disabled = !selected?.strokes?.length;
    for (const [id, { slot, drawing, target }] of entries) {
      const extracted = top && id === state.layerId;
      slot.classList.toggle("is-extracted", extracted);
      slot.classList.toggle("is-current", !top && id === state.layerId);
      slot.setAttribute("aria-hidden", String(top && !extracted));
      target.hidden = top;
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
      const { slot, plane, drawing, target } = entry;
      const depth = layers.length > 1 ? 0.5 - index / (layers.length - 1) : 0;
      slot.style.setProperty("--fd-depth", String(depth));
      plane.setAttribute("aria-label", `${layer.name}画布`);
      target.setAttribute("aria-label", `俯视${layer.name}`);
      if (scene.children[index] !== slot) scene.insertBefore(slot, scene.children[index] ?? null);
      drawing.setStrokes(layer.strokes);
      drawing.resize();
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

  function returnToStack(restoreFocus: boolean) {
    onChange({ ...state, mode: "stack" });
    if (restoreFocus) entries.get(state.layerId)?.target.focus({ preventScroll: true });
  }

  stage.addEventListener("keydown", event => {
    if (event.key !== "Escape" || state.mode !== "top") return;
    event.preventDefault();
    event.stopPropagation();
    returnToStack(true);
  });

  stage.append(backdrop, scene, management, tools);
  root.replaceChildren(stage);
  syncLayers();
  const observer = new ResizeObserver(() => {
    for (const { drawing } of entries.values()) drawing.resize();
  });
  observer.observe(scene);

  return {
    update,
    destroy() {
      observer.disconnect();
      for (const { drawing } of entries.values()) drawing.destroy();
      stage.remove();
    },
  };
}
