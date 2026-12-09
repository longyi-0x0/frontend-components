import * as THREE from "three";

export type VrAction = "approach" | "close" | "home" | "exit";

type Button = {
  action: VrAction;
  label: string;
  left: number;
  top: number;
};

const buttons: Button[] = [
  { action: "approach", label: "靠近主题", left: 24, top: 218 },
  { action: "close", label: "关闭详情", left: 282, top: 218 },
  { action: "home", label: "回到起点", left: 24, top: 280 },
  { action: "exit", label: "退出 VR", left: 282, top: 280 },
];
const buttonWidth = 238;
const buttonHeight = 52;

function fitText(context: CanvasRenderingContext2D, text: string, width: number) {
  if (context.measureText(text).width <= width) return text;
  const letters = Array.from(text);
  do {
    letters.pop();
  } while (context.measureText(letters.join("") + "…").width > width);
  return letters.join("") + "…";
}

export function createVrPanel(document: Document) {
  const canvas = document.createElement("canvas");
  canvas.width = 1088;
  canvas.height = 720;
  const context = canvas.getContext("2d")!;
  context.scale(2, 2);
  const width = canvas.width / 2;
  const height = canvas.height / 2;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.76 * height / width),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, fog: false, toneMapped: false, depthTest: false, depthWrite: false }),
  );
  mesh.renderOrder = 20;
  mesh.visible = false;

  return {
    mesh,
    actionAt(uv: THREE.Vector2, hasTopic: boolean) {
      const x = uv.x * width;
      const y = (1 - uv.y) * height;
      return buttons.find(button => (hasTopic || button.top === 280)
        && x >= button.left && x <= button.left + buttonWidth
        && y >= button.top && y <= button.top + buttonHeight)?.action;
    },
    draw(lines: string[], hasTopic: boolean, hovered: ReadonlySet<VrAction>) {
      context.fillStyle = "#16212c";
      context.fillRect(0, 0, width, height);
      context.strokeStyle = "#577691";
      context.lineWidth = 2;
      context.strokeRect(1, 1, width - 2, height - 2);
      context.textBaseline = "middle";
      context.textAlign = "left";
      lines.forEach((line, index) => {
        context.fillStyle = index === 0 ? "#ffffff" : "#dce9f2";
        context.font = index === 0 ? "bold 30px sans-serif" : "21px sans-serif";
        context.fillText(fitText(context, line, width - 48), 24, 34 + index * 34);
      });
      for (const button of buttons) {
        const enabled = hasTopic || button.top === 280;
        context.fillStyle = hovered.has(button.action) ? "#a5e4ff" : enabled ? "#304f67" : "#263440";
        context.fillRect(button.left, button.top, buttonWidth, buttonHeight);
        context.fillStyle = hovered.has(button.action) ? "#0b2637" : enabled ? "#ffffff" : "#a2aeb6";
        context.textAlign = "center";
        context.font = "bold 22px sans-serif";
        context.fillText(button.label, button.left + buttonWidth / 2, button.top + buttonHeight / 2);
      }
      texture.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      texture.dispose();
    },
  };
}
