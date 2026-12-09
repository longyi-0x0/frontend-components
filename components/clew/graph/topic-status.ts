import type { CourseProgress, TopicProgress } from "./graph-types";

const TOPIC_STATUS: Record<TopicProgress, { label: string; icon: string }> = {
  blocked: { label: "先修未完成", icon: "circle" },
  ready: { label: "可以开始", icon: "circle-dashed" },
  learning: { label: "学习中", icon: "circle-dot" },
  review: { label: "待复习", icon: "rotate-ccw" },
  complete: { label: "已完成", icon: "check" },
};

export function topicStatus(progress: CourseProgress, topicId: string) {
  const state = progress.states.get(topicId) ?? "blocked";
  const { label, icon } = TOPIC_STATUS[state];
  return { state, icon, label: state === "blocked" && progress.passed.has(topicId) ? "测试已通过，待补先修" : label };
}
