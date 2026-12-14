import React, { useMemo, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Graph3DCanvas, type GraphCanvasThemeMode } from "../components/clew/graph";
import { CanvasFrame, graphStoryData, ignoreAnchor } from "./clew-graph-fixture";

const copy = {
  interactive3d: "交互式 3D 知识图谱",
  navigation3d: "按住鼠标右键转动视角 · WASD 移动 · Q/E 上下移动 · Shift 加速",
  resetView: "重置视角",
  untitled: "未命名"
};

function Graph3DCanvasPreview({ themeMode, selected }: { themeMode: GraphCanvasThemeMode; selected: boolean }) {
  const [topic, setTopic] = useState<string | null>(selected ? "forms" : null);
  const data = useMemo(() => graphStoryData(topic), [topic]);
  return (
    <CanvasFrame>
      {ownerDocument => (
        <Graph3DCanvas {...data} copy={copy} themeMode={themeMode} ownerDocument={ownerDocument}
          onSelectTopic={setTopic} onSelectedTopicAnchorChange={ignoreAnchor} />
      )}
    </CanvasFrame>
  );
}

const meta = {
  id: "clew-graph-3d",
  title: "重型组件/图谱与画布/3D 学习图谱",
  component: Graph3DCanvasPreview,
  args: { themeMode: "dark", selected: false },
  parameters: { controls: { include: ["themeMode"] } }
} satisfies Meta<typeof Graph3DCanvasPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Dark: Story = { name: "深色图谱" };
export const Prerequisites: Story = { name: "浅色 · 先修路径", args: { themeMode: "light", selected: true } };
