import React from "react";
import "./button.css";

type ActionButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  label?: string;
  variant?: "primary" | "secondary" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
};

export function ActionButton({ label, children, variant = "primary", size = "md", loading, disabled, className, type = "button", ...props }: ActionButtonProps) {
  return <button {...props} className={["library-action", className].filter(Boolean).join(" ")}
    type={type} data-variant={variant} data-size={size} aria-busy={loading || undefined}
    disabled={disabled || loading}>
    {loading && <span className="library-action-spinner" aria-hidden="true" />}
    {children ?? label}
  </button>;
}
