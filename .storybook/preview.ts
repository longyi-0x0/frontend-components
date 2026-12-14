import type { Preview } from "@storybook/react-vite";

const preview: Preview = {
  parameters: {
    layout: "padded",
    options: {
      storySort: { order: ["设计系统", "布局", "基础组件", "重型组件"] }
    }
  }
};

export default preview;
