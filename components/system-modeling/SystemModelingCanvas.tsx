import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Diagram, type LoopProgress } from "./Diagram";
import { between, diagramScene, edgeGeometry } from "./geometry";
import { Icon } from "./Icons";
import { DetailPanel, ParametersPanel } from "./Panels";
import type { ModelingLayouts, ModelingSelection, ModelingView, Point, StructureOwner, SystemModel } from "./model";
import "./system-modeling.css";

export type SystemModelingCanvasProps = {
  model: SystemModel;
  initialLayouts: ModelingLayouts;
  initialView?: ModelingView;
  initialSelection?: ModelingSelection | null;
  onSelectionChange?: (selection: ModelingSelection | null) => void;
  onLayoutsChange?: (layouts: ModelingLayouts) => void;
  className?: string;
};

type Camera = Point & { scale: number };
type Size = { width: number; height: number };
type Gesture = {
  pointer: number;
  start: Point;
  camera: Camera;
  node?: { id: string; point: Point };
  moved: boolean;
};

const MIN_ZOOM = 0.12;
const MAX_ZOOM = 2.8;
const viewNames = { structure: "系统要素层", sfd: "存量流量图", cld: "因果回路图" };
const legends = {
  sfd: [["stock", "存量"], ["flow", "流量"], ["auxiliary", "辅助变量"], ["dependency", "计算依赖"]],
  cld: [["causal", "因果影响"], ["loop", "R 强化 · B 平衡"]],
  structure: [["layers", "系统要素"], ["connection", "结构连接"]]
};

function availableWidth(width: number, hasRail: boolean) {
  if (!hasRail || width < 700) return width;
  return width - (width >= 850 ? 330 : 280);
}

function fitCamera(bounds: ReturnType<typeof diagramScene>["bounds"], size: Size, hasRail: boolean): Camera {
  if (!bounds) return { x: 0, y: 0, scale: 1 };
  const width = availableWidth(size.width, hasRail);
  const scale = Math.max(MIN_ZOOM, Math.min(1.1,
    (width - (width >= 700 ? 118 : 76)) / Math.max(1, bounds.right - bounds.left),
    (size.height - 176) / Math.max(1, bounds.bottom - bounds.top)
  ));
  return {
    x: width * 0.5 - (bounds.left + bounds.right) / 2 * scale,
    y: size.height * 0.48 - (bounds.top + bounds.bottom) / 2 * scale,
    scale
  };
}

function scaleAt(camera: Camera, anchor: Point, factor: number): Camera {
  const scale = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, camera.scale * factor));
  return { x: anchor.x - (anchor.x - camera.x) * scale / camera.scale, y: anchor.y - (anchor.y - camera.y) * scale / camera.scale, scale };
}

function containsSelection(model: SystemModel, layouts: ModelingLayouts, view: ModelingView, selection: ModelingSelection | null) {
  if (!selection) return false;
  const { type, id } = selection;
  const nodes = layouts[view].nodes;
  if (type === "variable") return view !== "structure" && Boolean(nodes[id]) && model.variables.some(item => item.id === id);
  if (type === "loop") return view === "cld" && Boolean(nodes[id]) && model.loops.some(item => item.id === id);
  if (view !== "structure") return false;
  if (type === "entity") return Boolean(nodes[id]) && model.entities.some(item => item.id === id);
  const relation = model.connections.find(item => item.id === id);
  if (!relation) return false;
  const visible = relation.participantIds.filter(member => nodes[member]).length;
  return visible >= 2 && (relation.participantIds.length === 2 || Boolean(nodes[id]));
}

export function SystemModelingCanvas(props: SystemModelingCanvasProps) {
  return <ModelingCanvas key={props.model.id} {...props}/>;
}

