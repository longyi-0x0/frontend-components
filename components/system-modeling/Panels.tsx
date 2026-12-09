import React, { useId, type ReactNode } from "react";
import { Icon } from "./Icons";
import { formatValue, ownerName, variableLabels, type ModelingSelection, type StructureOwner, type SystemModel } from "./model";

function Panel({ title, icon, open, onToggle, children }: {
  title: string;
  icon: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const contentId = useId();
  return (
    <section className="sm-panel">
      <button type="button" className="sm-panel-toggle" aria-expanded={open} aria-controls={contentId} onClick={onToggle}>
        <span className="sm-panel-icon"><Icon name={icon} size={16}/></span>
        <span>{title}</span>
        <span className="sm-panel-chevron"><Icon name="chevron" size={15}/></span>
      </button>
      <div id={contentId} hidden={!open}>{children}</div>
    </section>
  );
}

function Link({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button type="button" className="sm-link" onClick={onClick}>{children}<Icon name="locate" size={12}/></button>;
}

type PanelActions = {
  onVariable: (id: string) => void;
  onOwner: (owner: StructureOwner) => void;
};

export function ParametersPanel({ model, open, onToggle, onVariable, onOwner }: PanelActions & {
  model: SystemModel;
  open: boolean;
  onToggle: () => void;
}) {
  if (!model.parameters.length) return null;
  return (
    <Panel title="参数定义预览" icon="parameters" open={open} onToggle={onToggle}>
      {model.parameters.map(parameter => {
        const references = model.variables.filter(variable => parameter.variableIds.includes(variable.id));
        return (
          <article className="sm-parameter" key={parameter.id}>
            <div className="sm-parameter-heading"><h2>{parameter.name}</h2><span>默认值</span></div>
            <div className="sm-parameter-value"><strong>{formatValue(parameter.defaultValue)}</strong> {parameter.unit && <span>{parameter.unit}</span>}</div>
            <dl className="sm-fields">
              <dt>归属</dt>
              <dd><Link onClick={() => onOwner(parameter.owner)}>{ownerName(model, parameter.owner)}</Link></dd>
              <dt>引用</dt>
              <dd>{references.length ? references.map(variable => (
                <Link key={variable.id} onClick={() => onVariable(variable.id)}>{variable.name}</Link>
              )) : "无"}</dd>
            </dl>
          </article>
        );
      })}
    </Panel>
  );
}

export function DetailPanel({ model, selection, open, onToggle, onVariable, onOwner, onReplay }: PanelActions & {
  model: SystemModel;
  selection: ModelingSelection;
  open: boolean;
  onToggle: () => void;
  onReplay: () => void;
}) {
  let content: ReactNode;
  if (selection.type === "variable") {
    const variable = model.variables.find(item => item.id === selection.id);
    if (!variable) return null;
    const parameters = model.parameters.filter(item => item.variableIds.includes(variable.id));
    content = (
      <>
        <div className="sm-detail-heading"><h2>{variable.name}</h2><span>{variableLabels[variable.kind]}</span></div>
        {variable.description && <p>{variable.description}</p>}
        <dl className="sm-fields">
          <dt>归属</dt>
          <dd><Link onClick={() => onOwner(variable.owner)}>{ownerName(model, variable.owner)}</Link></dd>
          {variable.unit && <><dt>单位</dt><dd className="sm-mono">{variable.unit}</dd></>}
          {variable.initialValue !== undefined && <><dt>初值</dt><dd className="sm-mono">{formatValue(variable.initialValue)}</dd></>}
          {parameters.length > 0 && <><dt>参数</dt><dd>{parameters.map(item => <span key={item.id}>{item.name}</span>)}</dd></>}
        </dl>
        {variable.formula && <div className="sm-detail-formula">{variable.formula}</div>}
      </>
    );
  } else if (selection.type === "loop") {
    const loop = model.loops.find(item => item.id === selection.id);
    if (!loop) return null;
    const firstEdge = model.influences.find(edge => edge.id === loop.influenceIds[0]);
    const steps = firstEdge ? [firstEdge.from, ...loop.influenceIds.flatMap(id => {
      const edge = model.influences.find(item => item.id === id);
      return edge ? [edge.to] : [];
    })] : [];
    content = (
      <>
        <div className="sm-detail-heading"><h2>{loop.label} {loop.name}</h2><span>{loop.kind === "B" ? "平衡回路" : "强化回路"}</span></div>
        {loop.description && <p>{loop.description}</p>}
        <ol className="sm-loop-steps">{steps.map((id, index) => {
          const variable = model.variables.find(item => item.id === id);
          return variable && <li key={`${id}/${index}`}><Link onClick={() => onVariable(id)}>{variable.name}</Link></li>;
        })}</ol>
        <button className="sm-replay" type="button" onClick={onReplay}><Icon name="loop" size={15}/>重播回路</button>
      </>
    );
  } else {
    const entity = selection.type === "entity" ? model.entities.find(item => item.id === selection.id) : undefined;
    const connection = selection.type === "connection" ? model.connections.find(item => item.id === selection.id) : undefined;
    const item = entity ?? connection;
    if (!item) return null;
    const variables = model.variables.filter(variable => variable.owner.type === selection.type && variable.owner.id === item.id);
    const relations = entity ? model.connections.filter(relation => relation.participantIds.includes(entity.id)) : [];
    content = (
      <>
        <div className="sm-detail-heading"><h2>{item.name}</h2><span>{entity?.category ?? (connection ? "结构连接" : "系统要素")}</span></div>
        {item.description && <p>{item.description}</p>}
        <dl className="sm-fields">
          {connection && <>
            <dt>ID</dt><dd className="sm-mono">{connection.id}</dd>
            <dt>参与</dt><dd>{connection.participantIds.map(id => (
              <Link key={id} onClick={() => onOwner({ type: "entity", id })}>{ownerName(model, { type: "entity", id })}</Link>
            ))}</dd>
            {connection.properties?.map(property => <div className="sm-field-row" key={property.name}><dt>{property.name}</dt><dd>{property.value}</dd></div>)}
          </>}
          <dt>变量</dt><dd>{variables.length ? variables.map(variable => (
            <Link key={variable.id} onClick={() => onVariable(variable.id)}>{variable.name}</Link>
          )) : "无"}</dd>
          {relations.length > 0 && <><dt>连接</dt><dd>{relations.map(relation => (
            <Link key={relation.id} onClick={() => onOwner({ type: "connection", id: relation.id })}>{relation.name}</Link>
          ))}</dd></>}
        </dl>
      </>
    );
  }
  return (
    <Panel title="选中详情" icon="detail" open={open} onToggle={onToggle}>
      <article className="sm-detail">{content}</article>
    </Panel>
  );
}
