import type { StorybookConfig } from "@storybook/react-vite";

const config: StorybookConfig = {
  stories: ["../stories/*.stories.tsx"],
  staticDirs: [{ from: "../components/clew/graph/licenses", to: "/clew-graph-licenses" }],
  addons: ["@storybook/addon-docs"],
  framework: "@storybook/react-vite"
};

export default config;
