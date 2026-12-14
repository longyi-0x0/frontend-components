import React, { useEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { mountTranslationFields } from "../components/ai-translate/translation";

const record = {
  id: 1,
  source: "The library is quiet in the morning.",
  translation: "图书馆早上很安静。"
};

const exampleLink = "[翻译记录 #1](obsidian://local-ai-translate?vault=example&id=1)";

function TranslationFieldsPreview({
  editable,
  translated,
  writeClipboard
}: {
  editable: boolean;
  translated: boolean;
  writeClipboard: (text: string, document: Document) => Promise<void>;
}) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current) return;
    const lifetime = new AbortController();
    const fields = mountTranslationFields(root.current, {
      signal: lifetime.signal,
      editable,
      getCopyText: (value: typeof record, kind) => kind === "link" ? exampleLink : value.translation,
      writeClipboard
    });
    if (translated) fields.setRecord(record);
    return () => {
      lifetime.abort();
      fields.element.remove();
    };
  }, [editable, translated, writeClipboard]);
  return <div className="local-ai-translate" ref={root} />;
}

const meta = {
  id: "ai-translate-fields",
  title: "基础组件/原文与译文字段",
  component: TranslationFieldsPreview,
  args: {
    editable: true,
    translated: false,
    writeClipboard: fn(async (_text: string, _document: Document) => {})
  }
} satisfies Meta<typeof TranslationFieldsPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Input: Story = { name: "输入原文" };

export const Translated: Story = {
  name: "译文已生成",
  args: { translated: true },
  play: async ({ args, canvas, userEvent }) => {
    const copy = await canvas.findByRole("button", { name: "复制译文" });
    await userEvent.click(copy);
    await expect(await canvas.findByText("已复制译文。")).toBeVisible();
    await expect(args.writeClipboard).toHaveBeenCalledWith(record.translation, copy.ownerDocument);
  }
};

export const ReadOnly: Story = {
  name: "查看历史译文",
  args: { editable: false, translated: true }
};

export const ClipboardUnavailable: Story = {
  name: "剪贴板不可用",
  args: {
    translated: true,
    writeClipboard: fn(async (_text: string, _document: Document) => { throw new Error("剪贴板不可用"); })
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "复制链接" }));
    const field = await canvas.findByRole("textbox", { name: "翻译链接" });
    await expect(field).toHaveFocus();
    await expect(field).toHaveValue(exampleLink);
  }
};
