import React, { useState, type FormEvent, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { modelingItemId, type ModelingCollection, type ModelingEdit } from "./editor-model";
import { variableLabels, type SystemModel } from "./model";
import { descendantIds } from "./entity-hierarchy";

export const labels: Record<ModelingCollection | "model", string> = {
  model: "模型", entities: "实体", structureBoundaries: "系统边界", connections: "结构连接", variables: "变量", boundaries: "来源与去向",
  flows: "流量管线", dependencies: "计算依赖", influences: "因果影响", loops: "反馈回路", parameters: "参数"
};
export type EditorCollection = ModelingCollection | "model";
type Option = { value: string; label: string };
type Field = {
  name: string;
  label: string;
  type?: "number" | "textarea" | "checkbox" | "select" | "ordered" | "properties" | "parameter" | "owner";
  options?: Option[];
  required?: boolean;
  emptyLabel?: string;
  advanced?: boolean;
};
const nameField: Field = { name: "name", label: "名称", required: true };
const descriptionField: Field = { name: "description", label: "说明", type: "textarea" };
const unitField: Field = { name: "unit", label: "单位" };
const valueField: Field = { name: "defaultValue", label: "默认值", type: "parameter" };
const signOptions = [{ value: "+", label: "正向 (+)" }, { value: "−", label: "负向 (−)" }];

function namedOptions(items: readonly { id: string; name: string }[]): Option[] {
  return items.map(item => ({ value: item.id, label: item.name }));
}

export function itemLabel(model: SystemModel, collection: EditorCollection, id: string) {
  if (collection === "model") return model.name;
  const item = model[collection].find(candidate => modelingItemId(candidate) === id);
  if (!item) return id;
  if ("name" in item) return item.name;
  const nameOf = (endpoint: string) => model.variables.find(variable => variable.id === endpoint)?.name
    ?? model.boundaries.find(boundary => boundary.id === endpoint)?.name ?? endpoint;
  if ("variableId" in item) return `${nameOf(item.variableId)} · ${nameOf(item.from)} → ${nameOf(item.to)}`;
  return `${nameOf(item.from)} → ${nameOf(item.to)}${"sign" in item ? ` (${item.sign})` : ""}`;
}

function fieldsFor(model: SystemModel, collection: EditorCollection, item: Record<string, unknown> | undefined, currentId: string): Field[] {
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
    case "structureBoundaries": return [nameField];
    case "entities": {
      const descendants = descendantIds(model.entities, currentId);
      return [nameField, { name: "category", label: "类别" },
        { name: "parentId", label: "上级要素", type: "select", emptyLabel: "顶层要素",
          options: namedOptions(model.entities.filter(entity => !descendants.has(entity.id))) }, descriptionField];
    }
    case "connections": return [...named, ordered("participantIds", "参与实体", namedOptions(model.entities)),
      { name: "properties", label: "属性", type: "properties" }];
    case "variables": {
      const isStock = item?.kind === "stock";
      return [...named, unitField,
        { name: "initialValue", label: "初始值", type: "number", advanced: !isStock }, owner,
        { name: "formula", label: "公式", type: "textarea", advanced: isStock },
        { ...select("kind", "类型", Object.entries(variableLabels).map(([value, label]) => ({ value, label }))), advanced: true },
        { name: "fill", label: "存量填充比例", type: "number", advanced: true }];
    }
    case "boundaries": return [...named, select("kind", "类型", [{ value: "source", label: "来源" }, { value: "sink", label: "去向" }])];
    case "flows": return [
      ...(item ? [] : [select("variableId", "流量变量", namedOptions(model.variables.filter(variable => variable.kind === "flow"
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
  return <label className="sme-field" data-field={name}>
    <span>{label}</span>
    {options ? <select name={name} required={required} defaultValue={type === "owner" && initial ? JSON.stringify(initial) : text}>
      <option value="">{field.emptyLabel ?? "请选择…"}</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select> : type === "textarea" ? <textarea name={name} rows={2} defaultValue={text} />
      : <input name={name} required={required} type={type ?? "text"} step={type === "number" ? "any" : undefined}
        placeholder={name === "category" ? "未填写" : undefined} defaultValue={text} />}
  </label>;
}

export function ModelForm({ model, collection, id, item, draft, formId, nameInHeader, onEdit, onDone, onCancel, onDelete, actions }: {
  model: SystemModel;
  collection: EditorCollection;
  id: string;
  item: Record<string, unknown> | undefined;
  draft?: Record<string, unknown>;
  formId: string;
  nameInHeader: boolean;
  onEdit: (edit: ModelingEdit) => void;
  onDone: (id: string) => void;
  onCancel: () => void;
  onDelete?: () => void;
  actions?: ReactNode;
}) {
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const fields = fieldsFor(model, collection, item, id);
  const primary = fields.filter(field => !field.advanced && (!nameInHeader || field.name !== nameField.name));
  const advanced = fields.filter(field => field.advanced);
  const renderField = (field: Field) => <FormField key={field.name} field={field} initial={(item ?? draft)?.[field.name]} />;
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = { ...(item ?? draft) };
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
      if (onDelete) onDelete();
      else onEdit({ collection, id, value: null });
      onCancel();
    } catch (issue) {
      setConfirmDelete(false);
      setError(issue instanceof Error ? issue.message : String(issue));
    }
  }
  return <form id={formId} className="sme-form" onSubmit={submit}>
    {(primary.length > 0 || advanced.length > 0 || error) && <div className="sme-form-body">
      {primary.map(renderField)}
      {advanced.length > 0 && <details className="sme-form-advanced"><summary>更多属性</summary><div>{advanced.map(renderField)}</div></details>}
      {error && <div className="sme-error" role="alert">{error}</div>}
    </div>}
    <div className="sme-form-footer">
      {item && collection !== "model" && <button type="button" className="sme-delete" aria-label={confirmDelete ? "确认删除" : "删除"}
        title={confirmDelete ? undefined : "删除"} data-confirm={confirmDelete} onClick={deleteItem}>
        <Trash2 size={15} aria-hidden="true" />{confirmDelete && "确认删除"}
      </button>}
      <div className="sme-form-actions">
        {actions}
        <button type="submit" className="sme-primary">{item ? "应用" : "添加"}</button>
      </div>
    </div>
  </form>;
}
