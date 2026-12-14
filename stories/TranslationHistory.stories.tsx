import React, { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { mountTranslationHistory } from "../components/ai-translate/translation";

const items = [
  { id: 1, preview: "The library is quiet in the morning.", description: "简体中文 · 12/9/26, 9:30 AM" },
  { id: 2, preview: "请把笔记放在桌上。", description: "英语 · 12/8/26, 6:12 PM" }
];

function TranslationHistoryPreview({
  loading,
  empty,
  onSelect,
  onLoadMore,
  onRefresh
}: {
  loading: boolean;
  empty: boolean;
  onSelect: (id: number | string) => void;
  onLoadMore: () => void;
  onRefresh: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    const history = mountTranslationHistory(root.current, {
      onLoadMore,
      onRefresh,
      onSelect: id => {
        history.markSelected(id);
        onSelect(id);
      }
    });
    history.setItems(empty ? [] : items, 1);
    history.setHasMore(!empty);
    history.setLoading(loading);
    history.setStatus(loading ? "正在加载历史…" : empty ? "暂无翻译记录。" : "");
    return () => history.element.remove();
  }, [loading, empty, onSelect, onLoadMore, onRefresh]);
  return <div className="local-ai-translate" ref={root} />;
}

const meta = {
  id: "ai-translate-history",
  title: "基础组件/翻译历史列表",
  component: TranslationHistoryPreview,
  args: {
    loading: false,
    empty: false,
    onLoadMore: fn(),
    onRefresh: fn(),
    onSelect: fn()
  }
} satisfies Meta<typeof TranslationHistoryPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Entries: Story = {
  name: "选择记录",
  play: async ({ args, canvas, userEvent }) => {
    const row = await canvas.findByRole("button", { name: /请把笔记放在桌上/ });
    await userEvent.click(row);
    await expect(row).toHaveAttribute("aria-current", "true");
    await expect(args.onSelect).toHaveBeenCalledWith(2);
  }
};

export const Loading: Story = {
  name: "加载历史",
  args: { loading: true }
};

export const Empty: Story = {
  name: "暂无记录",
  args: { empty: true }
};
