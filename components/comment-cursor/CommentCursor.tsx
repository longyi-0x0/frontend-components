import React from "react";
import type { KeyboardEvent, MouseEventHandler } from "react";
import { Check, Mic, SlidersHorizontal, Square, X } from "lucide-react";
import "./comment-cursor.css";

export interface CommentComposerProps {
  value: string;
  onValueChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onSettings?: () => void;
  onMicrophone?: () => void;
  placeholder?: string;
  autoFocus?: boolean;
  dictation?: {
    onCancel: () => void;
    onStop: () => void;
    onConfirm: () => void;
  };
}

export interface CommentCursorProps {
  x: number;
  y: number;
  number?: number;
  label?: string;
  onActivate?: MouseEventHandler<HTMLButtonElement>;
  composer?: CommentComposerProps;
}

function CommentComposer({
  value,
  onValueChange,
  onSubmit,
  onSettings,
  onMicrophone,
  placeholder = "添加评论...",
  autoFocus,
  dictation
}: CommentComposerProps) {
  const canSubmit = value.trim().length > 0;

  function submitOnEnter(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
    if (canSubmit) onSubmit(value);
  }

  return (
    <div className="fc-comment-composer" role="group" aria-label="添加评论">
      {dictation ? (
        <>
          <button type="button" aria-label="取消听写" title="取消听写" onClick={dictation.onCancel}>
            <X />
          </button>
          <span className="fc-comment-composer__dictation" role="status" aria-label="正在听写" />
          <button type="button" aria-label="停止听写" title="停止听写" onClick={dictation.onStop}>
            <Square fill="currentColor" />
          </button>
        </>
      ) : (
        <>
          <button type="button" aria-label="调整" title="调整" onClick={onSettings} disabled={!onSettings}>
            <SlidersHorizontal />
          </button>
          <input
            type="text"
            aria-label="评论内容"
            autoFocus={autoFocus}
            placeholder={placeholder}
            value={value}
            onChange={event => onValueChange(event.currentTarget.value)}
            onKeyDown={submitOnEnter}
          />
          <button type="button" aria-label="听写" title="听写" onClick={onMicrophone} disabled={!onMicrophone}>
            <Mic />
          </button>
        </>
      )}
      <button
        type="button"
        className="fc-comment-composer__confirm"
        aria-label={dictation ? "确认听写" : "添加评论"}
        title={dictation ? "确认听写" : "添加评论"}
        disabled={!dictation && !canSubmit}
        onClick={dictation ? dictation.onConfirm : () => onSubmit(value)}
      >
        <Check />
      </button>
    </div>
  );
}

export function CommentCursor({
  x,
  y,
  number,
  label,
  onActivate,
  composer
}: CommentCursorProps) {
  const accessibleLabel = label ?? `评论 ${number}`;
  const numberedClassName = "fc-comment-cursor__bubble fc-comment-cursor__bubble--numbered";

  let bubble = <span aria-hidden="true" className="fc-comment-cursor__bubble" />;
  if (number !== undefined) {
    bubble = onActivate ? (
      <button type="button" className={numberedClassName} aria-label={accessibleLabel} onClick={onActivate}>
        {number}
      </button>
    ) : (
      <span role="img" aria-label={accessibleLabel} className={numberedClassName}>{number}</span>
    );
  }

  return (
    <div className={composer ? "fc-comment-cursor fc-comment-cursor--composing" : "fc-comment-cursor"} style={{ left: x, top: y }}>
      {bubble}
      {composer && <CommentComposer {...composer} />}
    </div>
  );
}