function ModelingCanvas({
  model, initialLayouts, initialView = "sfd", initialSelection = null, onSelectionChange, onLayoutsChange, className
}: SystemModelingCanvasProps) {
  const [layouts, setLayouts] = useState(initialLayouts);
  const latestLayouts = useRef(layouts);
  const [view, setView] = useState<ModelingView>(initialView);
  const lastVariableView = useRef<"sfd" | "cld">(initialView === "cld" ? "cld" : "sfd");
  const lastVariable = useRef<string | null>(initialSelection?.type === "variable" ? initialSelection.id : null);
  const [selection, setSelection] = useState(() => containsSelection(model, initialLayouts, initialView, initialSelection) ? initialSelection : null);
  const [paramsOpen, setParamsOpen] = useState(true);
  const [detailsOpen, setDetailsOpen] = useState(true);
  const [loopProgress, setLoopProgress] = useState<LoopProgress>(
    selection?.type === "loop" ? { id: selection.id, step: Number.MAX_SAFE_INTEGER } : null
  );
  const [size, setSize] = useState<Size>({ width: 0, height: 0 });
  const [cameras, setCameras] = useState<Partial<Record<ModelingView, Camera>>>({});
  const [dragging, setDragging] = useState<"node" | "canvas" | null>(null);
  const stage = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const layout = layouts[view];
  const scene = useMemo(() => diagramScene(model, view, layout), [model, view, layout]);
  const hasRail = model.parameters.length > 0 || Boolean(selection);
  const camera = cameras[view] ?? fitCamera(scene.bounds, size, hasRail);
  const shownLoop = loopProgress && model.loops.find(item => item.id === loopProgress.id);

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

  useEffect(() => {
    if (!loopProgress || !shownLoop || loopProgress.step >= shownLoop.influenceIds.length * 2) return;
    const timeout = window.setTimeout(() => {
      setLoopProgress({ id: loopProgress.id, step: loopProgress.step + 1 });
    }, 270);
    return () => window.clearTimeout(timeout);
  }, [loopProgress, shownLoop]);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const anchor = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      const amount = event.deltaY * (event.deltaMode === 1 ? 17 : event.deltaMode === 2 ? size.height : 1);
      setCameras(previous => ({ ...previous, [view]: scaleAt(previous[view] ?? camera, anchor, Math.exp(-amount * 0.0016)) }));
    };
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => element.removeEventListener("wheel", handleWheel);
  }, [camera.x, camera.y, camera.scale, size.height, view]);

  const select = useCallback((next: ModelingSelection | null) => {
    setSelection(next);
    if (next?.type === "variable") lastVariable.current = next.id;
    if (next) setDetailsOpen(true);
    const skipMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setLoopProgress(next?.type === "loop" ? { id: next.id, step: skipMotion ? Number.MAX_SAFE_INTEGER : 0 } : null);
    onSelectionChange?.(next);
  }, [onSelectionChange]);

  function transition(next: ModelingView, requested: ModelingSelection | null, reveal = false) {
    if (next !== "structure") lastVariableView.current = next;
    const visible = containsSelection(model, layouts, next, requested) ? requested : null;
    setView(next);
    if (visible?.id !== selection?.id || visible?.type !== selection?.type) select(visible);
    else if (visible && reveal) setDetailsOpen(true);
    if (!reveal || !visible) return;
    const targetScene = next === view ? scene : diagramScene(model, next, layouts[next]);
    let target: Point | undefined = targetScene.shapes.get(visible.id) ?? targetScene.connections.get(visible.id);
    if (visible.type === "connection" && !target) {
      const relation = model.connections.find(item => item.id === visible.id);
      if (relation) {
        const from = targetScene.shapes.get(relation.participantIds[0]);
        const to = targetScene.shapes.get(relation.participantIds[1]);
        if (from && to) {
          const route = layouts[next].routes?.[relation.id];
          target = route ? edgeGeometry(from, to, route).pointAt(route.labelAt ?? 0.5) : between(from, to, 0.5);
        }
      }
    }
    if (!target) return;
    const horizontal = availableWidth(size.width, true);
    const current = cameras[next] ?? fitCamera(targetScene.bounds, size, true);
    const x = current.x + target.x * current.scale;
    const y = current.y + target.y * current.scale;
    if (x > 100 && x < horizontal - 100 && y > 115 && y < size.height - 95) return;
    setCameras(previous => ({ ...previous, [next]: {
      x: horizontal / 2 - target.x * current.scale,
      y: size.height * 0.48 - target.y * current.scale,
      scale: current.scale
    } }));
  }

  function switchView(next: ModelingView) {
    if (next === view) return;
    if (next === "structure") {
      const variable = selection?.type === "variable" ? model.variables.find(item => item.id === selection.id) : undefined;
      transition(next, variable?.owner ?? null, Boolean(variable));
      return;
    }
    const variable = selection?.type === "variable" ? selection.id : lastVariable.current;
    transition(next, variable ? { type: "variable", id: variable } : null);
  }

  function locateVariable(id: string) {
    const requested = { type: "variable", id } as const;
    const preferred = lastVariableView.current;
    const next = containsSelection(model, layouts, preferred, requested) ? preferred : preferred === "sfd" ? "cld" : "sfd";
    if (containsSelection(model, layouts, next, requested)) transition(next, requested, true);
  }

  function locateOwner(owner: StructureOwner) {
    if (containsSelection(model, layouts, "structure", owner)) transition("structure", owner, true);
  }

  function zoom(factor: number) {
    const anchor = { x: availableWidth(size.width, hasRail) / 2, y: size.height * 0.48 };
    setCameras(previous => ({ ...previous, [view]: scaleAt(previous[view] ?? camera, anchor, factor) }));
  }

  function startGesture(event: ReactPointerEvent<SVGSVGElement>) {
    if ((event.button !== 0 && event.button !== 1) || gesture.current) return;
    suppressClick.current = false;
    if (!(event.target instanceof Element)) return;
    const nodeId = event.button === 0 ? event.target.closest("[data-drag-id]")?.getAttribute("data-drag-id") : null;
    const point = nodeId ? layout.nodes[nodeId] : undefined;
    if (event.button === 0 && !point && event.target.closest("[data-diagram-item]")) return;
    if (event.button === 1) event.preventDefault();
    gesture.current = {
      pointer: event.pointerId, start: { x: event.clientX, y: event.clientY }, camera,
      node: nodeId && point ? { id: nodeId, point } : undefined, moved: false
    };
  }

  function moveGesture(event: ReactPointerEvent<SVGSVGElement>) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    const dx = event.clientX - current.start.x;
    const dy = event.clientY - current.start.y;
    if (!current.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      current.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(current.node ? "node" : "canvas");
      if (current.node) setCameras(previous => ({ ...previous, [view]: current.camera }));
    }
    if (current.node) {
      const previous = latestLayouts.current;
      const next = { ...previous, [view]: {
        ...previous[view],
        nodes: {
          ...previous[view].nodes,
          [current.node.id]: { x: current.node.point.x + dx / current.camera.scale, y: current.node.point.y + dy / current.camera.scale }
        }
      } };
      latestLayouts.current = next;
      setLayouts(next);
    } else {
      setCameras(previous => ({ ...previous, [view]: {
        ...current.camera, x: current.camera.x + dx, y: current.camera.y + dy
      } }));
    }
  }

  function endGesture(event: ReactPointerEvent<SVGSVGElement>, cancelled = false) {
    const current = gesture.current;
    if (!current || current.pointer !== event.pointerId) return;
    gesture.current = null;
    setDragging(null);
    suppressClick.current = current.moved;
    if (current.node && current.moved) onLayoutsChange?.(latestLayouts.current);
    if (!cancelled && !current.node && !current.moved && event.button === 0) {
      lastVariable.current = null;
      select(null);
    }
  }

  return (
    <div className={`sm-canvas ${className ?? ""}`} lang="zh-CN">
      <header className="sm-header">
        <div className="sm-brand">
          <span className="sm-brand-mark"><Icon name="model" size={24}/></span>
          <div><div className="sm-brand-caption">系统建模画布</div><h1>{model.name}</h1></div>
        </div>
        <div className="sm-view-controls">
          <div className="sm-segment sm-layer-switch" role="group" aria-label="模型图层">
            <button type="button" aria-pressed={view === "structure"} onClick={() => switchView("structure")}><Icon name="layers" size={16}/>系统要素层</button>
            <button type="button" aria-pressed={view !== "structure"} onClick={() => switchView(lastVariableView.current)}><Icon name="variables" size={16}/>变量层</button>
          </div>
          {view !== "structure" && (
            <div className="sm-view-switch">
              <div className="sm-segment" role="group" aria-label="变量视图">
                <button type="button" aria-pressed={view === "sfd"} onClick={() => switchView("sfd")}>存量流量</button>
                <button type="button" aria-pressed={view === "cld"} onClick={() => switchView("cld")}>因果回路</button>
              </div>
            </div>
          )}
        </div>
      </header>

      <div className={`sm-workbench ${dragging ? "is-dragging" : ""}`}>
        <svg className="sm-stage" role="group" aria-label={viewNames[view]} ref={stage}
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
          <g transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`}>
            <Diagram model={model} view={view} layout={layout} scene={scene} selection={selection}
              loopProgress={loopProgress} scale={camera.scale} onSelect={select}/>
          </g>
        </svg>
        {scene.bounds ? (
          <ul className="sm-legend" aria-label="图例">
            {legends[view].map(([icon, name]) => <li key={icon}><Icon name={icon} size={19}/>{name}</li>)}
          </ul>
        ) : (
          <div className="sm-empty">
            <span><Icon name="model" size={28}/></span>
            <h2>此视图暂无内容</h2>
            <p>{view === "structure" ? "系统要素与结构连接将显示在这里。" : "此处会显示配置到当前视图的变量。"}</p>
          </div>
        )}
        {hasRail && (
          <aside className="sm-rail" aria-label="模型信息">
            {selection && <DetailPanel model={model} selection={selection} open={detailsOpen} onToggle={() => setDetailsOpen(open => !open)}
              onOwner={locateOwner} onVariable={locateVariable} onReplay={() => select(selection)}/>}
            <ParametersPanel model={model} open={paramsOpen} onToggle={() => setParamsOpen(open => !open)}
              onOwner={locateOwner} onVariable={locateVariable}/>
          </aside>
        )}
        <div className="sm-hint"><Icon name="move" size={15}/><span>拖动平移<span className="sm-hint-divider">·</span>滚轮缩放</span></div>
        <div className="sm-zoom" role="group" aria-label="画布缩放">
          <button type="button" title="缩小" aria-label="缩小" disabled={camera.scale <= MIN_ZOOM} onClick={() => zoom(1 / 1.2)}><Icon name="minus" size={16}/></button>
          <output aria-label="缩放比例">{Math.round(camera.scale * 100)}%</output>
          <button type="button" title="放大" aria-label="放大" disabled={camera.scale >= MAX_ZOOM} onClick={() => zoom(1.2)}><Icon name="plus" size={16}/></button>
          <span className="sm-zoom-divider"/>
          <button type="button" title="适应画布" aria-label="适应画布" onClick={() => setCameras(previous => ({ ...previous, [view]: undefined }))}><Icon name="fit" size={16}/></button>
        </div>
      </div>
    </div>
  );
}
