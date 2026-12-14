import React, { useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { ArrowRight, BetweenHorizontalEnd, ChevronDown, CircleDot, Focus, GitBranch, Hand, ListTree, Minus,
  MousePointer2, Plus, Redo2, Repeat2, Square, SquareDashed, Undo2, X, type LucideIcon } from "lucide-react";
import { SystemModelingCanvas } from "./SystemModelingCanvas";
import { applyModelingEdit, applyModelingPositions, modelingCollections, modelingItemId, type ModelingEdit } from "./editor-model";
import { connectEdit, eligibleEndpoints, isConnection, isPlacement, loopEdit, placementEdit, type EditorTool, type PlacementTool } from "./editor-tools";
import { selectionOwner } from "./ownership";
import type { Shape } from "./geometry";
import { itemLabel, labels, ModelForm, type EditorCollection } from "./ModelingInspectorForm";
import { type ModelingLayouts, type ModelingSelection, type ModelingView, type Point, type Port, type StructureOwner, type StructureSelection, type SystemModel } from "./model";
import "./system-modeling-editor.css";

const selectionCollections = { entity: "entities", connection: "connections", variable: "variables", loop: "loops",
  boundary: "boundaries", structureBoundary: "structureBoundaries", dependency: "dependencies", influence: "influences" } as const;

type ToolButtonProps = { label: string; icon: LucideIcon; onClick: () => void; pressed?: boolean; disabled?: boolean; text?: boolean };
function ToolButton({ label, icon: Icon, onClick, pressed, disabled, text }: ToolButtonProps) {
  return <button type="button" className="sme-tool" title={label} aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}>
    <Icon size={17} aria-hidden="true" />{text && <span>{label}</span>}
  </button>;
}

const toolItems: Record<EditorTool, { label: string; icon: LucideIcon }> = {
  select: { label: "选择", icon: MousePointer2 }, pan: { label: "平移", icon: Hand },
  entity: { label: "实体", icon: Square }, stock: { label: "存量", icon: Square }, auxiliary: { label: "辅助变量", icon: CircleDot },
  structureBoundary: { label: "系统边界", icon: SquareDashed },
  source: { label: "来源", icon: ArrowRight }, sink: { label: "去向", icon: ArrowRight },
  relation: { label: "连接", icon: BetweenHorizontalEnd }, pipe: { label: "流量管线", icon: ArrowRight },
  dependency: { label: "计算依赖", icon: ArrowRight }, influence: { label: "因果影响", icon: GitBranch }, loop: { label: "反馈回路", icon: Repeat2 }
};

type Inspector = ({ kind: "outline" } | { kind: "parameters"; owner: StructureOwner }
  | { kind: "item"; collection: EditorCollection; id: string; draft?: Record<string, unknown>; back?: StructureOwner }) & { anchored?: boolean };
type Pending = { kind: "placement"; tool: PlacementTool; point: Point; viewport: Point; parentId?: string }
  | { kind: "pipe"; from: string; to: string };

function OwnerSearch({ model, value, onChange }: { model: SystemModel; value: StructureOwner | undefined; onChange: (owner?: StructureOwner) => void }) {
  const id = useId();
  const owners = [...model.entities.map(item => ({ ...item, type: "entity" as const })), ...model.connections.map(item => ({ ...item, type: "connection" as const }))];
  const options = owners.map(owner => {
    const prefix = owner.type === "entity" ? "实体" : "连接";
    const duplicate = owners.some(item => item.id !== owner.id && item.type === owner.type && item.name === owner.name);
    return { owner, label: `${owner.name} · ${prefix}${duplicate ? ` · ${owner.id}` : ""}` };
  });
  const [query, setQuery] = useState(() => options.find(option => option.owner.id === value?.id)?.label ?? "");
  return <label className="sme-compact-field"><span>归属</span>
    <input aria-label="搜索归属" placeholder="搜索实体或连接" list={id} value={query} onChange={event => {
      const search = event.target.value;
      const picked = options.find(option => option.label === search)?.owner;
      setQuery(search);
      onChange(picked && { type: picked.type, id: picked.id });
    }} />
    <datalist id={id}>{options.map(option => <option value={option.label} key={option.owner.id} />)}</datalist>
  </label>;
}

