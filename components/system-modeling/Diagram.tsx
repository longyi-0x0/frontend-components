import React, { useId, type CSSProperties, type ReactNode } from "react";
import { between, edgeGeometry, portPoint, REGION_RADIUS, valveSegments, type DiagramScene, type Shape } from "./geometry";
import { formatValue, variableLabels, type DiagramLayout, type ModelingSelection, type ModelingView, type Point, type Port, type SystemModel } from "./model";
import { OwnerGuide } from "./OwnerGuide";
import { sameOwner, type NamedOwner } from "./ownership";

export type LoopProgress = { id: string; step: number } | null;

type DiagramProps = {
  model: SystemModel;
  view: ModelingView;
  layout: DiagramLayout;
  scene: DiagramScene;
  selection: ModelingSelection | null;
  owner?: NamedOwner;
  loopProgress: LoopProgress;
  scale: number;
  transferOrigins?: ReadonlyMap<string, Point>;
  onSelect?: (selection: ModelingSelection) => void;
  onToggleEntity?: (id: string) => void;
  connectRegions?: boolean;
  editable?: boolean;
  showEntityPorts?: boolean;
  resizeStructureBoundaries?: boolean;
  loopSteps?: readonly string[];
};

function label(value: string, max: number) {
  const characters = Array.from(value);
  return characters.length <= max ? value : `${characters.slice(0, max - 1).join("")}…`;
}

function ZoomLabel({ lines, y }: { lines: readonly string[]; y: number }) {
  if (!lines.length) return null;
  return (
    <text className="sm-zoom-label" textAnchor="middle">
      {lines.map((line, index) => <tspan key={index} x="0" y={y + index * 15}>{label(line, 44)}</tspan>)}
    </text>
  );
}

function Item({ children, id, type, name, active, move, className = "", onSelect, showTitle = true }: {
  children: ReactNode;
  id: string;
  type: ModelingSelection["type"];
  name: string;
  active: boolean;
  move?: boolean;
  className?: string;
  showTitle?: boolean;
  onSelect: DiagramProps["onSelect"];
}) {
  const select = onSelect && (() => onSelect({ type, id }));
  return (
    <g role={select ? "button" : undefined} tabIndex={select ? 0 : undefined}
      aria-label={select ? name : undefined} aria-pressed={select ? active : undefined}
      data-diagram-item={select ? "" : undefined} data-drag-id={select && move ? id : undefined} data-item-id={id} data-item-type={type}
      className={`sm-item ${active ? "is-selected" : ""} ${className}`}
      onClick={select} onKeyDown={select && (event => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        select();
      })}>
      {showTitle && <title>{name}</title>}
      {children}
    </g>
  );
}

function FlowArrow({ a, b }: { a: Point; b: Point }) {
  const { x, y } = between(a, b, 0.57);
  const angle = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI;
  return <path transform={`translate(${x} ${y}) rotate(${angle})`} d="M-5 -4.4 2 0-5 4.4Z" className="sm-flow-arrow" />;
}

function DelayMark({ geometry }: { geometry: ReturnType<typeof edgeGeometry> }) {
  const delay = geometry.pointAt(0.44);
  const tangent = geometry.pointAt(0.45);
  const angle = Math.atan2(tangent.y - delay.y, tangent.x - delay.x) * 180 / Math.PI;
  return <path aria-label="有延迟" className="sm-delay" transform={`translate(${delay.x} ${delay.y}) rotate(${angle})`} d="m-6 4 4-8m2 8 4-8"/>;
}

const entityPorts: Port[] = ["top", "right", "bottom", "left"];

function EntityPorts({ id, shape, scale }: { id: string; shape: Shape; scale: number }) {
  return <g className="sm-entity-ports" aria-hidden="true">
    {entityPorts.map(port => {
      const point = portPoint(shape, port);
      return <circle key={port} className="sm-entity-port" data-entity-port={port} data-port-owner={id}
        cx={point.x} cy={point.y} r={6 / scale} />;
    })}
  </g>;
}

