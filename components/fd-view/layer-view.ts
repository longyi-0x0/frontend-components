import "./layer-view.css";

export interface FdLayer {
  id: string;
  name: string;
}

export interface FdViewState {
  mode: "stack" | "top";
  layerId: string;
}

export function mountFdLayerView(
  root: HTMLElement,
  layers: readonly FdLayer[],
  onChange: (state: FdViewState) => void,
) {
  const document = root.ownerDocument;
  const view = document.createElement("div");
  view.className = "fd-layer-view";

  const toolbar = document.createElement("div");
  toolbar.className = "fd-layer-toolbar";

  function group(label: string, className: string) {
    const element = document.createElement("div");
    element.className = className;
    element.setAttribute("role", "group");
    element.setAttribute("aria-label", label);
    toolbar.append(element);
    return element;
  }

  function button(parent: HTMLElement, label: string, onClick: () => void) {
    const element = document.createElement("button");
    element.type = "button";
    element.textContent = label;
    element.addEventListener("click", onClick);
    parent.append(element);
    return element;
  }

  const modes = group("视角", "fd-layer-modes");
  const stack = button(modes, "多层", () => onChange({ ...state, mode: "stack" }));
  const top = button(modes, "俯视", () => onChange({ ...state, mode: "top" }));

  const selector = group("图层", "fd-layer-selector");
  const stage = document.createElement("div");
  stage.className = "fd-layer-stage";
  stage.setAttribute("aria-hidden", "true");
  const scene = document.createElement("div");
  scene.className = "fd-layer-scene";
  stage.append(scene);

  const entries = layers.map((layer, index) => {
    const select = () => onChange({ mode: "top", layerId: layer.id });
    const tab = button(selector, layer.name, select);
    const plane = document.createElement("div");
    plane.className = "fd-layer-plane";
    plane.style.setProperty("--fd-depth", String(layers.length > 1 ? 0.5 - index / (layers.length - 1) : 0));
    plane.addEventListener("click", select);
    scene.append(plane);
    return { id: layer.id, tab, plane };
  });

  let state: FdViewState;
  function update(next: FdViewState) {
    state = next;
    view.dataset.mode = state.mode;
    stack.setAttribute("aria-pressed", String(state.mode === "stack"));
    top.setAttribute("aria-pressed", String(state.mode === "top"));
    for (const { id, tab, plane } of entries) {
      const selected = id === state.layerId;
      tab.setAttribute("aria-pressed", String(selected));
      plane.classList.toggle("is-selected", selected);
    }
  }

  update({ mode: "stack", layerId: layers[0]?.id ?? "" });
  view.append(toolbar, stage);
  root.replaceChildren(view);
  return { update };
}