function CreateAtPoint({ pending, model, defaultOwner, onCreate, onCancel }: {
  pending: Pending; model: SystemModel; defaultOwner?: StructureOwner;
  onCreate: (name: string, owner?: StructureOwner) => void; onCancel: () => void;
}) {
  const needsOwner = pending.kind === "pipe" || pending.tool === "stock" || pending.tool === "auxiliary";
  const [owner, setOwner] = useState(defaultOwner);
  const [error, setError] = useState("");
  const label = pending.kind === "pipe" ? "流量" : toolItems[pending.tool].label;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (!name) return setError("请输入名称。");
    if (needsOwner && !owner) return setError("请从搜索结果选择归属。");
    try { onCreate(name, owner); }
    catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
  }
  return <form className="sme-create sme-surface" onSubmit={submit} style={pending.kind === "placement" ? {
    "--sme-anchor-x": `${pending.viewport.x}px`, "--sme-anchor-y": `${pending.viewport.y}px`
  } as React.CSSProperties : undefined}>
    <div className="sme-create-row">
      <input autoFocus aria-label={`${label}名称`} name="name" placeholder={`${label}名称`} required />
      <button type="submit" className="sme-primary">创建</button>
      <ToolButton icon={X} label="取消创建" onClick={onCancel} />
    </div>
    {needsOwner && !defaultOwner && <OwnerSearch model={model} value={owner} onChange={setOwner} />}
    {error && <div className="sme-form-error" role="alert">{error}</div>}
  </form>;
}

