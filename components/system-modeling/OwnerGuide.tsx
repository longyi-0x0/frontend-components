import React from "react";
import { edgeGeometry, type DiagramScene, type Shape } from "./geometry";
import type { DiagramLayout, ModelingSelection, Point, SystemModel } from "./model";
import { sameOwner, type NamedOwner } from "./ownership";

type Props = {
  model: SystemModel;
  layout: DiagramLayout;
  scene: DiagramScene;
  selection: ModelingSelection;
  owner: NamedOwner;
};

function includeLabel(shape: Shape, point: Point, width: number, height: number): Shape {
  const left = Math.min(shape.x - shape.width / 2, point.x - width / 2);
  const right = Math.max(shape.x + shape.width / 2, point.x + width / 2);
  const top = Math.min(shape.y - shape.height / 2, point.y - height / 2);
  const bottom = Math.max(shape.y + shape.height / 2, point.y + height / 2);
  return { x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top };
}

function overlaps(left: Shape, right: Shape) {
  return Math.abs(left.x - right.x) < (left.width + right.width) / 2 + 9
    && Math.abs(left.y - right.y) < (left.height + right.height) / 2 + 9;
}

export function OwnerGuide({ model, scene, layout, selection, owner }: Props) {
  const footprints = new Map(scene.shapes);
  for (const boundary of model.boundaries) {
    const shape = footprints.get(boundary.id);
    if (shape) footprints.set(boundary.id, includeLabel(shape, { x: shape.x, y: shape.y + 55 }, 126, 41));
  }
  for (const flow of model.variables.filter(variable => variable.kind === "flow")) {
    const shape = footprints.get(flow.id);
    if (!shape) continue;
    const label = layout.flowLabelOffsets?.[flow.id];
    footprints.set(flow.id, includeLabel(shape, { x: shape.x + (label?.x ?? 0), y: shape.y + (label?.y ?? 0) + 44 }, 126, 42));
  }
  const targets = model.variables.flatMap(variable => {
    const shape = footprints.get(variable.id);
    const focused = selection.type === "variable" ? variable.id === selection.id : sameOwner(variable.owner, owner);
    return shape && focused ? [shape] : [];
  });
  if (!targets.length) return null;

  const typeName = owner.type === "entity" ? "要素" : "关系";
  const chars = Array.from(owner.name);
  const shortName = chars.length > 11 ? `${chars.slice(0, 10).join("")}…` : owner.name;
  const width = Math.max(101, 64 + Array.from(shortName).length * 12);
  const height = 29;
  const left = Math.min(...targets.map(target => target.x - target.width / 2));
  const right = Math.max(...targets.map(target => target.x + target.width / 2));
  const top = Math.min(...targets.map(target => target.y - target.height / 2));
  const bottom = Math.max(...targets.map(target => target.y + target.height / 2));
  const center = { x: (left + right) / 2, y: (top + bottom) / 2 };
  const midpoint = targets.reduce((point, target) => ({
    x: point.x + target.x / targets.length,
    y: point.y + target.y / targets.length
  }), { x: 0, y: 0 });
  const near = { x: center.x, y: bottom + 30 };
  const candidates = [
    ...(targets.length > 1 ? [midpoint, center] : []),
    near, { x: center.x, y: top - 32 },
    { x: right + width / 2 + 27, y: center.y }, { x: left - width / 2 - 27, y: center.y }
  ];
  const obstacles = [...footprints.values()];
  for (const loop of model.loops) {
    const point = layout.nodes[loop.id];
    if (point) obstacles.push({ ...point, width: 140, height: 34 });
  }
  const point = candidates.find(point => !obstacles.some(node => overlaps(node, { ...point, width, height })));
  if (!point) return null;
  const badge = { ...point, width, height };
  return (
    <g className="sm-owner-guide" role="img" aria-label={`归属${typeName}：${owner.name}`}>
      <title>{`${typeName} · ${owner.name}`}</title>
      {targets.map((target, index) => {
        const guide = edgeGeometry(badge, target, undefined, 4);
        return <path key={index} className="sm-owner-tether" d={guide.path}/>;
      })}
      <g transform={`translate(${point.x - width / 2} ${point.y})`}>
        <rect x="0" y={-height / 2} width={width} height={height} rx="8" className="sm-owner-outline"/>
        <path transform="translate(15 0)" className="sm-owner-symbol" d={owner.type === "entity"
          ? "m-6-1 6-4 6 4-6 4-6-4Zm0 4 6 4 6-4"
          : "m0-5 5 5-5 5-5-5Z"}/>
        <text x="28" y="4" className="sm-owner-type">{typeName}</text>
        <text x="58" y="4" className="sm-owner-name">{shortName}</text>
      </g>
    </g>
  );
}
