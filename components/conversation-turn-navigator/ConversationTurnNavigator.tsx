import React, { useEffect, useId, useState } from "react";
import type { CSSProperties } from "react";
import "./conversation-turn-navigator.css";

export interface OutlineItem {
  id: string;
  title: string;
  summary?: string;
}

export interface OutlineNavigatorProps {
  items: readonly OutlineItem[];
  currentId?: string;
  visibleIds?: readonly string[];
  label?: string;
  side?: "left" | "right";
  onSelect: (id: string) => void;
}

const tickWidths = [52, 40, 28, 20];
const currentTickOpacities = [0.7, 0.52, 0.4, 0.32];

export function OutlineNavigator({
  items,
  currentId,
  visibleIds,
  label = "大纲导航",
  side = "left",
  onSelect
}: OutlineNavigatorProps) {
  const [hoveredId, setHoveredId] = useState<string>();
  const [focusedId, setFocusedId] = useState<string>();
  const [dismissedId, setDismissedId] = useState<string>();
  const tooltipId = useId();
  const activeId = hoveredId ?? focusedId;
  const activeIndex = items.findIndex(item => item.id === activeId);
  const currentIndex = items.findIndex(item => item.id === currentId);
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
    <nav className="library-turn-navigator" aria-label={label} data-side={side}>
      <ol className="library-turn-navigator__list">
        {items.map((item, index) => {
          const isActive = index === activeIndex;
          const hasPreview = isActive && showPreview;
          const width = activeIndex < 0 ? 12 : tickWidths[Math.abs(index - activeIndex)] ?? 12;
          const opacity = currentIndex < 0 ? undefined : currentTickOpacities[Math.abs(index - currentIndex)];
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
                aria-current={index === currentIndex ? "location" : undefined}
                aria-describedby={hasPreview && item.summary ? tooltipId : undefined}
                data-active={isActive || undefined}
                data-visible={visibleIds?.includes(item.id) || undefined}
                style={{ "--tick-width": `${width}px`, "--tick-opacity": opacity } as CSSProperties}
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

export type ConversationTurn = OutlineItem;
export type ConversationTurnNavigatorProps = OutlineNavigatorProps;

/** @deprecated Use OutlineNavigator. */
export function ConversationTurnNavigator({ label = "对话轮次", ...props }: ConversationTurnNavigatorProps) {
  return <OutlineNavigator {...props} label={label} />;
}
