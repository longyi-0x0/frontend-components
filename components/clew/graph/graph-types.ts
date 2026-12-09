export type Topic = {
  id: string;
  title: string;
  state: string;
  level: number;
};

export type Edge = {
  id: string;
  source_topic_id: string;
  target_topic_id: string;
  relation: string;
};

export type Zone = {
  id: string;
  title: string;
  color: string;
  intensity: number;
  topic_ids: string[];
};

export type TopicProgress = "blocked" | "ready" | "learning" | "review" | "complete";
export type PrerequisiteProgress = "ready" | "complete";

export type CourseProgress = {
  states: ReadonlyMap<string, TopicProgress>;
  edges: ReadonlyMap<string, PrerequisiteProgress>;
  passed: ReadonlySet<string>;
};
