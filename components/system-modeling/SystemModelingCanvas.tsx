import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Diagram, type LoopProgress } from "./Diagram";
import { diagramScene } from "./geometry";
import type { ModelingLayouts, ModelingSelection, ModelingView, Point, SystemModel } from "./model";
import "./system-modeling.css";

type LayoutProps =
  | { layouts: ModelingLayouts; initialLayouts?: ModelingLayouts }
  | { layouts?: undefined; initialLayouts: ModelingLayouts };

export type SystemModelingCanvasProps = LayoutProps & {
  model: SystemModel;
  view?: ModelingView;
  initialView?: ModelingView;
  /** Multiplier applied to the fitted scale. Defaults to 1. */
  zoom?: number;
  selection?: ModelingSelection | null;
  initialSelection?: ModelingSelection | null;
  onSelectionChange?: (selection: ModelingSelection | null) => void;
  onLayoutsChange?: (layouts: ModelingLayouts) => void;
  className?: string;
};

type Frame = { center: Point; scale: number };
type Size = { width: number; height: number };
type NodePosition = { id: string; view: ModelingView; point: Point };
type Gesture = {
  pointer: number;
  start: Point;
  view: ModelingView;
  frame: Frame;
  scale: number;
  nodeId?: string;
  nodeStart?: Point;
  draft?: NodePosition;
  moved: boolean;
};

const viewNames = { structure: "系统要素层", sfd: "存量流量图", cld: "因果回路图" };

function fitFrame(bounds: ReturnType<typeof diagramScene>["bounds"], size: Size): Frame {
  if (!bounds) return { center: { x: 0, y: 0 }, scale: 1 };
  const padding = Math.min(54, size.width * 0.07, size.height * 0.1);
  return {
    center: { x: (bounds.left + bounds.right) / 2, y: (bounds.top + bounds.bottom) / 2 },
    scale: Math.max(0.12, Math.min(1.1,
      (size.width - padding * 2) / Math.max(1, bounds.right - bounds.left),
      (size.height - padding * 2) / Math.max(1, bounds.bottom - bounds.top)
    ))
  };
}

function moveNode(layouts: ModelingLayouts, { id, view, point }: NodePosition): ModelingLayouts {
  return { ...layouts, [view]: { ...layouts[view], nodes: { ...layouts[view].nodes, [id]: point } } };
}

function startLoop(id: string | null): LoopProgress {
  if (id === null) return null;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return { id, step: reducedMotion ? Number.MAX_SAFE_INTEGER : 0 };
}

export function SystemModelingCanvas(props: SystemModelingCanvasProps) {
  return <ModelingCanvas key={props.model.id} {...props}/>;
}

