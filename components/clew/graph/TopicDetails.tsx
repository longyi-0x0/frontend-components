import React, { useState, type ReactNode } from "react";
import type { TopicProgress } from "./graph-types";
import "./topic-details.css";

type TopicDetailsProps = {
  topic: {
    title: string;
    state: string;
    description: string;
    estimated_minutes: number;
    level: number;
    resources: readonly { id: string; label: string; url: string }[];
  };
  state: TopicProgress;
  label: string;
  prerequisites: readonly { id: string; title: string; label: string }[];
  starting: boolean;
  startError: string;
  practice: ReactNode;
  onStartLearning: () => void;
  onStudyTopic: () => void;
  onFocusTopic: (id: string) => void;
  onClose: () => void;
};

export function ClewTopicDetails({ topic, state, label, prerequisites, starting, startError, practice,
  onStartLearning, onStudyTopic, onFocusTopic, onClose }: TopicDetailsProps) {
  const resources = topic.resources.filter(resource => {
    try {
      return ["https:", "http:"].includes(new URL(resource.url).protocol);
    } catch {
      return false;
    }
  });
  return (
    <>
      <header className="clew-topic-header">
        <h2>{topic.title}</h2>
        <button className="clickable-icon clew-topic-close" type="button" aria-label="关闭主题详情" onClick={onClose}>×</button>
        <div className="clew-topic-meta">
          <span className="clew-topic-state" data-state={state}>{label}</span>
          {topic.state === "mastered" && <span>已掌握</span>}
          {topic.state === "solid" && <span>已熟悉</span>}
          {topic.estimated_minutes > 0 && <span>{topic.estimated_minutes} 分钟</span>}
          <span>级别 {topic.level}</span>
        </div>
        {state === "ready" && <button type="button" disabled={starting} onClick={onStartLearning}>开始学习</button>}
        <button type="button" onClick={onStudyTopic}>学习对话</button>
        {startError && <p role="alert">{startError}</p>}
      </header>
      <section className="clew-topic-section">
        <h3>主题介绍</h3>
        <p className={topic.description ? "clew-topic-description" : "clew-topic-muted"}>{topic.description || "暂无介绍"}</p>
      </section>
      <section className="clew-topic-section">
        <h3>先修主题</h3>
        {prerequisites.length ? <ul>{prerequisites.map(item => (
          <li key={item.id}>
            <button className="clew-topic-link" type="button" onClick={() => onFocusTopic(item.id)}>{item.title}</button>
            {" · "}{item.label}
          </li>
        ))}</ul> : <p className="clew-topic-muted">无先修主题</p>}
      </section>
      <section className="clew-topic-section">
        <h3>学习资源</h3>
        {resources.length ? <ul>{resources.map(resource => (
          <li key={resource.id}>
            <a href={resource.url} target="_blank" rel="noopener noreferrer">{resource.label || resource.url}</a>
          </li>
        ))}</ul> : <p className="clew-topic-muted">暂无资源</p>}
      </section>
      {practice}
    </>
  );
}

type TopicPracticeProps = {
  quiz?: { questionCount: number; lastScore?: number };
  loading: boolean;
  opening: boolean;
  pending: boolean;
  progress: string;
  error: string;
  onStart: () => void;
  onReplace: () => void;
};

export function ClewTopicPractice({ quiz, loading, opening, pending, progress, error, onStart, onReplace }: TopicPracticeProps) {
  const [confirmReplace, setConfirmReplace] = useState(false);
  return (
    <section className="clew-topic-section clew-topic-practice" aria-label="练习测试">
      {quiz?.lastScore !== undefined && <p className="clew-topic-muted">上次答对 {quiz.lastScore}/{quiz.questionCount} 道</p>}
      {confirmReplace && quiz ? (
        <>
          <p>新测试会替换题目，并清除答题草稿和最近一次分数。已通过的记录会保留。</p>
          <button className="mod-cta" type="button" onClick={() => { setConfirmReplace(false); onReplace(); }}>确认重新生成</button>
          <button type="button" onClick={() => setConfirmReplace(false)}>取消</button>
        </>
      ) : (
        <>
          <button className="mod-cta" type="button" disabled={loading || pending || opening} onClick={onStart}>
            {loading || opening ? "正在读取…" : pending ? "正在生成…" : quiz ? "进行测试" : "生成测试"}
          </button>
          {quiz && !pending && <button type="button" disabled={opening} onClick={() => setConfirmReplace(true)}>重新生成</button>}
        </>
      )}
      {progress && <p className="clew-topic-muted" role="status">{progress}</p>}
      {error && <p className="clew-practice-error" role="alert">{error}</p>}
    </section>
  );
}
