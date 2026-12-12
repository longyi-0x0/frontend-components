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
  const stage = document.createElement("div");
  stage.className = "fd-layer-view";

  const backdrop = document.createElement("button");
  backdrop.type = "button";
  backdrop.className = "fd-layer-backdrop";
  backdrop.setAttribute("aria-label", "返回多层视角");

  const scene = document.createElement("div");
  scene.className = "fd-layer-scene";

  const entries = layers.map((layer, index) => {
    const slot = document.createElement("div");
    slot.className = "fd-layer-slot";
    slot.style.setProperty("--fd-depth", String(layers.length > 1 ? 0.5 - index / (layers.length - 1) : 0));

    const plane = document.createElement("div");
    plane.className = "fd-layer-plane";
    plane.setAttribute("role", "group");
    plane.setAttribute("aria-label", `${layer.name}画布`);

    const target = document.createElement("button");
    target.type = "button";
    target.className = "fd-layer-target";
    target.setAttribute("aria-label", `俯视${layer.name}`);
    target.addEventListener("click", event => {
      onChange({ mode: "top", layerId: layer.id });
      if (event.detail === 0) backdrop.focus({ preventScroll: true });
    });

    plane.append(target);
    slot.append(plane);
    scene.append(slot);
    return { id: layer.id, slot, target };
  });

  let state: FdViewState;
  function update(next: FdViewState) {
    state = next;
    const top = state.mode === "top";
    stage.dataset.mode = state.mode;
    backdrop.hidden = !top;
    for (const { id, slot, target } of entries) {
      const extracted = top && id === state.layerId;
      slot.classList.toggle("is-extracted", extracted);
      slot.setAttribute("aria-hidden", String(top && !extracted));
      target.hidden = top;
    }
  }

  function returnToStack(restoreFocus: boolean) {
    onChange({ ...state, mode: "stack" });
    if (restoreFocus) entries.find(entry => entry.id === state.layerId)?.target.focus({ preventScroll: true });
  }

  backdrop.addEventListener("click", () => returnToStack(document.activeElement === backdrop));
  stage.addEventListener("keydown", event => {
    if (event.key !== "Escape" || state.mode !== "top") return;
    event.preventDefault();
    event.stopPropagation();
    returnToStack(true);
  });

  update({ mode: "stack", layerId: layers[0]?.id ?? "" });
  stage.append(backdrop, scene);
  root.replaceChildren(stage);
  return { update };
}
