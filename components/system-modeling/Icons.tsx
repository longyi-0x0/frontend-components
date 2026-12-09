import React, { type ReactNode } from "react";

const icons: Record<string, ReactNode> = {
  model: <><rect x="2.5" y="7" width="5" height="5" rx="1"/><rect x="12.5" y="2.5" width="5" height="5" rx="1"/><rect x="12.5" y="12.5" width="5" height="5" rx="1"/><path d="M7.5 9.5H10V5h2.5M10 9.5V15h2.5"/></>,
  layers: <><path d="m10 3 7 4-7 4-7-4 7-4ZM3 10.5l7 4 7-4M3 14l7 4 7-4"/></>,
  variables: <><path d="M3 14h3l3-8 3 11 2.5-7H17"/></>,
  parameters: <><rect x="4" y="2.5" width="12" height="15" rx="2"/><path d="M7.5 7h5M7.5 10h5M7.5 13h3"/></>,
  detail: <><circle cx="10" cy="10" r="7"/><path d="M10 9.5V14M10 6.5h.01"/></>,
  chevron: <path d="m5.5 8 4.5 4.5L14.5 8"/>,
  locate: <path d="M6 14 14 6M7 6h7v7"/>,
  minus: <path d="M4 10h12"/>,
  plus: <path d="M4 10h12m-6-6v12"/>,
  fit: <path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5"/>,
  move: <path d="M10 2v16M2 10h16M7 5l3-3 3 3m-6 10 3 3 3-3M5 7l-3 3 3 3m10-6 3 3-3 3"/>,
  stock: <path d="M3 5h14v10H3zM3 11h14"/>,
  flow: <path d="M1 10h4m10 0h4m-14-4 10 8V6L5 14z"/>,
  auxiliary: <><circle cx="10" cy="10" r="5.5"/><path d="M8 10c1-3 2 3 4 0"/></>,
  dependency: <path d="M2 10h2m2 0h2m2 0h2m1-3 4 3-4 3"/>,
  causal: <path d="M2 14c2-6 6-8 14-8m-3-3 3 3-3 3"/>,
  loop: <path d="M16 9a6 6 0 1 0-4 6.5M16 5v4h-4"/>,
  connection: <><path d="M4 10h12"/><circle cx="4" cy="10" r="2" fill="currentColor"/><circle cx="16" cy="10" r="2" fill="currentColor"/></>
};

export function Icon({ name, size = 18 }: { name: keyof typeof icons; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>;
}
