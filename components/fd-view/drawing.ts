const WIDTH = 1200;
const HEIGHT = 900;
const SVG_NS = "http://www.w3.org/2000/svg";

export interface FdBrush {
  tool: "pen" | "eraser";
  color: string;
  width: number;
}

export interface FdStroke extends FdBrush {
  points: number[];
}

const EMPTY: readonly FdStroke[] = [];
let surfaceCount = 0;

function pathData(points: number[]) {
  const [x, y] = points;
  return points.length === 2 ? `M ${x} ${y} l 0.01 0` : `M ${x} ${y} L ${points.slice(2).join(" ")}`;
}

export function mountDrawing(
  surface: HTMLDivElement,
  getBrush: () => FdBrush,
  onStroke: (stroke: FdStroke) => void,
) {
  const document = surface.ownerDocument;
  function element<Tag extends keyof SVGElementTagNameMap>(tag: Tag) {
    return document.createElementNS(SVG_NS, tag);
  }

  const svg = element("svg");
  svg.setAttribute("viewBox", `0 0 ${WIDTH} ${HEIGHT}`);
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  const defs = element("defs");
  const scene = element("g");
  svg.append(defs, scene);
  surface.append(svg);
  const maskPrefix = `fd-erase-${++surfaceCount}-`;
  let maskCount = 0;

  let editable = false;
  let rendered: readonly FdStroke[] = EMPTY;
  let draft: { pointer: number; stroke: FdStroke; path: SVGPathElement } | undefined;

  function appendStroke(stroke: FdStroke) {
    const { tool, color, width, points } = stroke;
    const path = element("path");
    path.setAttribute("d", pathData(points));
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", tool === "eraser" ? "#000" : color);
    path.setAttribute("stroke-width", String(width));
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");

    if (tool === "eraser") {
      const mask = element("mask");
      const id = maskPrefix + ++maskCount;
      mask.id = id;
      mask.setAttribute("maskUnits", "userSpaceOnUse");
      mask.setAttribute("x", "0");
      mask.setAttribute("y", "0");
      mask.setAttribute("width", String(WIDTH));
      mask.setAttribute("height", String(HEIGHT));

      const paper = element("rect");
      paper.setAttribute("width", String(WIDTH));
      paper.setAttribute("height", String(HEIGHT));
      paper.setAttribute("fill", "#fff");
      mask.append(paper, path);
      defs.append(mask);

      // An eraser affects the ink already on the layer. Later strokes sit outside this group.
      const priorInk = element("g");
      priorInk.setAttribute("mask", `url(#${id})`);
      priorInk.append(...scene.children);
      scene.append(priorInk);
    } else {
      scene.append(path);
    }
    return path;
  }

  function redraw() {
    defs.replaceChildren();
    scene.replaceChildren();
    maskCount = 0;
    for (const stroke of rendered) appendStroke(stroke);
  }

  function releaseDraft() {
    if (!draft) return false;
    const { pointer } = draft;
    draft = undefined;
    if (surface.hasPointerCapture(pointer)) surface.releasePointerCapture(pointer);
    return true;
  }

  function setStrokes(strokes: readonly FdStroke[] = EMPTY) {
    if (rendered === strokes) return;
    const interrupted = releaseDraft();
    const appended = !interrupted && rendered.length <= strokes.length &&
      rendered.every((stroke, index) => stroke === strokes[index]);
    const added = strokes.slice(rendered.length);
    rendered = strokes;
    if (appended) {
      for (const stroke of added) appendStroke(stroke);
    } else {
      redraw();
    }
  }

  function point(event: PointerEvent, bounds: DOMRect) {
    return [
      Math.round(Math.max(0, Math.min(WIDTH, (event.clientX - bounds.left) / bounds.width * WIDTH))),
      Math.round(Math.max(0, Math.min(HEIGHT, (event.clientY - bounds.top) / bounds.height * HEIGHT))),
    ];
  }

  function append(event: PointerEvent) {
    if (!draft || draft.pointer !== event.pointerId) return;
    const bounds = surface.getBoundingClientRect();
    const { points } = draft.stroke;
    const startLength = points.length;
    for (const sample of [...(event.getCoalescedEvents?.() ?? []), event]) {
      const [x, y] = point(sample, bounds);
      if (points.at(-2) !== x || points.at(-1) !== y) points.push(x, y);
    }
    if (points.length !== startLength) draft.path.setAttribute("d", pathData(points));
  }

  surface.addEventListener("pointerdown", event => {
    if (!editable || draft || event.button !== 0) return;
    const bounds = surface.getBoundingClientRect();
    if (!bounds.width || !bounds.height ||
        Math.abs(bounds.width - surface.clientWidth) > 1 ||
        Math.abs(bounds.height - surface.clientHeight) > 1) return;

    const stroke = { ...getBrush(), points: point(event, bounds) };
    surface.setPointerCapture(event.pointerId);
    draft = { pointer: event.pointerId, stroke, path: appendStroke(stroke) };
  });
  surface.addEventListener("pointermove", append);
  surface.addEventListener("pointerup", event => {
    if (!draft || event.pointerId !== draft.pointer) return;
    append(event);
    const { stroke } = draft;
    releaseDraft();
    // The preview already contains the stroke. Keep it when the document echoes the edit.
    rendered = [...rendered, stroke];
    onStroke(stroke);
  });
  function cancelPointer(event: PointerEvent) {
    if (draft?.pointer === event.pointerId && releaseDraft()) redraw();
  }
  surface.addEventListener("pointercancel", cancelPointer);
  surface.addEventListener("lostpointercapture", cancelPointer);

  return {
    setStrokes,
    setEditable(next: boolean) {
      editable = next;
      if (!editable && releaseDraft()) redraw();
    },
    destroy() {
      releaseDraft();
      svg.remove();
    },
  };
}
