import React from "react";
import "./theme.css";

type ThemeSurfaceProps = {
  accent?: "iris" | "pine" | "clay";
  radius?: number;
  children?: React.ReactNode;
};

export function ThemeSurface({ accent = "iris", radius = 12, children }: ThemeSurfaceProps) {
  const style = { "--surface-radius": radius + "px" } as React.CSSProperties;
  return <div className="theme-surface" data-accent={accent} style={style}>{children}</div>;
}
