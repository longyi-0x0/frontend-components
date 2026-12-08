import React, { useId, useState } from "react";
import "./app-shell.css";

type AppShellProps = {
  title: string;
  links: { label: string; href: string }[];
  defaultOpen?: boolean;
  sidebarWidth?: number;
  children?: React.ReactNode;
};

export function AppShell({ title, links, defaultOpen = true, sidebarWidth = 184, children }: AppShellProps) {
  const [open, setOpen] = useState(defaultOpen);
  const navId = useId();
  const style = { "--shell-sidebar": sidebarWidth + "px" } as React.CSSProperties;
  return <section className="demo-app-shell" style={style}>
    <header>
      <button type="button" onClick={() => setOpen(!open)} aria-controls={navId} aria-expanded={open}>菜单</button>
      <strong>{title}</strong>
    </header>
    <div className="demo-app-shell-grid" data-open={open}>
      <nav id={navId} aria-label={title} hidden={!open}>
        {links.map(link => <a href={link.href} key={link.href}>{link.label}</a>)}
      </nav>
      <div className="demo-app-shell-content">{children}</div>
    </div>
  </section>;
}
