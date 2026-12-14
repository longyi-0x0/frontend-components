import React, { useMemo, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { GraphCanvas, type GraphCanvasThemeMode } from "../components/clew/graph";
import { CanvasFrame, graphStoryData, ignoreAnchor } from "./clew-graph-fixture";

function GraphCanvasPreview({ themeMode, selected }: { themeMode: GraphCanvasThemeMode; selected: boolean }) {
  const [topic, setTopic] = useState<string | null>(selected ? "layout" : null);
  const data = useMemo(() => graphStoryData(topic), [topic]);
  return (
    <CanvasFrame>
      {() => (
        <GraphCanvas {...data} themeMode={themeMode} onSelectTopic={setTopic} onSelectedTopicAnchorChange={ignoreAnchor}
          graphCacheKey="storybook-clew-graph" initialZoom={0.7} disableIdleAnimations
          backgroundFill={themeMode === "light" ? "#f7f7f4" : "#000"} />
      )}
    </CanvasFrame>
  );
}

const meta = {
  id: "clew-graph-2d",
  title: "重型组件/图谱与画布/2D 学习图谱",
  component: GraphCanvasPreview,
  args: { themeMode: "dark", selected: false },
  parameters: { controls: { include: ["themeMode"] } }
} satisfies Meta<typeof GraphCanvasPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Dark: Story = { name: "深色图谱" };
export const Prerequisites: Story = { name: "浅色 · 先修路径", args: { themeMode: "light", selected: true } };