function ModelingCanvas({
  model, layouts: controlledLayouts, initialLayouts, view: controlledView, initialView = "sfd",
  zoom = 1, selection: controlledSelection, initialSelection = null, onSelectionChange, onLayoutsChange, className
}: SystemModelingCanvasProps) {
  const [localLayouts, setLocalLayouts] = useState(() => controlledLayouts === undefined ? initialLayouts : initialLayouts ?? controlledLayouts);
  const [startingView] = useState(initialView);
  const [localSelection, setLocalSelection] = useState(initialSelection);
  const [draft, setDraft] = useState<NodePosition | null>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [frames, setFrames] = useState<Partial<Record<ModelingView, Frame>>>({});
  const [dragging, setDragging] = useState(false);
  const [loopProgress, setLoopProgress] = useState<LoopProgress>(null);
  const stage = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);

  const view = controlledView ?? startingView;
  const layouts = controlledLayouts ?? localLayouts;
  const displayedLayouts = useMemo(() => draft && draft.view === view ? moveNode(layouts, draft) : layouts, [draft, layouts, view]);
  const layout = displayedLayouts[view];
  const scene = useMemo(() => diagramScene(model, view, layout), [model, view, layout]);
  const frame = frames[view] ?? fitFrame(scene.bounds, size);
  const scale = Math.max(0.12, Math.min(2.8, frame.scale * zoom));
  const offset = { x: size.width / 2 - frame.center.x * scale, y: size.height / 2 - frame.center.y * scale };
  const selection = controlledSelection === undefined ? localSelection : controlledSelection;
  const activeLoop = view === "cld" && selection?.type === "loop" && layout.nodes[selection.id]
    ? model.loops.find(loop => loop.id === selection.id) : undefined;
  const loopId = activeLoop?.id ?? null;

  useLayoutEffect(() => {
    const element = stage.current;
    if (!element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setSize({ width, height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => setLoopProgress(startLoop(loopId)), [loopId]);

  useEffect(() => {
    if (!activeLoop || loopProgress?.id !== activeLoop.id || loopProgress.step >= activeLoop.influenceIds.length * 2) return;
    const timeout = window.setTimeout(() => {
      setLoopProgress({ id: loopProgress.id, step: loopProgress.step + 1 });
    }, 270);
    return () => window.clearTimeout(timeout);
  }, [activeLoop, loopProgress]);

  function select(next: ModelingSelection | null) {
    if (controlledSelection === undefined) setLocalSelection(next);
    if (next?.type === "loop" && next.id === loopId) setLoopProgress(startLoop(loopId));
    onSelectionChange?.(next);
  }

  function startGesture(event: ReactPointerEvent<SVGSVGElement>) {
    if ((event.button !== 0 && event.button !== 1) || gesture.current) return;
    suppressClick.current = false;
    if (!(event.target instanceof Element)) return;
    const nodeId = event.button === 0 ? event.target.closest("[data-drag-id]")?.getAttribute("data-drag-id") ?? undefined : undefined;
    const nodeStart = nodeId ? layout.nodes[nodeId] : undefined;
    if (event.button === 0 && !nodeStart && event.target.closest("[data-diagram-item]")) return;
    if (event.button === 1) event.preventDefault();
    gesture.current = {
      pointer: event.pointerId, start: { x: event.clientX, y: event.clientY },
      view, frame, scale, nodeId, nodeStart, moved: false
    };
  }

  function moveGesture(event: ReactPointerEvent<SVGSVGElement>) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId || current.view !== view) return;
    const dx = event.clientX - current.start.x;
    const dy = event.clientY - current.start.y;
    if (!current.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      current.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
      if (current.nodeStart) setFrames(previous => ({ ...previous, [view]: current.frame }));
    }
    if (current.nodeId && current.nodeStart) {
      const point = { x: current.nodeStart.x + dx / current.scale, y: current.nodeStart.y + dy / current.scale };
      current.draft = { id: current.nodeId, view, point };
      setDraft(current.draft);
    } else {
      const center = { x: current.frame.center.x - dx / current.scale, y: current.frame.center.y - dy / current.scale };
      setFrames(previous => ({ ...previous, [view]: { ...current.frame, center } }));
    }
  }

  function endGesture(event: ReactPointerEvent<SVGSVGElement>, cancelled = false) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    gesture.current = null;
    setDragging(false);
    setDraft(null);
    suppressClick.current = current.moved;
    if (cancelled || current.view !== view) return;
    if (current.draft && layouts[view].nodes[current.draft.id]) {
      const updated = moveNode(layouts, current.draft);
      if (controlledLayouts === undefined) setLocalLayouts(updated);
      onLayoutsChange?.(updated);
    }
    if (!current.nodeStart && !current.moved && event.button === 0) select(null);
  }

  return (
    <div className={`sm-canvas ${className ?? ""}`} lang="zh-CN">
      <svg className={`sm-stage ${dragging ? "is-dragging" : ""}`}
        role="group" aria-label={`${model.name} · ${viewNames[view]}`} ref={stage}
        onPointerDown={startGesture} onPointerMove={moveGesture} onPointerUp={event => endGesture(event)}
        onPointerCancel={event => endGesture(event, true)} onLostPointerCapture={event => endGesture(event, true)}
        onPointerLeave={event => {
          if (!gesture.current?.moved) endGesture(event, true);
        }}
        onClickCapture={event => {
          if (suppressClick.current && event.detail > 0) {
            event.stopPropagation();
            suppressClick.current = false;
          }
        }}>
        <g transform={`translate(${offset.x} ${offset.y}) scale(${scale})`}>
          <Diagram model={model} view={view} layout={layout} scene={scene} selection={selection}
            loopProgress={loopProgress?.id === loopId ? loopProgress : null} scale={scale} onSelect={select}/>
        </g>
      </svg>
    </div>
  );
}
