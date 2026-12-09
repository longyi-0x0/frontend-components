import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { Diagram, type LoopProgress } from "./Diagram";
import { binaryConnectionGeometry, diagramScene, edgeGeometry, type DiagramScene } from "./geometry";
import { normalizeLayouts, type DiagramLayout, type ModelingLayouts, type ModelingLayoutsInput, type ModelingSelection, type ModelingView, type ModelingViewInput, type Point, type SystemModel } from "./model";
import { selectionOwner, structureAnchors } from "./ownership";
import "./system-modeling.css";

type LayoutProps =
  | { layouts: ModelingLayoutsInput; initialLayouts?: ModelingLayoutsInput }
  | { layouts?: undefined; initialLayouts: ModelingLayoutsInput };

export type SystemModelingCanvasProps = LayoutProps & {
  model: SystemModel;
  view?: ModelingViewInput;
  initialView?: ModelingViewInput;
  /** Multiplier applied to the fitted scale. Defaults to 1. */
  zoom?: number;
  selection?: ModelingSelection | null;
  initialSelection?: ModelingSelection | null;
  onSelectionChange?: (selection: ModelingSelection | null) => void;
  onLayoutsChange?: (layouts: ModelingLayouts) => void;
  editing?: CanvasEditing;
  className?: string;
};

type CanvasEditing = {
  mode: "select" | "pan" | "place" | "connect";
  startIds?: ReadonlySet<string>;
  endIds?: ReadonlySet<string>;
  startId?: string;
  loopSteps?: readonly string[];
  onPlace: (point: Point, viewport: Point) => void;
  onConnect: (from: string, to: string) => void;
  onRename: (selection: ModelingSelection) => void;
  renderSelection?: (anchor: Point) => ReactNode;
};

type Frame = { center: Point; scale: number };
type Camera = Point & { scale: number };
type DrawnView = { view: ModelingView; layout: DiagramLayout; scene: DiagramScene; camera: Camera };
type OwnershipTransition = { from: DrawnView; to: ModelingView };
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

function diagramTarget(target: EventTarget | null) {
  return (target as Element | null)?.closest?.("[data-item-id][data-item-type]");
}

function selectionAnchor(model: SystemModel, drawn: DrawnView, selection: ModelingSelection | null): Point | undefined {
  if (!selection) return;
  const { id, type } = selection;
  const { scene, layout } = drawn;
  const shape = scene.shapes.get(id) ?? scene.connections.get(id);
  if (shape) return { x: shape.x, y: shape.y + shape.height / 2 };
  if (type === "loop" && drawn.view === "variables") return layout.nodes[id];
  if (type === "connection" && drawn.view === "structure") {
    const relation = model.connections.find(item => item.id === id);
    return relation && binaryConnectionGeometry(relation, layout, scene.shapes)?.label;
  }
  const edge = scene.variableLinks.find(link => link.dependency?.id === id || link.influence?.id === id);
  const from = edge && scene.shapes.get(edge.from);
  const to = edge && scene.shapes.get(edge.to);
  return from && to && edgeGeometry(from, to, edge.route).pointAt(0.59);
}

const viewNames = { structure: "系统要素层", variables: "变量图" };
const OWNERSHIP_TRANSITION_MS = 520;

