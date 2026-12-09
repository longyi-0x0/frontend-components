import React, { useState, type FormEvent } from "react";
import { SystemModelingCanvas } from "./SystemModelingCanvas";
import { modelingCollections, modelingItemId, type ModelingCollection, type ModelingEdit } from "./editor-model";
import { variableLabels, type ModelingLayouts, type ModelingSelection, type ModelingView, type SystemModel } from "./model";
import "./system-modeling-editor.css";

const labels: Record<ModelingCollection | "model", string> = {
  model: "模型", entities: "实体", connections: "结构连接", variables: "变量", boundaries: "来源与去向",
  flows: "流量管线", dependencies: "计算依赖", influences: "因果影响", loops: "反馈回路", parameters: "参数"
};
const selectionTypes = { entities: "entity", connections: "connection", variables: "variable", loops: "loop" } as const;
const selectionCollections = { entity: "entities", connection: "connections", variable: "variables", loop: "loops" } as const;

type EditorCollection = ModelingCollection | "model";
type Option = { value: string; label: string };
type Field = {
  name: string;
  label: string;
  type?: "number" | "textarea" | "checkbox" | "select" | "ordered" | "properties" | "parameter" | "owner";
  options?: Option[];
  required?: boolean;
};
const nameField: Field = { name: "name", label: "名称", required: true };
const descriptionField: Field = { name: "description", label: "说明", type: "textarea" };
const unitField: Field = { name: "unit", label: "单位" };
const valueField: Field = { name: "defaultValue", label: "默认值", type: "parameter" };
const signOptions = [{ value: "+", label: "正向 (+)" }, { value: "−", label: "负向 (−)" }];

function namedOptions(items: readonly { id: string; name: string }[]): Option[] {
  return items.map(item => ({ value: item.id, label: item.name }));
}

function itemLabel(model: SystemModel, collection: EditorCollection, id: string) {
  if (collection === "model") return model.name;
  const item = model[collection].find(candidate => modelingItemId(candidate) === id);
  if (!item) return id;
  if ("name" in item) return item.name;
  const nameOf = (endpoint: string) => model.variables.find(variable => variable.id === endpoint)?.name
    ?? model.boundaries.find(boundary => boundary.id === endpoint)?.name ?? endpoint;
  if ("variableId" in item) return `${nameOf(item.variableId)} · ${nameOf(item.from)} → ${nameOf(item.to)}`;
  return `${nameOf(item.from)} → ${nameOf(item.to)}${"sign" in item ? ` (${item.sign})` : ""}`;
}

function fieldsFor(model: SystemModel, collection: EditorCollection, editing: boolean, currentId: string): Field[] {
  const named = [nameField, descriptionField];
  const select = (name: string, label: string, options: Option[]): Field => ({ name, label, options, type: "select", required: true });
  const ordered = (name: string, label: string, options: Option[]): Field => ({ name, label, options, type: "ordered" });
  const endpoint = (name: string, label: string, options = namedOptions(model.variables)) => select(name, label, options);
  const owner: Field = { name: "owner", label: "归属", type: "owner", required: true, options: [
    ...model.entities.map(item => ({ value: JSON.stringify({ type: "entity", id: item.id }), label: `实体 · ${item.name}` })),
    ...model.connections.map(item => ({ value: JSON.stringify({ type: "connection", id: item.id }), label: `连接 · ${item.name}` }))
  ] };
  switch (collection) {
    case "model": return named;
    case "entities": return [...named, { name: "category", label: "类别" }];
    case "connections": return [...named, ordered("participantIds", "参与实体", namedOptions(model.entities)),
      { name: "properties", label: "属性", type: "properties" }];
    case "variables": return [...named,
      select("kind", "类型", Object.entries(variableLabels).map(([value, label]) => ({ value, label }))), owner, unitField,
      { name: "initialValue", label: "初始值", type: "number" }, { name: "fill", label: "存量图标填充比例 (0–1)", type: "number" },
      { name: "formula", label: "公式", type: "textarea" }];
    case "boundaries": return [...named, select("kind", "类型", [{ value: "source", label: "来源" }, { value: "sink", label: "去向" }])];
    case "flows": return [
      ...(editing ? [] : [select("variableId", "流量变量", namedOptions(model.variables.filter(variable => variable.kind === "flow"
        && !model.flows.some(flow => flow.variableId === variable.id && flow.variableId !== currentId))))]),
      endpoint("from", "起点", namedOptions([...model.variables.filter(variable => variable.kind === "stock"), ...model.boundaries.filter(item => item.kind === "source")])),
      endpoint("to", "终点", namedOptions([...model.variables.filter(variable => variable.kind === "stock"), ...model.boundaries.filter(item => item.kind === "sink")]))];
    case "dependencies": return [endpoint("from", "来源变量"), endpoint("to", "依赖变量")];
    case "influences": return [endpoint("from", "原因变量"), endpoint("to", "结果变量"), select("sign", "方向", signOptions),
      { name: "delay", label: "存在延迟", type: "checkbox" }];
    case "loops": return [...named, { name: "label", label: "回路标识", required: true },
      select("kind", "类型", [{ value: "R", label: "增强回路 (R)" }, { value: "B", label: "平衡回路 (B)" }]),
      ordered("influenceIds", "按顺序选择因果影响", model.influences.map(item => ({ value: item.id, label: itemLabel(model, "influences", item.id) })))];
    case "parameters": return [...named, owner, unitField, valueField, ordered("variableIds", "关联变量", namedOptions(model.variables))];
  }
}

