import React, { useLayoutEffect, useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn } from "storybook/test";
import { mountFdReferences, type FdDefinition, type FdReference } from "../components/fd-view/layer-view";

function References({ definitions, references, onOpen }: {
  definitions: FdDefinition[]; references: FdReference[]; onOpen: (id:string, layer?:string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const mounted = mountFdReferences(host.current!, definitions, references, "App", onOpen);
    return () => mounted.destroy();
  }, [definitions, references, onOpen]);
  return <div ref={host} style={{ height: "min(620px,85vh)" }} />;
}

const definitions = ["App", "Sidebar", "Editor", "Button", "Draft"].map((id, i) =>
  ({id, width: i ? 240 : 1200, height: i ? 160 : 900, layers: i+1}));
const site = (from:string, to:string, instance:string, x=0) =>
  ({from, to, instance, layer:"Main", coords:[x,16,240,160]});
const references = [site("App","Sidebar","left"),site("App","Editor","right",260),
  site("Editor","Button","save"),site("Editor","Button","cancel",260),
  site("Sidebar","Button","new")];
const meta = {
  id: "fd-references", title: "重型组件/图谱与画布/Region 引用图", component: References,
  args: { definitions, references, onOpen: fn() },
} satisfies Meta<typeof References>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Shared: Story = {
  name: "共享定义与重复实例",
  play: async ({canvas,userEvent,args}) => {
    await userEvent.click(await canvas.findByRole("button",{name:"Button", exact:true}));
    await expect(canvas.getByText("被引用 · 3")).toBeVisible();
    await userEvent.click(canvas.getByRole("button",{name:"Main / save"}));
    await expect(args.onOpen).toHaveBeenCalledWith("Editor","Main");
  }
};
export const Single: Story = { name:"仅入口", args:{ definitions: definitions.slice(0,1), references: [] } };
export const CrossLevel: Story = { name:"跨层引用", args: { references:[...references,site("App","Button","menu")] } };
export const Narrow: Story = { name:"窄屏", decorators: [Story => <div style={{width:350}}><Story /></div>] };