function fitFrame(bounds: DiagramScene["bounds"], size: Size): Frame {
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

function cameraTransform(camera: Camera) {
  return `translate(${camera.x} ${camera.y}) scale(${camera.scale})`;
}

function variableOrigins(model: SystemModel, structure: DrawnView, variables: DrawnView) {
  const anchors = structureAnchors(model, structure.scene, structure.layout);
  const origins = new Map<string, Point>();
  const from = structure.camera;
  const to = variables.camera;
  for (const variable of model.variables) {
    const anchor = anchors[variable.owner.type].get(variable.owner.id);
    if (!anchor || !variables.scene.shapes.has(variable.id)) continue;
    origins.set(variable.id, {
      x: (from.x + anchor.x * from.scale - to.x) / to.scale,
      y: (from.y + anchor.y * from.scale - to.y) / to.scale
    });
  }
  return origins;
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
  model, layouts: controlledLayouts, initialLayouts, view: controlledView, initialView = "variables",
  zoom = 1, selection: controlledSelection, initialSelection = null, onSelectionChange, onLayoutsChange, editing, className
}: SystemModelingCanvasProps) {
  const [localLayouts, setLocalLayouts] = useState(() => normalizeLayouts(
    controlledLayouts === undefined ? initialLayouts : initialLayouts ?? controlledLayouts
  ));
  const [startingView] = useState(initialView);
  const [localSelection, setLocalSelection] = useState(initialSelection);
  const [draft, setDraft] = useState<NodePosition | null>(null);
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [frames, setFrames] = useState<Partial<Record<ModelingView, Frame>>>({});
  const [dragging, setDragging] = useState(false);
  const [loopProgress, setLoopProgress] = useState<LoopProgress>(null);
  const [ownershipTransition, setOwnershipTransition] = useState<OwnershipTransition | null>(null);
  const stage = useRef<SVGSVGElement>(null);
  const lastDrawn = useRef<DrawnView | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const wire = useRef<{ pointer: number; id: string; start: Point; dragged: boolean } | null>(null);
  const [activeWire, setActiveWire] = useState<{ from: string; point: Point; target?: string } | null>(null);

  const view = (controlledView ?? startingView) === "structure" ? "structure" : "variables";
  const layouts = useMemo(() => controlledLayouts ? normalizeLayouts(controlledLayouts) : localLayouts, [controlledLayouts, localLayouts]);
  const displayedLayouts = useMemo(() => draft && draft.view === view ? moveNode(layouts, draft) : layouts, [draft, layouts, view]);
  const layout = displayedLayouts[view];
  const scene = useMemo(() => diagramScene(model, view, layout), [model, view, layout]);
  const frame = frames[view] ?? fitFrame(scene.bounds, size);
  const scale = Math.max(0.12, Math.min(2.8, frame.scale * zoom));
  const x = size.width / 2 - frame.center.x * scale;
  const y = size.height / 2 - frame.center.y * scale;
  const current: DrawnView = { view, layout, scene, camera: { x, y, scale } };
  const selection = controlledSelection === undefined ? localSelection : controlledSelection;
  const owner = selectionOwner(model, selection);
  const structureSelection = selection?.type === "variable" && owner ? { type: owner.type, id: owner.id } : selection;
  const transition = ownershipTransition?.to === view ? ownershipTransition : null;
  const activeLoop = view === "variables" && selection?.type === "loop" && layout.nodes[selection.id]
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

  useLayoutEffect(() => {
    const previous = lastDrawn.current;
    lastDrawn.current = { view, layout, scene, camera: { x, y, scale } };
    if (!previous || previous.view === view) return;
    const crossesLayers = (previous.view === "structure") !== (view === "structure");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setOwnershipTransition(crossesLayers && previous.scene.bounds && scene.bounds && !reduceMotion
      ? { from: previous, to: view } : null);
  }, [view, layout, scene, x, y, scale]);

  useEffect(() => {
    if (!transition) return;
    const timeout = window.setTimeout(() => {
      setOwnershipTransition(active => active === transition ? null : active);
    }, OWNERSHIP_TRANSITION_MS);
    return () => window.clearTimeout(timeout);
  }, [transition]);

  useEffect(() => setLoopProgress(startLoop(loopId)), [loopId]);

  useEffect(() => setActiveWire(null), [editing?.mode, editing?.startId]);

  useEffect(() => {
    if (!activeLoop || loopProgress?.id !== activeLoop.id || loopProgress.step >= activeLoop.influenceIds.length * 2) return;
    const timeout = window.setTimeout(() => {
      setLoopProgress({ id: loopProgress.id, step: loopProgress.step + 1 });
    }, 270);
    return () => window.clearTimeout(timeout);
  }, [activeLoop, loopProgress]);

  function select(next: ModelingSelection | null) {
    if (editing?.mode === "pan") return;
    if (controlledSelection === undefined) setLocalSelection(next);
    if (next?.type === "loop" && next.id === loopId) setLoopProgress(startLoop(loopId));
    onSelectionChange?.(next);
  }

  function viewportPoint(event: { clientX: number; clientY: number }) {
    const bounds = stage.current?.getBoundingClientRect();
    return { x: event.clientX - (bounds?.left ?? 0), y: event.clientY - (bounds?.top ?? 0) };
  }

  function worldPoint(point: Point) {
    return { x: (point.x - x) / scale, y: (point.y - y) / scale };
  }

  function wireTarget(event: ReactPointerEvent<SVGSVGElement>) {
    const hit = event.currentTarget.ownerDocument.elementFromPoint(event.clientX, event.clientY);
    return diagramTarget(hit)?.getAttribute("data-item-id") ?? undefined;
  }

  function startGesture(event: ReactPointerEvent<SVGSVGElement>) {
    if (transition || (event.button !== 0 && event.button !== 1) || gesture.current) return;
    suppressClick.current = false;
    const element = event.target as Element;
    if (event.button === 0 && editing?.mode === "connect") {
      const id = diagramTarget(element)?.getAttribute("data-item-id");
      if (id && !editing.startId && editing.startIds?.has(id)) wire.current = { pointer: event.pointerId, id, start: viewportPoint(event), dragged: false };
      return;
    }
    if (event.button === 0 && editing?.mode === "place") return;
    const mayMoveNode = event.button === 0 && editing?.mode !== "pan";
    const nodeId = mayMoveNode ? element.closest?.("[data-drag-id]")?.getAttribute("data-drag-id") ?? undefined : undefined;
    const nodeStart = nodeId ? layout.nodes[nodeId] : undefined;
    if (mayMoveNode && !nodeStart && element.closest?.("[data-diagram-item]")) return;
    if (event.button === 1) event.preventDefault();
    gesture.current = {
      pointer: event.pointerId, start: { x: event.clientX, y: event.clientY },
      view, frame, scale, nodeId, nodeStart, moved: false
    };
  }

  function renderDiagram(drawn: DrawnView, transferOrigins?: ReadonlyMap<string, Point>) {
    return <Diagram model={model} view={drawn.view} layout={drawn.layout} scene={drawn.scene}
      selection={drawn.view === "structure" ? structureSelection : selection} owner={owner}
      loopProgress={drawn.view === "variables" && loopProgress?.id === loopId ? loopProgress : null}
      scale={drawn.camera.scale} transferOrigins={transferOrigins} editable={Boolean(editing)} loopSteps={editing?.loopSteps}
      onSelect={transition ? undefined : select}/>;
  }

  const collapsing = view === "structure";
  const structure = transition && (collapsing ? current : transition.from);
  const variables = transition && (collapsing ? transition.from : current);

  function moveGesture(event: ReactPointerEvent<SVGSVGElement>) {
    const placement = viewportPoint(event);
    if (editing?.mode === "connect") {
      const currentWire = wire.current;
      if (currentWire?.pointer === event.pointerId && !currentWire.dragged
        && Math.hypot(placement.x - currentWire.start.x, placement.y - currentWire.start.y) >= 4) {
        currentWire.dragged = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      const from = currentWire?.dragged ? currentWire.id : editing.startId;
      if (from) setActiveWire({ from, point: worldPoint(placement), target: wireTarget(event) });
    }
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
    const currentWire = wire.current;
    if (currentWire?.pointer === event.pointerId) {
      wire.current = null;
      setActiveWire(null);
      if (currentWire.dragged) {
        suppressClick.current = true;
        const target = cancelled ? undefined : wireTarget(event);
        if (target && editing?.endIds?.has(target)) editing.onConnect(currentWire.id, target);
      }
    }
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

  const wirePoint = editing?.mode === "connect" ? activeWire : null;
  const wireOrigin = wirePoint && scene.shapes.get(wirePoint.from);
  const wireEnd = wirePoint && wirePoint.target && editing?.endIds?.has(wirePoint.target) ? scene.shapes.get(wirePoint.target) : undefined;
  const wireLine = wireOrigin && wirePoint && edgeGeometry(wireOrigin, wireEnd ?? { ...wirePoint.point, width: 0, height: 0 });
  const targets = editing?.mode !== "connect" ? undefined : wireOrigin || editing.startId ? editing.endIds : editing.startIds;
  const anchor = !transition && !dragging && editing?.renderSelection && selectionAnchor(model, current, selection);

  return (
    <div className={`sm-canvas ${className ?? ""}`} lang="zh-CN">
      <svg className={`sm-stage ${dragging ? "is-dragging" : ""}`} data-mode={editing?.mode}
        role="group" aria-label={`${model.name} · ${viewNames[view]}`} ref={stage}
        onPointerDown={startGesture} onPointerMove={moveGesture} onPointerUp={event => endGesture(event)}
        onPointerCancel={event => endGesture(event, true)} onLostPointerCapture={event => endGesture(event, true)}
        onPointerLeave={event => {
          if (!wire.current?.dragged) setActiveWire(null);
          if (!gesture.current?.moved) endGesture(event, true);
        }}
        onDoubleClick={editing?.mode === "select" ? event => {
          const item = diagramTarget(event.target);
          const id = item?.getAttribute("data-item-id");
          const type = item?.getAttribute("data-item-type") as ModelingSelection["type"] | null;
          if (id && type) editing.onRename({ type, id });
        } : undefined}
        onClickCapture={event => {
          if (suppressClick.current && event.detail > 0) {
            event.stopPropagation();
            suppressClick.current = false;
          } else if (event.detail > 0 && editing?.mode === "place" && !transition) {
            event.stopPropagation();
            const point = viewportPoint(event);
            setFrames(previous => ({ ...previous, [view]: frame }));
            editing.onPlace(worldPoint(point), point);
          }
        }}>
        {structure && variables ? (
          <g key={`${structure.view}/${variables.view}/${view}`}
            className="sm-ownership-transition" data-direction={collapsing ? "collapse" : "expand"} aria-hidden="true"
            style={{ "--sm-owner-duration": `${OWNERSHIP_TRANSITION_MS}ms` } as CSSProperties}>
            <g className="sm-structure-layer" transform={cameraTransform(structure.camera)}>{renderDiagram(structure)}</g>
            <g className="sm-variable-layer" transform={cameraTransform(variables.camera)}>
              {renderDiagram(variables, variableOrigins(model, structure, variables))}
            </g>
          </g>
        ) : (
          <g transform={cameraTransform(current.camera)}>{renderDiagram(current)}</g>
        )}
        {!transition && targets && <g className="sm-wire-preview" transform={cameraTransform(current.camera)} aria-hidden="true">
          {[...targets].map(id => {
            const shape = scene.shapes.get(id);
            if (!shape) return null;
            const active = id === wirePoint?.target;
            return <rect key={id} className={active ? "sm-wire-target is-active" : "sm-wire-target"}
              x={shape.x - shape.width / 2 - 4} y={shape.y - shape.height / 2 - 4} width={shape.width + 8} height={shape.height + 8}
              rx={shape.round ? (shape.width + 8) / 2 : 10}/>;
          })}
          {wireLine && <path className="sm-wire-path" d={wireLine.path}/>}
        </g>}
      </svg>
      {anchor && editing?.renderSelection?.({ x: anchor.x * scale + x, y: anchor.y * scale + y })}
    </div>
  );
}