function readField(data: FormData, field: Field) {
  const { name, type } = field;
  const value = String(data.get(name) ?? "");
  switch (type) {
    case "ordered": return data.getAll(name).map(String);
    case "properties": {
      const values = data.getAll(`${name}-value`);
      return data.getAll(`${name}-name`).map((key, index) => ({ name: String(key).trim(), value: String(values[index]) }));
    }
    case "number": return value === "" ? undefined : Number(value);
    case "parameter": return data.get(`${name}-type`) === "number" ? Number(value) : value;
    case "checkbox": return data.has(name);
    case "owner": return value ? JSON.parse(value) : undefined;
    case "textarea": return value || undefined;
    default: return name === "unit" ? value.trim() : value.trim() || undefined;
  }
}

function OrderedField({ field, initial }: { field: Field; initial: string[] }) {
  const [values, setValues] = useState(initial);
  const available = (field.options ?? []).filter(item => !values.includes(item.value));
  return <div className="sme-field">
    <span>{field.label}</span>
    {values.map((value, index) => <div className="sme-row" key={value}>
      <input name={field.name} value={value} type="hidden" />
      <span>{field.options?.find(item => item.value === value)?.label ?? value}</span>
      <button type="button" aria-label={`上移第 ${index + 1} 项`} disabled={index === 0} onClick={() => {
        const next = [...values];
        [next[index - 1], next[index]] = [next[index], next[index - 1]];
        setValues(next);
      }}>上移</button>
      <button type="button" aria-label={`移除第 ${index + 1} 项`} onClick={() => setValues(values.filter(item => item !== value))}>移除</button>
    </div>)}
    <select aria-label={`添加${field.label}`} value="" disabled={!available.length} onChange={event => setValues([...values, event.target.value])}>
      <option value="">{available.length ? "添加一项…" : "没有可添加的项"}</option>
      {available.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </div>;
}

function PropertiesField({ field, initial }: { field: Field; initial: { name: string; value: string }[] }) {
  const [items, setItems] = useState(() => initial.map((item, id) => ({ ...item, id })));
  const [nextId, setNextId] = useState(initial.length);
  return <div className="sme-field">
    <span>{field.label}</span>
    {items.map(item => <div className="sme-row sme-property" key={item.id}>
      <input name={`${field.name}-name`} aria-label="属性名称" placeholder="名称" required defaultValue={item.name} />
      <textarea rows={1} name={`${field.name}-value`} aria-label="属性值" placeholder="值" defaultValue={item.value} />
      <button type="button" onClick={() => setItems(items.filter(row => row.id !== item.id))}>移除</button>
    </div>)}
    <button type="button" onClick={() => {
      setItems([...items, { name: "", value: "", id: nextId }]);
      setNextId(nextId + 1);
    }}>添加属性</button>
  </div>;
}

function ParameterField({ field, initial }: { field: Field; initial: unknown }) {
  const [type, setType] = useState(typeof initial === "string" ? "text" : "number");
  const [value, setValue] = useState(String(initial ?? ""));
  return <div className="sme-field">
    <span>{field.label}</span>
    <div className="sme-row">
      <select aria-label="默认值类型" name={`${field.name}-type`} value={type} onChange={event => setType(event.target.value)}>
        <option value="number">数值</option><option value="text">文本</option>
      </select>
      {type === "number" ? <input aria-label={field.label} name={field.name} type="number" step="any" required
        value={value} onChange={event => setValue(event.target.value)} />
        : <textarea aria-label={field.label} name={field.name} rows={1} value={value} onChange={event => setValue(event.target.value)} />}
    </div>
  </div>;
}

function FormField({ field, initial }: { field: Field; initial: unknown }) {
  const { name, type, label, options, required } = field;
  if (type === "ordered") return <OrderedField field={field} initial={Array.isArray(initial) ? initial : []} />;
  if (type === "properties") return <PropertiesField field={field} initial={Array.isArray(initial) ? initial : []} />;
  if (type === "parameter") return <ParameterField field={field} initial={initial} />;
  if (type === "checkbox") return <label className="sme-row"><input type="checkbox" name={name} defaultChecked={initial === true} /> {label}</label>;
  const text = String(initial ?? "");
  return <label className="sme-field">
    <span>{label}</span>
    {options ? <select name={name} required={required} defaultValue={type === "owner" && initial ? JSON.stringify(initial) : text}>
      <option value="">请选择…</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select> : type === "textarea" ? <textarea name={name} rows={2} defaultValue={text} />
      : <input name={name} required={required} type={type ?? "text"} step={type === "number" ? "any" : undefined} defaultValue={text} />}
  </label>;
}

function ModelForm({ model, collection, id, item, onEdit, onDone, onCancel }: {
  model: SystemModel;
  collection: EditorCollection;
  id: string;
  item: Record<string, unknown> | undefined;
  onEdit: (edit: ModelingEdit) => void;
  onDone: (id: string) => void;
  onCancel: () => void;
}) {
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fields = fieldsFor(model, collection, Boolean(item), id);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = { ...item };
    for (const field of fields) {
      const input = readField(form, field);
      if (input === undefined) delete value[field.name];
      else value[field.name] = input;
    }
    if (collection !== "flows" && collection !== "model") value.id = id;
    const itemId = collection === "flows" ? String(value.variableId) : id;
    try {
      onEdit({ collection, id: itemId, value });
      setError("");
      onDone(itemId);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : String(issue));
    }
  }
  function deleteItem() {
    if (!confirmDelete) return setConfirmDelete(true);
    try {
      onEdit({ collection, id, value: null });
      onCancel();
    } catch (issue) {
      setConfirmDelete(false);
      setError(issue instanceof Error ? issue.message : String(issue));
    }
  }
  return <form className="sme-form" onSubmit={submit}>
    {fields.map(field => <FormField key={field.name} field={field} initial={item?.[field.name]} />)}
    {error && <div className="sme-error" role="alert">{error}</div>}
    <div className="sme-row">
      <button type="submit" className="mod-cta">{item ? "应用修改" : "添加"}</button>
      {collection !== "model" && <button type="button" onClick={onCancel}>返回列表</button>}
      {item && collection !== "model" && <button type="button" className="sme-delete" onClick={deleteItem}>
        {confirmDelete ? "确认删除" : "删除"}
      </button>}
    </div>
  </form>;
}