export function Diagram({ model, view, layout, scene, selection, owner, loopProgress, scale, transferOrigins, onSelect, onToggleEntity, connectRegions, editable, showEntityPorts,
  resizeStructureBoundaries, loopSteps }: DiagramProps) {
  const marker = useId();
  const { shapes, connections, regions } = scene;
  const participants = selection?.type === "connection" ? scene.structureLinks.get(selection.id)?.participants : undefined;
  const isSelected = (type: ModelingSelection["type"], id: string) => selection?.type === type && selection.id === id;
  const activeLoop = loopProgress && model.loops.find(loop => loop.id === loopProgress.id);
  const loopEdges = activeLoop
    ? activeLoop.influenceIds.flatMap(id => model.influences.filter(edge => edge.id === id))
    : [];
  const loopStep = loopProgress?.step ?? 0;
  const reached = new Set(loopEdges.slice(0, Math.ceil(loopStep / 2)).map(edge => edge.id));
  const loopNodeIds = new Set([loopEdges[0]?.from, ...loopEdges.slice(0, Math.floor(loopStep / 2)).map(edge => edge.to)]);
  const unitVisible = scale >= 0.6;
  const expandedLabels = scale >= 1.38;
  const nameLength = scale < 0.65 ? 7 : 11;
  const arrow = `url(#${marker}-arrow)`;

  return (
    <>
      <defs>
        <marker id={`${marker}-arrow`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="8" markerHeight="8" orient="auto" markerUnits="userSpaceOnUse">
          <path d="m1.5 1.2 7 3.8-7 3.8" fill="none" stroke="context-stroke" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round"/>
        </marker>
      </defs>

      {[...scene.structureBoundaries].map(([id, frame]) => (
        <rect key={id} data-structure-boundary={id} className={`sm-system-boundary-frame${isSelected("structureBoundary", id) ? " is-selected" : ""}`}
          x={frame.x - frame.width / 2} y={frame.y - frame.height / 2} width={frame.width} height={frame.height} rx="8" />
      ))}

      {[...regions].reverse().map(([id, region]) => (
        <g key={id} className={`sm-region${isSelected("entity", id) ? " is-selected" : ""}`}>
          <rect className="sm-region-frame" data-region-id={id} x={region.x - region.width / 2}
            onClick={connectRegions ? () => onSelect?.({ type: "entity", id }) : undefined}
            y={region.y - region.height / 2} width={region.width} height={region.height} rx={REGION_RADIUS} />
          {showEntityPorts && <EntityPorts id={id} shape={region} scale={scale}/>}
        </g>
      ))}

      {view === "structure" && model.connections.map(connection => {
        const link = scene.structureLinks.get(connection.id);
        if (!link) return null;
        const active = isSelected("connection", connection.id);
        if (link.label) {
          const [path] = link.paths;
          const width = Math.max(75, Math.min(connection.name.length, nameLength) * 12 + 19);
          return (
            <Item key={connection.id} id={connection.id} type="connection" name={connection.name} active={active} onSelect={onSelect} className="sm-relation">
              <path d={path} className="sm-relation-line"/>
              <path d={path} className="sm-hit-line"/>
              <g transform={`translate(${link.label.x} ${link.label.y})`}>
                <rect className="sm-outline" x={-width / 2} y="-12" width={width} height="24" rx="7"/>
                <text className="sm-edge-name" textAnchor="middle" y="4">{label(connection.name, nameLength)}</text>
              </g>
            </Item>
          );
        }
        return <g key={connection.id} className={`sm-relation sm-relation-spoke ${active ? "is-selected" : ""}`}
          data-diagram-item="" data-item-id={connection.id} data-item-type="connection" onClick={() => onSelect?.({ type: "connection", id: connection.id })}>
          {link.paths.map((path, index) => <React.Fragment key={index}>
            <path d={path} className="sm-relation-line"/>
            <path d={path} className="sm-hit-line"/>
          </React.Fragment>)}
        </g>;
      })}

      {view !== "structure" && <g className="sm-variable-edges">
        {model.flows.map(flow => {
          const from = shapes.get(flow.from);
          const to = shapes.get(flow.to);
          const valve = shapes.get(flow.variableId);
          if (!from || !to || !valve) return null;
          const parts = valveSegments(from, valve, to);
          const active = isSelected("variable", flow.variableId);
          return (
            <g key={flow.variableId} className={`sm-pipe ${active ? "is-selected" : activeLoop ? "is-muted" : ""}`} data-diagram-item=""
              data-item-id={flow.variableId} data-item-type="variable"
              onClick={() => onSelect?.({ type: "variable", id: flow.variableId })}>
              {parts.map((part, i) => (
                <g key={i}>
                  <path d={part.path} className="sm-pipe-bed"/>
                  <path d={part.path} className="sm-pipe-line"/>
                  <FlowArrow a={part.start} b={part.end}/>
                  <path d={part.path} className="sm-hit-line"/>
                </g>
              ))}
            </g>
          );
        })}

        {scene.variableLinks.map(link => {
          const { dependency, influence, route, sharesPipe } = link;
          const from = shapes.get(link.from);
          const to = shapes.get(link.to);
          if (!from || !to) return null;
          const geometry = edgeGeometry(from, to, route, sharesPipe ? 0 : 5);
          const endpointName = (id: string) => model.variables.find(variable => variable.id === id)?.name ?? id;
          const edgeLabel = editable ? `${endpointName(link.from)} → ${endpointName(link.to)}` : "";
          const dependencyLine = <path data-dependency-id={dependency?.id} className={`sm-dependency ${activeLoop ? "is-muted" : ""}`} d={geometry.path} markerEnd={arrow}/>;
          if (!influence && dependency) return editable ? (
            <Item key={`dependency/${dependency.id}`} id={dependency.id} type="dependency" name={`计算依赖 ${edgeLabel}`}
              active={isSelected("dependency", dependency.id)} onSelect={onSelect}>
              {dependencyLine}<path className="sm-hit-line" d={geometry.path}/>
            </Item>
          ) : <React.Fragment key={`dependency/${dependency.id}`}>{dependencyLine}</React.Fragment>;
          if (!influence) return null;
          const signAnchor = geometry.pointAt(route?.labelAt ?? 0.76);
          const dx = geometry.end.x - geometry.start.x;
          const dy = geometry.end.y - geometry.start.y;
          const length = Math.hypot(dx, dy) || 1;
          const sign = sharesPipe ? { x: signAnchor.x + dy / length * 15, y: signAnchor.y - dx / length * 15 } : signAnchor;
          const highlighted = reached.has(influence.id) || loopSteps?.includes(influence.id);
          const causalPath = <path className="sm-causal-line" d={geometry.path} markerEnd={sharesPipe && !highlighted ? undefined : arrow}/>;
          const signMark = <>
            {sharesPipe && <line className="sm-sign-leader" x1={signAnchor.x} y1={signAnchor.y} x2={sign.x} y2={sign.y}/>}
            {influence.delay && <DelayMark geometry={geometry}/>}
            <circle className="sm-sign" cx={sign.x} cy={sign.y} r="9"/>
            <text className="sm-sign-text" x={sign.x} y={sign.y} dy=".34em" textAnchor="middle">{influence.sign}</text>
          </>;
          return (
            <g key={`influence/${influence.id}`} data-influence-id={influence.id} data-dependency-id={dependency?.id}
              className={`sm-causal ${dependency ? "is-dependency" : ""} ${sharesPipe ? "shares-pipe" : ""} ${highlighted ? "is-highlighted" : activeLoop ? "is-muted" : ""}`}>
              {editable ? <>
                {dependency && <Item id={dependency.id} type="dependency" name={`计算依赖 ${edgeLabel}`}
                  active={isSelected("dependency", dependency.id)} onSelect={onSelect}>
                  {causalPath}{!sharesPipe && <path className="sm-hit-line" d={geometry.path}/>}
                </Item>}
                <Item id={influence.id} type="influence" name={`因果影响 ${edgeLabel} (${influence.sign})`}
                  active={isSelected("influence", influence.id)} onSelect={onSelect}>
                  {!dependency && <>{causalPath}{!sharesPipe && <path className="sm-hit-line" d={geometry.path}/>}</>}
                  {signMark}<circle className="sm-hit-area" cx={sign.x} cy={sign.y} r="15"/>
                </Item>
              </> : <>{causalPath}{signMark}</>}
            </g>
          );
        })}
      </g>}

      {view === "structure" && model.entities.map(entity => {
        const shape = shapes.get(entity.id);
        if (!shape) return null;
        const participating = participants?.has(entity.id);
        const region = regions.has(entity.id);
        const group = scene.collapsible.has(entity.id);
        const toggle = group && onToggleEntity ? () => onToggleEntity(entity.id) : undefined;
        const displayedName = label(entity.name, 7);
        return (
          <React.Fragment key={entity.id}>
            <Item id={entity.id} type="entity" name={entity.name} active={isSelected("entity", entity.id)}
              move onSelect={onSelect} showTitle={!entity.description?.trim()} className={`sm-entity ${participating ? "is-participant" : ""}`}>
              {group ? <g transform={`translate(${shape.x} ${shape.y})`}>
                <rect className="sm-outline" x="-77" y="-16" width="154" height="32" rx="7"/>
                <text className="sm-node-name" x="-45" y="5">{displayedName}</text>
              </g> : <g transform={`translate(${shape.x} ${shape.y})`}>
                <rect className="sm-outline" x="-77" y="-34" width="154" height="68" rx="9"/>
                <rect className="sm-entity-emblem" x="-63" y="-13" width="26" height="26" rx="6"/>
                <path className="sm-emblem-icon" d="m-57 -2 7-4 7 4-7 4-7-4Zm0 4 7 4 7-4"/>
                <text className="sm-node-name" x="-27" y={entity.category && unitVisible ? -2 : 5}>{displayedName}</text>
                {entity.category && unitVisible && <text className="sm-node-caption" x="-27" y="17">{label(entity.category, 8)}</text>}
                {expandedLabels && displayedName !== entity.name && <ZoomLabel lines={[entity.name]} y={-46}/>}
              </g>}
              {showEntityPorts && !region && <EntityPorts id={entity.id} shape={shape} scale={scale}/>}
            </Item>
            {group && <g transform={`translate(${shape.x - 61} ${shape.y})`} className="sm-entity-toggle"
              data-entity-toggle={toggle ? entity.id : undefined} role={toggle ? "button" : undefined}
              tabIndex={toggle ? 0 : undefined} aria-hidden={toggle ? undefined : true} aria-expanded={toggle ? region : undefined}
              aria-label={toggle ? `${region ? "折叠" : "展开"}${entity.name}` : undefined}
              onClick={toggle} onKeyDown={toggle && (event => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                if (!event.repeat) toggle();
              })}>
              <rect x="-12" y="-12" width="24" height="24" rx="5"/>
              <path d={region ? "m-4 -2 4 4 4-4" : "m-2 -4 4 4-4 4"}/>
            </g>}
          </React.Fragment>
        );
      })}

      {view === "structure" && model.connections.map(connection => {
        const hub = connections.get(connection.id);
        if (!hub) return null;
        return (
          <Item key={connection.id} id={connection.id} type="connection" name={connection.name} active={isSelected("connection", connection.id)}
            move onSelect={onSelect} className="sm-relation sm-hub">
            <g transform={`translate(${hub.x} ${hub.y})`}>
              <rect className="sm-outline" x={-hub.width / 2} y="-16" width={hub.width} height="32" rx="8"/>
              <path className="sm-hub-symbol" transform={`translate(${-hub.width / 2 + 16} 0)`} d="m0-5 5 5-5 5-5-5Z"/>
              <text className="sm-edge-name" x={-hub.width / 2 + 28} y="4">{label(connection.name, 12)}</text>
            </g>
          </Item>
        );
      })}

      {view === "variables" && model.boundaries.map(boundary => {
        const shape = shapes.get(boundary.id);
        if (!shape) return null;
        const glyph = (
          <g transform={`translate(${shape.x} ${shape.y})`} className={`sm-boundary ${activeLoop ? "is-muted" : ""}`}>
            <title>{boundary.name}</title>
            <circle className="sm-boundary-halo" r="35"/>
            <circle className="sm-boundary-ring" r="30"/>
            <path className="sm-boundary-icon" d={boundary.kind === "source"
              ? "M-3-10h-9v20h9M-5 0h17m-5-5 5 5-5 5"
              : "M3-10h9v20H3M-13 0H5m-5-5 5 5-5 5"}/>
            <text className="sm-node-name" y="54" textAnchor="middle">{label(boundary.name, nameLength)}</text>
            {unitVisible && <text className="sm-boundary-type" y="73" textAnchor="middle">{boundary.kind === "source" ? "系统来源" : "系统去向"}</text>}
          </g>
        );
        return editable ? (
          <Item key={boundary.id} id={boundary.id} type="boundary" name={boundary.name} move
            active={isSelected("boundary", boundary.id)} onSelect={onSelect}>{glyph}</Item>
        ) : <g key={boundary.id} data-drag-id={boundary.id} role="img" aria-label={boundary.name}>{glyph}</g>;
      })}

      {view !== "structure" && owner && selection && !transferOrigins && (
        <OwnerGuide model={model} scene={scene} layout={layout} selection={selection} owner={owner}/>
      )}

      {view !== "structure" && model.variables.map(variable => {
        const shape = shapes.get(variable.id);
        if (!shape) return null;
        const isStock = variable.kind === "stock";
        const isFlow = variable.kind === "flow";
        const highlighted = Boolean(activeLoop) && loopNodeIds.has(variable.id);
        const emphasis = highlighted ? "is-highlighted" : activeLoop ? "is-muted" : "";
        const related = owner && selection?.type !== "variable" && sameOwner(variable.owner, owner);
        const origin = transferOrigins?.get(variable.id);
        const motionStyle = origin && {
          "--sm-owner-shift-x": `${origin.x - shape.x}px`,
          "--sm-owner-shift-y": `${origin.y - shape.y}px`
        } as CSSProperties | undefined;
        const fill = Math.min(1, Math.max(0, variable.fill ?? 0));
        const value = variable.initialValue === undefined ? variable.unit : `${formatValue(variable.initialValue)} ${variable.unit}`;
        const displayedName = label(variable.name, isStock ? 9 : isFlow ? nameLength : 7);
        const labelOffset = layout.flowLabelOffsets?.[variable.id];
        const zoomLines: string[] = [];
        if (expandedLabels && displayedName !== variable.name) zoomLines.push(variable.name);
        if (expandedLabels && variable.formula) zoomLines.push(variable.formula);
        return (
          <Item key={variable.id} id={variable.id} type="variable" name={variable.name} active={isSelected("variable", variable.id)}
            move onSelect={onSelect} className={`sm-variable sm-variable-${variable.kind} ${emphasis} ${related ? "is-owner-related" : ""}`}>
            <g transform={`translate(${shape.x} ${shape.y})`}>
              <g className={origin ? "sm-owner-travel" : "sm-variable-glyph"} style={motionStyle}>
                {isStock ? (
                  <>
                    <rect className="sm-outline" x="-94" y="-62" width="188" height="124" rx="11"/>
                    <path className="sm-stock-ticks" d="M-90-40h8m-8 20h5m-5 20h8m-8 20h5m-5 20h8M90-40h-8m8 20h-5m5 20h-8m8 20h-5m5 20h-8"/>
                    {variable.fill !== undefined && (
                      <g aria-hidden="true">
                        <rect className="sm-stock-level-track" x="-76" y="34" width="152" height="11" rx="3"/>
                        {fill > 0 && <rect className="sm-stock-level" x="-76" y="34" width={152 * fill} height="11" rx="3"/>}
                      </g>
                    )}
                    {unitVisible && <text className="sm-stock-kicker" y="-30" textAnchor="middle">存量</text>}
                    <text className="sm-node-name sm-stock-name" y={unitVisible ? -5 : 3} textAnchor="middle">{displayedName}</text>
                    {unitVisible && value && <text className="sm-node-unit sm-stock-value" y="15" textAnchor="middle">{value}</text>}
                  </>
                ) : isFlow ? (
                  <>
                    <circle className="sm-outline" r="19.5"/>
                    <path className="sm-valve" d="M-9-6.5 9 6.5v-13L-9 6.5Z"/>
                    <g transform={labelOffset ? `translate(${labelOffset.x} ${labelOffset.y})` : undefined}>
                      <rect className="sm-flow-label-hit" x="-64" y="22" width="128" height={unitVisible ? 43 : 25}/>
                      <text className="sm-node-name" y="42" textAnchor="middle">{displayedName}</text>
                      {unitVisible && <text className="sm-node-unit" y="60" textAnchor="middle">{variable.unit}</text>}
                      <ZoomLabel lines={zoomLines} y={78}/>
                    </g>
                  </>
                ) : (
                  <>
                    <rect className="sm-outline" x="-77.5" y="-29" width="155" height="58" rx="11"/>
                    <circle className="sm-aux-icon-bg" cx="-53" cy="0" r="12"/>
                    <path className="sm-aux-icon" d="M-59 1c3-8 5 6 11-2"/>
                    <text className="sm-node-name" x="-34" y={unitVisible ? -2 : 5}>{displayedName}</text>
                    {unitVisible && <text className="sm-node-caption" x="-34" y="16">{variableLabels[variable.kind]}{variable.unit && ` · ${variable.unit}`}</text>}
                  </>
                )}
                {!isFlow && <ZoomLabel lines={zoomLines} y={-shape.height / 2 - 12 - (zoomLines.length - 1) * 15}/>}
              </g>
            </g>
          </Item>
        );
      })}

      {view === "variables" && model.loops.map(loop => {
        const point = layout.nodes[loop.id];
        if (!point) return null;
        const active = isSelected("loop", loop.id);
        const width = Math.max(113, Math.min(loop.name.length, nameLength) * 13 + 50);
        return (
          <Item key={loop.id} id={loop.id} type="loop" name={`${loop.label} ${loop.name}`} active={active}
            move onSelect={onSelect} className={`sm-loop ${activeLoop && !active ? "is-muted" : ""}`}>
            <g transform={`translate(${point.x} ${point.y})`}>
              <rect className="sm-outline" x={-width / 2} y="-17" width={width} height="34" rx="9"/>
              <rect className="sm-loop-code-bg" x={-width / 2 + 6} y="-11" width="31" height="22" rx="5"/>
              <text className="sm-loop-code" x={-width / 2 + 21.5} y="4" textAnchor="middle">{loop.label}</text>
              <text className="sm-edge-name" x={-width / 2 + 44} y="4">{label(loop.name, nameLength)}</text>
            </g>
          </Item>
        );
      })}

      {view === "structure" && model.structureBoundaries.map(boundary => {
        const header = shapes.get(boundary.id);
        const frame = scene.structureBoundaries.get(boundary.id);
        if (!header || !frame) return null;
        const active = isSelected("structureBoundary", boundary.id);
        return <React.Fragment key={boundary.id}>
          <Item id={boundary.id} type="structureBoundary" name={boundary.name} active={active} move onSelect={onSelect} className="sm-system-boundary-title">
            <g transform={`translate(${header.x} ${header.y})`}>
              <rect className="sm-outline" x={-header.width / 2} y={-header.height / 2} width={header.width} height={header.height} rx="5" />
              <text className="sm-edge-name" textAnchor="middle" y="4">{label(boundary.name, Math.max(4, Math.floor((header.width - 16) / 13)))}</text>
            </g>
          </Item>
          {active && resizeStructureBoundaries && <circle className="sm-system-boundary-resize" data-boundary-resize={boundary.id}
            aria-hidden="true" cx={frame.x + frame.width / 2} cy={frame.y + frame.height / 2} r={6 / scale}/>}
        </React.Fragment>;
      })}
    </>
  );
}
