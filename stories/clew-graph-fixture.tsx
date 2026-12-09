import React, { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { loadGraphFonts, type GraphCourseProgress, type GraphEdge, type GraphTopic, type GraphZone } from "../components/clew/graph";

export const topics: GraphTopic[] = [
  { id: "markup", title: "HTML 文档", level: 0, state: "mastered" },
  { id: "styles", title: "CSS 样式", level: 1, state: "learning" },
  { id: "layout", title: "响应式布局", level: 2, state: "not_started" },
  { id: "javascript", title: "JavaScript 基础", level: 0, state: "mastered" },
  { id: "events", title: "事件处理", level: 1, state: "not_started" },
  { id: "forms", title: "表单交互", level: 2, state: "not_started" }
];

export const edges: GraphEdge[] = [
  { id: "markup-styles", source_topic_id: "markup", target_topic_id: "styles", relation: "requires" },
  { id: "styles-layout", source_topic_id: "styles", target_topic_id: "layout", relation: "requires" },
  { id: "javascript-events", source_topic_id: "javascript", target_topic_id: "events", relation: "requires" },
  { id: "events-forms", source_topic_id: "events", target_topic_id: "forms", relation: "requires" },
  { id: "markup-forms", source_topic_id: "markup", target_topic_id: "forms", relation: "requires" }
];

export const zones: GraphZone[] = [
  { id: "structure", title: "结构与样式", color: "#64a8dd", intensity: 0.65, topic_ids: ["markup", "styles", "layout"] },
  { id: "interaction", title: "脚本与交互", color: "#c48de4", intensity: 0.7, topic_ids: ["javascript", "events", "forms"] }
];

export const progress: GraphCourseProgress = {
  states: new Map([["markup", "complete"], ["javascript", "complete"], ["styles", "learning"], ["events", "ready"]]),
  edges: new Map([["markup-styles", "ready"], ["javascript-events", "ready"]]),
  passed: new Set()
};

const rootIds = new Set(["markup", "javascript"]);

export function graphStoryData(selectedTopicId: string | null) {
  const pathNodeIds = new Set<string>();
  const pathEdgeIds = new Set<string>();
  const ancestorIds = new Set<string>();
  if (selectedTopicId !== null) {
    const pending = [selectedTopicId];
    for (const id of pending) {
      if (pathNodeIds.has(id)) continue;
      pathNodeIds.add(id);
      for (const edge of edges) {
        if (edge.target_topic_id !== id) continue;
        pathEdgeIds.add(edge.id);
        ancestorIds.add(edge.source_topic_id);
        pending.push(edge.source_topic_id);
      }
    }
  }
  return { topics, edges, zones, progress, rootIds, pathNodeIds, pathEdgeIds, ancestorIds, selectedTopicId };
}

export function ignoreAnchor() {}

class CanvasBoundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: "" };

  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }

  render() {
    return this.state.error ? <p role="alert">{this.state.error}</p> : this.props.children;
  }
}

export function CanvasFrame({ children }: { children: (document: Document) => ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [ownerDocument, setOwnerDocument] = useState<Document>();
  useEffect(() => {
    const document = frame.current?.ownerDocument;
    if (!document) return;
    let active = true;
    const ready = () => { if (active) setOwnerDocument(document); };
    void loadGraphFonts(document).then(ready, ready);
    return () => { active = false; };
  }, []);
  return (
    <div ref={frame} style={{ position: "relative", height: "min(70vh, 660px)", minHeight: 300, overflow: "hidden" }}>
      <CanvasBoundary>{ownerDocument ? children(ownerDocument) : <p role="status">正在加载图谱…</p>}</CanvasBoundary>
    </div>
  );
}