export type SystemModelingEditorProps = {
  model: SystemModel;
  layouts: ModelingLayouts;
  onEdit: (edit: ModelingEdit) => void;
  onLayoutsChange: (layouts: ModelingLayouts) => void;
  saveStatus?: string;
};

export function SystemModelingEditor({ model, layouts, onEdit, onLayoutsChange, saveStatus }: SystemModelingEditorProps) {
  const [view, setView] = useState<ModelingView>("structure");
  const [selection, setSelection] = useState<ModelingSelection | null>(null);
  const [zoom, setZoom] = useState(1);
  const [frame, setFrame] = useState(0);
  const [collection, setCollection] = useState<EditorCollection>("entities");
  const [id, setId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const modelItem = collection === "model" ? model : id && !creating ? model[collection].find(item => modelingItemId(item) === id) : undefined;
  const formId = collection === "model" ? model.id : id;
  function showItem(nextCollection: EditorCollection, nextId: string | null, create = false) {
    setCollection(nextCollection);
    setId(nextId);
    setCreating(create);
    setPanelOpen(true);
    const type = nextCollection in selectionTypes ? selectionTypes[nextCollection as keyof typeof selectionTypes] : null;
    setSelection(type && nextId && !create ? { type, id: nextId } : null);
  }
  return <div className="sme-editor">
    <header className="sme-toolbar">
      <div className="sme-row" aria-label="画板视图">
        <button type="button" aria-pressed={view === "structure"} onClick={() => setView("structure")}>系统要素层</button>
        <button type="button" aria-pressed={view === "variables"} onClick={() => setView("variables")}>变量图</button>
      </div>
      <div className="sme-row">
        <button type="button" aria-label="缩小" disabled={zoom <= 0.25} onClick={() => setZoom(Math.max(0.25, zoom / 1.25))}>−</button>
        <button type="button" onClick={() => { setZoom(1); setFrame(frame + 1); }}>适应视图</button>
        <button type="button" aria-label="放大" disabled={zoom >= 2.5} onClick={() => setZoom(Math.min(2.5, zoom * 1.25))}>+</button>
        <button type="button" aria-expanded={panelOpen} onClick={() => setPanelOpen(!panelOpen)}>属性</button>
      </div>
      {saveStatus && <span className="sme-status" role="status">{saveStatus}</span>}
    </header>
    <div className={`sme-workspace${panelOpen ? " sme-panel-open" : ""}`}>
      <div className="sme-stage">
        <SystemModelingCanvas key={frame} model={model} layouts={layouts} view={view} zoom={zoom} selection={selection}
          onSelectionChange={next => {
            if (next) showItem(selectionCollections[next.type], next.id);
            else setSelection(null);
          }} onLayoutsChange={onLayoutsChange} />
        {!Object.keys(layouts[view].nodes).length && <p className="sme-empty">{view === "structure" ? "在属性面板添加实体，开始建模。" : "在属性面板添加变量或边界。"}</p>}
      </div>
      {panelOpen && <aside className="sme-panel" aria-label="模型属性">
        <div className="sme-row sme-section">
          <label className="sme-field">
            <span>编辑对象</span>
            <select value={collection} onChange={event => showItem(event.target.value as EditorCollection, null)}>
              <option value="model">{labels.model}</option>
              {modelingCollections.map(key => <option key={key} value={key}>{labels[key]}</option>)}
            </select>
          </label>
          {collection !== "model" && <button type="button" onClick={() => showItem(collection, crypto.randomUUID(), true)}>新建</button>}
        </div>
        {formId && (modelItem || creating) ? <ModelForm key={`${collection}/${formId}/${JSON.stringify(modelItem)}`}
          model={model} collection={collection} id={formId} item={modelItem ? { ...modelItem } : undefined} onEdit={onEdit}
          onDone={nextId => showItem(collection, nextId)} onCancel={() => showItem(collection, null)} />
          : collection !== "model" && (model[collection].length ? <ul className="sme-list">
            {model[collection].map(item => {
              const itemId = modelingItemId(item);
              return <li key={itemId}><button type="button" onClick={() => showItem(collection, itemId)}>{itemLabel(model, collection, itemId)}</button></li>;
            })}
          </ul> : <p>暂无{labels[collection]}。</p>)}
      </aside>}
    </div>
  </div>;
}
