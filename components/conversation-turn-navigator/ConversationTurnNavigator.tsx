import React, { useEffect, useId, useState } from "react";
import type { CSSProperties } from "react";
import "./conversation-turn-navigator.css";

export interface ConversationTurn {
  id: string;
  title: string;
  summary?: string;
}

export interface ConversationTurnNavigatorProps {
  items: readonly ConversationTurn[];
  currentId?: string;
  visibleIds?: readonly string[];
  label?: string;
  onSelect: (id: string) => void;
}

const tickWidths = [52, 40, 28, 20];

export function ConversationTurnNavigator({
  items,
  currentId,
  visibleIds,
  label = "对话轮次",
  onSelect
}: ConversationTurnNavigatorProps) {
  const [hoveredId, setHoveredId] = useState<string>();
  const [focusedId, setFocusedId] = useState<string>();
  const [dismissedId, setDismissedId] = useState<string>();
  const tooltipId = useId();
  const activeId = hoveredId ?? focusedId;
  const activeIndex = items.findIndex(item => item.id === activeId);
  const showPreview = activeIndex >= 0 && activeId !== dismissedId;

  useEffect(() => {
    if (!showPreview) return;
    const dismissPreview = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDismissedId(activeId);
    };
    document.addEventListener("keydown", dismissPreview);
    return () => document.removeEventListener("keydown", dismissPreview);
  }, [activeId, showPreview]);

  if (!items.length) return null;

  return (
    <nav className="library-turn-navigator" aria-label={label}>
      <ol className="library-turn-navigator__list">
        {items.map((item, index) => {
          const isActive = index === activeIndex;
          const hasPreview = isActive && showPreview;
          const width = activeIndex < 0 ? 12 : tickWidths[Math.abs(index - activeIndex)] ?? 12;
          return (
            <li
              key={item.id}
              className="library-turn-navigator__row"
              onPointerEnter={event => {
                if (event.pointerType === "touch") return;
                setDismissedId(undefined);
                setHoveredId(item.id);
              }}
              onPointerLeave={() => setHoveredId(undefined)}
            >
              <button
                type="button"
                className="library-turn-navigator__button"
                aria-label={item.title}
                aria-current={item.id === currentId ? "location" : undefined}
                aria-describedby={hasPreview && item.summary ? tooltipId : undefined}
                data-active={isActive || undefined}
                data-visible={visibleIds?.includes(item.id) || undefined}
                style={{ "--tick-width": `${width}px` } as CSSProperties}
                onFocus={event => {
                  if (!event.currentTarget.matches(":focus-visible")) return;
                  setDismissedId(undefined);
                  setFocusedId(item.id);
                }}
                onBlur={() => setFocusedId(undefined)}
                onClick={() => onSelect(item.id)}
              >
                <span className="library-turn-navigator__tick" aria-hidden="true" />
              </button>
              {hasPreview && (
                <div
                  className="library-turn-navigator__preview"
                  data-hovered={hoveredId === item.id || undefined}
                  role="tooltip"
                >
                  <div className="library-turn-navigator__card">
                    <div className="library-turn-navigator__title">{item.title}</div>
                    {item.summary && (
                      <div className="library-turn-navigator__summary" id={tooltipId}>{item.summary}</div>
                    )}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
