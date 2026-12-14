import React, { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { mountLedgerSnapshotChart } from "../components/personal-ledger/snapshot-chart";
import type { LedgerSnapshotPoint } from "../components/personal-ledger/snapshot-chart";

const now = new Date(2026, 11, 10, 12).getTime();
const snapshots: LedgerSnapshotPoint[] = [
  { id: "september", observedAt: new Date(2026, 8, 29, 12).getTime(), netAssetsCents: -8000 },
  { id: "november", observedAt: new Date(2026, 10, 22, 12).getTime(), netAssetsCents: 548000 },
  { id: "december", observedAt: new Date(2026, 11, 3, 12).getTime(), netAssetsCents: 570000 },
];
function SnapshotChart({ points, dark, width, trend, title }: {
  points: LedgerSnapshotPoint[];
  dark: boolean;
  width: number;
  trend?: boolean;
  title?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    host.current.replaceChildren();
    mountLedgerSnapshotChart(host.current, points, now, { trend, title });
  }, [points, trend, title]);
  return <div ref={host} className={dark ? "theme-dark" : "theme-light"}
    style={{ width, maxWidth: "100%", display: "flow-root" }} />;
}

const meta = {
  id: "个人账本-净资产走势",
  title: "重型组件/图表/净资产走势图",
  component: SnapshotChart,
  args: { points: snapshots, dark: true, width: 640 },
} satisfies Meta<typeof SnapshotChart>;
export default meta;
type Story = StoryObj<typeof meta>;

export const History: Story = {
  name: "深色主题",
  play: async ({ canvas, userEvent }) => {
    const older = canvas.queryByRole("button", { name: /¥80\.00$/ });
    await expect(older).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "近 3 个月" }));
    const marker = canvas.getByRole("button", { name: /¥80\.00$/ });
    await userEvent.click(marker);
    await expect(marker).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("status")).toHaveTextContent(/¥80\.00$/);
  },
};

export const Light: Story = { name: "浅色主题", args: { dark: false } };

export const SingleSnapshot: Story = {
  name: "手机上的单个快照",
  args: { points: snapshots.slice(-1), width: 320 },
};

export const Empty: Story = {
  name: "所选范围内没有快照",
  args: { points: snapshots.slice(0, 1), dark: false },
};

const estimates: LedgerSnapshotPoint[] = [
  { id: "start", observedAt: now - 14 * 86400000, netAssetsCents: 100000, kind: "estimate" },
  { id: "before", observedAt: now - 7 * 86400000, netAssetsCents: 95000, kind: "estimate" },
  { id: "after", observedAt: now - 7 * 86400000, netAssetsCents: 85000, kind: "estimate" },
  { id: "now", observedAt: now, netAssetsCents: 80000, kind: "estimate" },
];

export const AccountTrend: Story = {
  name: "账户走势含实测与流水",
  args: {
    title: "余额走势", trend: true,
    points: [...estimates, { ...estimates[0], id: "snapshot", kind: "snapshot" },
      { ...estimates[2], id: "flow", kind: "flow", delta: -10000 }],
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /实测/ }));
    await expect(canvas.getByRole("status")).toHaveTextContent("实测");
    await userEvent.click(canvas.getByRole("button", { name: /流水/ }));
    await expect(canvas.getByRole("status")).toHaveTextContent("流水");
  },
};

export const TotalTrend: Story = {
  name: "总览估算线",
  args: { title: "估算净资产走势", trend: true, points: estimates, width: 320 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("slider", { name: "查询时间" })).toBeInTheDocument();
    await expect(canvas.queryByRole("button", { name: /实测/ })).not.toBeInTheDocument();
  },
};