function Rename({ name, onSave, onCancel }: { name: string; onSave: (name: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(name);
  const finished = useRef(false);
  function save() {
    if (finished.current) return;
    finished.current = true;
    if (text.trim()) onSave(text.trim());
    else onCancel();
  }
  return <form className="sme-rename sme-surface" onSubmit={event => { event.preventDefault(); save(); }}>
    <input autoFocus aria-label="名称" value={text} onFocus={event => event.currentTarget.select()} onChange={event => setText(event.target.value)}
      onBlur={save} onKeyDown={event => {
        if (event.key !== "Escape") return;
        finished.current = true;
        event.stopPropagation();
        onCancel();
      }} />
  </form>;
}

export type SystemModelingEditorProps = {
  model: SystemModel;
  layouts: ModelingLayouts;
  onEdit: (edit: ModelingEdit, candidate: { model: unknown; layouts: ModelingLayouts }) => void;
  onLayoutsChange: (layouts: ModelingLayouts) => void;
  onDeleteStructure?: (selection: StructureSelection) => void;
  history?: { undo?: () => void; redo?: () => void };
  saveStatus?: string;
};

export function SystemModelingEditor({ model, layouts, onEdit, onLayoutsChange, onDeleteStructure, history, saveStatus }: SystemModelingEditorProps) {
  const [view, setView] = useState<ModelingView>("structure");
  const [selection, setSelection] = useState<ModelingSelection | null>(null);
  const [lastOwner, setLastOwner] = useState<StructureOwner>();
  const [zoom, setZoom] = useState(1);
  const [frame, setFrame] = useState(0);
  const [tool, setTool] = useState<EditorTool>("select");
  const [inspector, setInspector] = useState<Inspector | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [more, setMore] = useState(false);
  const [from, setFrom] = useState<string>();
  const [pending, setPending] = useState<Pending>();
  const [loopSteps, setLoopSteps] = useState<string[]>([]);
  const [error, setError] = useState("");
  const editorRef = useRef<HTMLDivElement>(null);
  const mainTools: EditorTool[] = view === "structure" ? ["select", "pan", "entity", "relation", "structureBoundary"] : ["select", "pan", "stock", "auxiliary", "pipe", "influence"];
  const extraTools: EditorTool[] = view === "structure" ? [] : ["source", "sink", "dependency", "loop"];
  const endpoints = isConnection(tool) ? eligibleEndpoints(model, tool) : undefined;
  const selectedCollection = selection ? selectionCollections[selection.type] : undefined;
  const selected = selection && selectedCollection ? model[selectedCollection].find(item => modelingItemId(item) === selection.id) : undefined;
  const graphSelection = selected ? selection : null;
  const quickLink = view === "structure" && graphSelection?.type === "entity" ? "relation"
    : view === "variables" && selected && "kind" in selected && (selected.kind === "stock" || selected.kind === "source") ? "pipe"
    : view === "variables" && graphSelection?.type === "variable" ? "influence" : undefined;
  const activeOwner = selectionOwner(model, graphSelection);
  const retainedOwner = activeOwner ?? selectionOwner(model, lastOwner ?? null);
  const soleOwner: StructureOwner | undefined = model.entities.length + model.connections.length === 1
    ? model.entities[0] ? { type: "entity", id: model.entities[0].id } : { type: "connection", id: model.connections[0].id } : undefined;
  const defaultOwner = retainedOwner ? { type: retainedOwner.type, id: retainedOwner.id } : soleOwner;
  const lastLoopEdge = model.influences.find(link => link.id === loopSteps.at(-1));
  const hint = pending ? "" : isPlacement(tool) ? `点击画布放置${toolItems[tool].label}`
    : tool === "structureBoundary" ? "在画布拖出系统边界"
    : isConnection(tool) ? from ? "选择终点" : "从起点拖线，或依次点击两个端点"
    : tool === "loop" ? lastLoopEdge ? `已选 ${loopSteps.length} 段 · 继续选择下一段影响` : "按回路方向选择因果影响"
    : tool === "select" && !Object.keys(layouts[view].nodes).length ? `选择工具栏中的${view === "structure" ? "实体" : "存量"}开始建模` : "";

  function commit(edit: ModelingEdit, baseLayouts = layouts) {
    onEdit(edit, { model: applyModelingEdit(model, edit), layouts: applyModelingPositions(baseLayouts, edit) });
  }

  function chooseTool(next: EditorTool) {
    setTool(next);
    setFrom(undefined);
    setPending(undefined);
    setLoopSteps([]);
    setRenaming(false);
    setMore(false);
    setError("");
    if (next !== "select") setInspector(null);
  }

  function selectItem(next: ModelingSelection | null) {
    setSelection(next);
    setRenaming(false);
    const owner = selectionOwner(model, next);
    if (owner) setLastOwner({ type: owner.type, id: owner.id });
    if (next?.type === "structureBoundary") setInspector(null);
    else if (next) setInspector({ kind: "item", collection: selectionCollections[next.type], id: next.id, anchored: true });
    else if (inspector?.kind !== "outline") setInspector(null);
  }

  function connected(fromId: string, toId: string) {
    if (!isConnection(tool) || !endpoints?.end.has(toId)) return;
    try {
      if ((tool === "relation" || tool === "pipe") && fromId === toId) throw Error("请选择不同的终点。");
      const endpointOwner = model.variables.find(item => item.id === fromId)?.owner ?? model.variables.find(item => item.id === toId)?.owner;
      const owner = defaultOwner ?? endpointOwner;
      if (tool === "pipe" && !owner) {
        setPending({ kind: "pipe", from: fromId, to: toId });
        return;
      }
      const next = connectEdit(model, layouts, tool, fromId, toId, crypto.randomUUID(), owner);
      commit(next.edit);
      chooseTool("select");
      setSelection(next.selection);
    } catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
  }

  function completePending(name: string, owner?: StructureOwner) {
    if (!pending) return;
    const id = crypto.randomUUID();
    if (pending.kind === "placement") {
      const next = placementEdit(pending.tool, id, name, pending.point, owner, pending.parentId);
      commit(next.edit);
      setSelection(next.selection);
    } else {
      const next = connectEdit(model, layouts, "pipe", pending.from, pending.to, id, owner);
      if (next.edit.collection !== "batch") return;
      const [variable, pipe] = next.edit.edits;
      commit({ ...next.edit, edits: [{ ...variable, value: { ...variable.value, name } }, pipe] });
      setSelection(next.selection);
    }
    if (owner) setLastOwner(owner);
    chooseTool("select");
    editorRef.current?.focus();
  }

  function connectPorts(from: string, to: string, fromPort: Port, toPort?: Port) {
    try {
      const id = crypto.randomUUID();
      const next = connectEdit(model, layouts, "relation", from, to, id);
      const route = { from: fromPort, ...(toPort && { to: toPort }) };
      const structure = { ...layouts.structure, routes: { ...layouts.structure.routes, [id]: route } };
      commit(next.edit, { ...layouts, structure });
      selectItem(next.selection);
    } catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
  }

  function updateBoundary({ x, y, width, height }: Shape, id?: string) {
    const current = id ? model.structureBoundaries.find(boundary => boundary.id === id) : undefined;
    if (id && !current) return;
    const boundaryId = current?.id ?? crypto.randomUUID();
    try {
      commit({ collection: "structureBoundaries", id: boundaryId,
        value: { id: boundaryId, name: current?.name ?? "系统边界", width, height },
        position: { view: "structure", point: { x, y } } });
      chooseTool("select");
      selectItem({ type: "structureBoundary", id: boundaryId });
    } catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
  }

  function canvasSelection(next: ModelingSelection | null) {
    if (tool === "select") return selectItem(next);
    if (!next || pending) return;
    if (isConnection(tool)) {
      if (from) connected(from, next.id);
      else if (endpoints?.start.has(next.id)) setFrom(next.id);
      return;
    }
    if (tool !== "loop" || next.type !== "influence") return;
    const influence = model.influences.find(link => link.id === next.id);
    if (!influence || loopSteps.includes(next.id)) return;
    if (lastLoopEdge && lastLoopEdge.to !== influence.from) { setError("下一段影响需要从上一段的终点出发。"); return; }
    const steps = [...loopSteps, next.id];
    const edit = loopEdit(model, layouts, steps);
    if (edit) {
      try { commit(edit); chooseTool("select"); setSelection({ type: "loop", id: edit.id }); }
      catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
    } else { setError(""); setLoopSteps(steps); }
  }

  function keydown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      chooseTool("select");
      setInspector(null);
      editorRef.current?.focus();
      return;
    }
    if ((event.target as HTMLElement).closest("input, textarea, select, [contenteditable=true]")) return;
    if ((event.metaKey || event.ctrlKey) && ["z", "y"].includes(event.key.toLowerCase())) {
      const action = event.shiftKey || event.key.toLowerCase() === "y" ? history?.redo : history?.undo;
      if (action) { event.preventDefault(); event.stopPropagation(); chooseTool("select"); action(); }
    } else if (!event.metaKey && !event.ctrlKey && !event.altKey && (event.key === "v" || event.key === "h")) {
      chooseTool(event.key === "v" ? "select" : "pan");
    }
  }

  function showDetails(nextCollection: EditorCollection, id: string,
    { draft, back, anchored = inspector?.anchored }: { draft?: Record<string, unknown>; back?: StructureOwner; anchored?: boolean } = {},
  ) {
    setRenaming(false);
    setInspector({ kind: "item", collection: nextCollection, id, draft, back, anchored });
  }

  function renderInspector(): ReactNode {
    if (!inspector) return null;
    const heading = inspector.kind === "outline" ? "模型对象" : inspector.kind === "parameters" ? "参数" : labels[inspector.collection];
    let content: ReactNode;
    if (inspector.kind === "outline") {
      content = <><button type="button" className="sme-list-item" onClick={() => showDetails("model", model.id)}>{model.name}</button>
        {modelingCollections.map(collection => model[collection].length > 0 && <details className="sme-outline-section" key={collection}>
          <summary>{labels[collection]} <span>{model[collection].length}</span></summary>
          {model[collection].map(item => {
            const id = modelingItemId(item);
            return <button type="button" key={id} className="sme-list-item" onClick={() => {
              const type = (Object.keys(selectionCollections) as ModelingSelection["type"][]).find(key => selectionCollections[key] === collection);
              setSelection(type ? { type, id } : null);
              showDetails(collection, id);
            }}>{itemLabel(model, collection, id)}</button>;
          })}
        </details>)}</>;
    } else if (inspector.kind === "parameters") {
      const owner = inspector.owner;
      const parameters = model.parameters.filter(parameter => parameter.owner.type === owner.type && parameter.owner.id === owner.id);
      content = <>{parameters.map(parameter => <button type="button" key={parameter.id} className="sme-list-item"
        onClick={() => showDetails("parameters", parameter.id, { back: owner })}>{parameter.name}<small>{parameter.defaultValue} {parameter.unit}</small></button>)}
        <button type="button" className="sme-list-item" onClick={() => showDetails("parameters", crypto.randomUUID(), { draft: { owner }, back: owner })}><Plus size={15} />添加参数</button></>;
    } else {
      const { collection, id, draft, back } = inspector;
      const record = collection === "model" ? model : model[collection].find(item => modelingItemId(item) === id);
      const pipe = collection === "variables" && model.flows.find(flow => flow.variableId === id);
      const restore = () => setInspector(back ? { kind: "parameters", owner: back, anchored: inspector.anchored } : null);
      content = <>{collection === "entities" && record && <button type="button" className="sme-list-item"
        onClick={() => showDetails("entities", crypto.randomUUID(), { draft: { parentId: id } })}>添加子要素<Plus size={15} /></button>}
        {pipe && <button type="button" className="sme-list-item" onClick={() => showDetails("flows", id)}>管线起点与终点<ArrowRight size={14} /></button>}
        {(record || draft) && <ModelForm key={`${collection}/${id}/${JSON.stringify(record)}`} model={model} collection={collection}
          id={id} item={record ? { ...record } : undefined} draft={draft} onEdit={commit}
          onDone={nextId => {
            if (back) restore();
            else if (collection === "entities" && draft) selectItem({ type: "entity", id: nextId });
            else showDetails(collection, nextId);
          }} onCancel={restore} />}</>;
    }
    return <aside className={`sme-inspector sme-surface${inspector.anchored ? " is-anchored" : ""}`} aria-label={heading}>
      <div className="sme-inspector-header"><h3>{heading}</h3><ToolButton label="关闭详情" icon={X} onClick={() => setInspector(null)} /></div>
      {content}
    </aside>;
  }

  return <div ref={editorRef} className="sme-editor" tabIndex={-1} onKeyDown={keydown}>
    <header className="sme-header">
      <div className="sme-layers" role="group" aria-label="画板视图">
        {(["structure", "variables"] as const).map(layer => <button type="button" key={layer} aria-pressed={view === layer} onClick={() => {
          chooseTool("select"); setInspector(null); setView(layer);
        }}>{layer === "structure" ? "系统要素层" : "变量图"}</button>)}
      </div>
      <div className="sme-header-actions">
        {saveStatus && <span className="sme-status" role="status">{saveStatus}</span>}
        <ToolButton icon={ListTree} label="模型对象" pressed={inspector?.kind === "outline"}
          onClick={() => { chooseTool("select"); setInspector(inspector?.kind === "outline" ? null : { kind: "outline" }); }} />
      </div>
    </header>
    <div className="sme-stage">
      <SystemModelingCanvas key={frame} model={model} layouts={layouts} view={view} zoom={zoom} selection={graphSelection}
        onSelectionChange={canvasSelection} onLayoutsChange={next => {
          try { onLayoutsChange(next); } catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
        }}
        editing={{ mode: tool === "pan" ? "pan" : tool === "structureBoundary" ? "drawBoundary"
          : isPlacement(tool) && !pending ? "place" : isConnection(tool) && !pending ? "connect" : "select",
          startIds: endpoints?.start, endIds: endpoints?.end, startId: from, loopSteps,
          onPlace: (point, viewport, parentId) => { if (isPlacement(tool)) setPending({ kind: "placement", tool, point, viewport, parentId }); },
          onConnect: connected,
          onBoundaryChange: view === "structure" && !pending ? updateBoundary : undefined,
          onConnectPorts: view === "structure" && !pending ? connectPorts : undefined,
          onCreateEntity: view === "structure" && !pending ? (point, viewport, parentId) => {
            setSelection(null);
            setInspector(null);
            setPending({ kind: "placement", tool: "entity", point, viewport, parentId });
          } : undefined,
          onRename: next => {
            const record = model[selectionCollections[next.type]].find(item => modelingItemId(item) === next.id);
            if (tool === "select" && record && "name" in record) { selectItem(next); setRenaming(true); }
          },
          renderSelection: tool === "select" && graphSelection && selected ? anchor => <div className={`sme-anchor${inspector?.anchored && !renaming ? " has-inspector" : ""}`} style={{
            "--sme-anchor-x": `${anchor.x}px`, "--sme-anchor-y": `${anchor.y}px`
          } as React.CSSProperties}>
            {renaming && "name" in selected && selectedCollection ? <Rename key={graphSelection.id} name={selected.name} onCancel={() => setRenaming(false)} onSave={name => {
              try { if (name !== selected.name) commit({ collection: selectedCollection, id: graphSelection.id, value: { ...selected, name } }); }
              catch (issue) { setError(issue instanceof Error ? issue.message : String(issue)); }
              setRenaming(false);
              editorRef.current?.focus();
            }} /> : <div className="sme-quick sme-surface" role="group" aria-label="选中项操作">
              {"name" in selected && <button type="button" onClick={() => setRenaming(true)}>重命名</button>}
              {selectedCollection && graphSelection.type !== "structureBoundary" &&
                <button type="button" aria-expanded={inspector?.kind === "item" && inspector.anchored === true}
                onClick={() => showDetails(selectedCollection, graphSelection.id, { anchored: true })}>详情</button>}
              {activeOwner && <button type="button" onClick={() => setInspector({ kind: "parameters", owner: { type: activeOwner.type, id: activeOwner.id }, anchored: true })}>参数</button>}
              {quickLink && <button type="button" onClick={() => {
                chooseTool(quickLink); setFrom(graphSelection.id);
              }}>连线</button>}
              {onDeleteStructure && (graphSelection.type === "entity" || graphSelection.type === "connection" || graphSelection.type === "structureBoundary") &&
                <button type="button" className="sme-delete" onClick={() => onDeleteStructure(graphSelection)}>删除</button>}
            </div>}
            {inspector?.anchored && !renaming && renderInspector()}
          </div> : undefined }} />
      <div className="sme-tools sme-surface" role="group" aria-label="画板工具">
        {mainTools.map(id => <ToolButton key={id} {...toolItems[id]} pressed={tool === id} text={id !== "select" && id !== "pan"} onClick={() => chooseTool(id)} />)}
        {extraTools.length > 0 && <div className="sme-more">
          <ToolButton icon={ChevronDown} label={extraTools.includes(tool) ? toolItems[tool].label : "更多绘图工具"} pressed={more || extraTools.includes(tool)} onClick={() => setMore(!more)} />
          {more && <div className="sme-menu sme-surface" role="group" aria-label="更多绘图工具">
            {extraTools.map(id => <ToolButton key={id} {...toolItems[id]} pressed={tool === id} text onClick={() => chooseTool(id)} />)}
          </div>}
        </div>}
      </div>
      {hint && <p className="sme-hint" role="status">{hint}</p>}
      {pending && <CreateAtPoint pending={pending} model={model} defaultOwner={defaultOwner} onCreate={completePending} onCancel={() => chooseTool("select")} />}
      {!inspector?.anchored && renderInspector()}
      {error && <div className="sme-error-toast sme-surface" role="alert">{error}<ToolButton icon={X} label="关闭提示" onClick={() => setError("")} /></div>}
      <div className="sme-foot">
        <div className="sme-view-controls sme-surface" aria-label="缩放">
          <ToolButton label="缩小" icon={Minus} disabled={zoom <= 0.25} onClick={() => setZoom(Math.max(0.25, zoom / 1.25))} />
          <button type="button" className="sme-percent" aria-label="适应视图" title="适应视图" onClick={() => { setZoom(1); setFrame(frame + 1); }}>{Math.round(zoom * 100)}%</button>
          <ToolButton label="放大" icon={Plus} disabled={zoom >= 2.5} onClick={() => setZoom(Math.min(2.5, zoom * 1.25))} />
          <ToolButton label="适应画布" icon={Focus} onClick={() => { setZoom(1); setFrame(frame + 1); }} />
        </div>
        {history && <div className="sme-view-controls sme-surface" aria-label="编辑历史">
          <ToolButton label="撤销" icon={Undo2} disabled={!history.undo} onClick={() => { chooseTool("select"); history.undo?.(); }} />
          <ToolButton label="重做" icon={Redo2} disabled={!history.redo} onClick={() => { chooseTool("select"); history.redo?.(); }} />
        </div>}
      </div>
    </div>
  </div>;
}
