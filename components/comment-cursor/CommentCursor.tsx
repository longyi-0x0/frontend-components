import React from "react";
import type { MouseEventHandler } from "react";
import "./comment-cursor.css";

export interface CommentCursorProps {
  x: number;
  y: number;
  number?: number;
  label?: string;
  onActivate?: MouseEventHandler<HTMLButtonElement>;
}

export function CommentCursor({
  x,
  y,
  number,
  label,
  onActivate
}: CommentCursorProps) {
  const style = { left: x, top: y };

  if (number === undefined) {
    return <span aria-hidden="true" className="fc-comment-cursor" style={style} />;
  }

  const accessibleLabel = label ?? `评论 ${number}`;
  const className = "fc-comment-cursor fc-comment-cursor--numbered";

  if (onActivate) {
    return (
      <button type="button" className={className} style={style} aria-label={accessibleLabel} onClick={onActivate}>
        {number}
      </button>
    );
  }

  return <span role="img" aria-label={accessibleLabel} className={className} style={style}>{number}</span>;
}
