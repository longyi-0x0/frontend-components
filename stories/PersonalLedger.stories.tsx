import React, { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { mountLedgerForm, mountLedgerNavigation, mountLedgerTable, mountLedgerTag } from "../components/personal-ledger/ledger";

const icons: Record<string, string> = { "layout-dashboard": "▦", list: "☰", wallet: "▣", tag: "●" };
function icon(target: HTMLElement, name: string) { target.textContent = icons[name] ?? icons.tag; }

function LedgerExample({ view, onAction }: { view: "transactions" | "empty" | "navigation" | "form"; onAction: (id: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = host.current;
    if (!root) return;
    root.replaceChildren();
    if (view === "navigation") {
      const select = mountLedgerNavigation(root, [
        { id: "overview", label: "总览", icon: "layout-dashboard" },
        { id: "transactions", label: "流水", icon: "list" },
        { id: "accounts", label: "账户", icon: "wallet" }
      ], section => {
        select(section);
        onAction(section);
      }, icon);
      select("overview");
      return;
    }
    if (view === "form") {
      mountLedgerForm(root, {
        label: "保存",
        populate: form => {
          const label = form.ownerDocument.createElement("label");
          label.textContent = "金额 ";
          const amount = form.ownerDocument.createElement("input");
          amount.inputMode = "decimal";
          label.append(amount);
          form.append(label);
          return async () => {
            if (!amount.value.trim()) throw new Error("请输入金额");
          };
        },
        onCancel: () => onAction("cancel"),
        onSave: () => onAction("save"),
        onError: error => error instanceof Error ? error.message : String(error)
      });
      return;
    }
    mountLedgerTable(root, ["类型", "金额", "标签", "操作"], view === "empty" ? [] : [
      ["支出", "¥52.00", cell => mountLedgerTag(cell, { name: "餐饮", tone: "food" }, icon), cell => {
        const edit = cell.ownerDocument.createElement("button");
        edit.textContent = "编辑";
        edit.onclick = () => onAction("meal");
        cell.append(edit);
      }],
      ["收入", "¥800.00", cell => mountLedgerTag(cell, { name: "收入", tone: "income" }, icon), ""]
    ]);
  }, [onAction, view]);
  return <div ref={host} style={{ width: view === "navigation" ? 180 : "min(520px, calc(100vw - 32px))" }} />;
}

const meta = {
  id: "personal-ledger",
  title: "重型组件/编辑器与表格/账本流水表与导航",
  component: LedgerExample,
  args: { onAction: fn(), view: "transactions" }
} satisfies Meta<typeof LedgerExample>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Transactions: Story = {
  name: "流水和行操作",
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "编辑" }));
    await expect(args.onAction).toHaveBeenCalledWith("meal");
  }
};

export const Empty: Story = { name: "空表", args: { view: "empty" } };

export const Navigation: Story = {
  name: "账本导航",
  args: { view: "navigation" },
  play: async ({ canvas, userEvent, args }) => {
    const accounts = canvas.getByRole("button", { name: "账户" });
    await userEvent.click(accounts);
    await expect(accounts).toHaveAttribute("aria-current", "page");
    await expect(args.onAction).toHaveBeenCalledWith("accounts");
  }
};

export const TransactionForm: Story = {
  name: "录入流水表单",
  args: { view: "form" },
  play: async ({ canvas, userEvent, args }) => {
    const save = canvas.getByRole("button", { name: "保存" });
    await userEvent.click(save);
    await expect(await canvas.findByRole("alert")).toHaveTextContent("请输入金额");
    await userEvent.type(canvas.getByRole("textbox", { name: "金额" }), "52.00");
    await userEvent.click(save);
    await expect(args.onAction).toHaveBeenCalledWith("save");
  }
};
