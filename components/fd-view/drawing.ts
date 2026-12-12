/*!
MIT License

Original work Copyright (C) 2011 - 2013 by Eric Rowell (KineticJS)
Modified work Copyright (C) 2014 - present by Anton Lavrenov (Konva)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
import Konva from "konva/lib/Core.js";
import { Line } from "konva/lib/shapes/Line.js";

const WIDTH = 1200;
const HEIGHT = 900;

export interface FdBrush {
  tool: "pen" | "eraser";
  color: string;
  width: number;
}

export interface FdStroke extends FdBrush {
  points: number[];
}

const EMPTY: readonly FdStroke[] = [];

function createLine(stroke: FdStroke) {
  const [x, y] = stroke.points;
  return new Line({
    points: stroke.points.length === 2 ? [x, y, x + 0.01, y] : stroke.points,
    stroke: stroke.color,
    strokeWidth: stroke.width,
    lineCap: "round",
    lineJoin: "round",
    listening: false,
    globalCompositeOperation: stroke.tool === "eraser" ? "destination-out" : "source-over",
  });
}

export function mountDrawing(
  surface: HTMLDivElement,
  getBrush: () => FdBrush,
  onStroke: (stroke: FdStroke) => void,
) {
  const stage = new Konva.Stage({ container: surface, width: 1, height: 1, listening: false });
  const layer = new Konva.Layer({ listening: false });
  stage.add(layer);

  let editable = false;
  let rendered: readonly FdStroke[] | undefined;
  let draft: { pointer: number; stroke: FdStroke; shape: Line } | undefined;

  function setStrokes(strokes: readonly FdStroke[] = EMPTY) {
    if (rendered === strokes) return;
    cancel();
    let index = 0;
    while (rendered && index < rendered.length && index < strokes.length && rendered[index] === strokes[index]) {
      index++;
    }
    for (const shape of layer.getChildren().slice(index)) shape.destroy();
    for (const stroke of strokes.slice(index)) layer.add(createLine(stroke));
    rendered = strokes;
    layer.batchDraw();
  }

  function point(event: PointerEvent, bounds: DOMRect) {
    return [
      Math.round(Math.max(0, Math.min(WIDTH, (event.clientX - bounds.left) / bounds.width * WIDTH))),
      Math.round(Math.max(0, Math.min(HEIGHT, (event.clientY - bounds.top) / bounds.height * HEIGHT))),
    ];
  }

  function cancel() {
    if (!draft) return;
    const { pointer, shape } = draft;
    draft = undefined;
    shape.destroy();
    if (surface.hasPointerCapture(pointer)) surface.releasePointerCapture(pointer);
  }

  function append(event: PointerEvent) {
    if (!draft || draft.pointer !== event.pointerId) return;
    const bounds = surface.getBoundingClientRect();
    const { points } = draft.stroke;
    for (const sample of event.getCoalescedEvents?.() || []) {
      const [x, y] = point(sample, bounds);
      if (points.at(-2) !== x || points.at(-1) !== y) points.push(x, y);
    }
    const [x, y] = point(event, bounds);
    if (points.at(-2) !== x || points.at(-1) !== y) points.push(x, y);
    if (points.length > 2) draft.shape.points(points);
  }

  surface.addEventListener("pointerdown", event => {
    if (!editable || draft || event.button !== 0) return;
    const bounds = surface.getBoundingClientRect();
    if (Math.abs(bounds.width - surface.clientWidth) > 1 ||
        Math.abs(bounds.height - surface.clientHeight) > 1) return;

    const stroke = { ...getBrush(), points: point(event, bounds) };
    const shape = createLine(stroke);
    surface.setPointerCapture(event.pointerId);
    draft = { pointer: event.pointerId, stroke, shape };
    layer.add(shape);
  });
  surface.addEventListener("pointermove", append);
  surface.addEventListener("pointerup", event => {
    if (!draft || event.pointerId !== draft.pointer) return;
    append(event);
    const { stroke } = draft;
    cancel();
    onStroke(stroke);
  });
  function cancelPointer(event: PointerEvent) {
    if (draft?.pointer === event.pointerId) cancel();
  }
  surface.addEventListener("pointercancel", cancelPointer);
  surface.addEventListener("lostpointercapture", cancelPointer);

  return {
    setStrokes,
    setEditable(next: boolean) {
      editable = next;
      if (!editable) cancel();
    },
    resize() {
      const { clientWidth: width, clientHeight: height } = surface;
      if (!width || !height || (width === stage.width() && height === stage.height())) return;
      layer.scale({ x: width / WIDTH, y: height / HEIGHT });
      stage.size({ width, height });
    },
    destroy() {
      cancel();
      stage.destroy();
    },
  };
}
