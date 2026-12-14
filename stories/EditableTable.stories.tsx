import type { Meta, StoryObj } from "@storybook/react-vite";
import { EditableTable } from "../index";

const meta = {
  id: "editable-table",
  title: "重型组件/编辑器与表格/可编辑数据表格",
  component: EditableTable,
  args: {
    columns: [{ key: "name", label: "项目", editable: true }, { key: "owner", label: "负责人" }],
    rows: [{ id: "1", name: "组件库", owner: "设计" }, { id: "2", name: "发布流程", owner: "工程" }],
    editable: true,
    initialSort: "name"
  }
} satisfies Meta<typeof EditableTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { name: "默认" };
export const Compact: Story = { name: "紧凑", args: { density: "compact" } };
export const Empty: Story = { name: "空数据", args: { rows: [] } };
