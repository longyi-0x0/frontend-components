import * as THREE from "three";
import { createVrPanel, type VrAction } from "./graph-vr-panel";

type VrTopic = {
  id: string;
  title: string;
  status: string;
  prerequisites: string[];
  position: THREE.Vector3;
};

type Options = {
  document: Document;
  session: XRSession;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  nodes: THREE.InstancedMesh;
  topics: VrTopic[];
  selectedTopic: () => string | null;
  selectTopic: (id: string | null) => void;
  exit: () => void;
};

const up = new THREE.Vector3(0, 1, 0);
const forward = new THREE.Vector3(0, 0, -1);
const rayLength = 12;
const turnAngle = Math.PI / 6;
const deadZone = 0.2;
const fadeHalfMs = 120;

function stick(source: XRInputSource | undefined): readonly [number, number] | undefined {
  const gamepad = source?.gamepad;
  if (gamepad?.mapping !== "xr-standard") return;
  if (gamepad.axes.length >= 4) return [gamepad.axes[2], gamepad.axes[3]];
  if (gamepad.axes.length === 2 && gamepad.buttons[3]?.pressed !== undefined) {
    return [gamepad.axes[0], gamepad.axes[1]];
  }
}

export function createGraphVrControls(options: Options) {
  const { document, session, camera, scene, nodes, topics, selectedTopic, selectTopic, exit } = options;
  const topicsById = new Map(topics.map(topic => [topic.id, topic]));
  const rig = new THREE.Group();
  scene.add(rig);
  rig.add(camera);

  const panel = createVrPanel(document);
  rig.add(panel.mesh);
  const fade = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0x000000, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, fog: false,
    }),
  );
  fade.renderOrder = 30;
  fade.visible = false;
  rig.add(fade);

  const hoverCanvas = document.createElement("canvas");
  hoverCanvas.width = 640;
  hoverCanvas.height = 68;
  const hoverContext = hoverCanvas.getContext("2d")!;
  const hoverTexture = new THREE.CanvasTexture(hoverCanvas);
  hoverTexture.colorSpace = THREE.SRGBColorSpace;
  hoverTexture.minFilter = THREE.LinearFilter;
  hoverTexture.generateMipmaps = false;
  const hoverLabel = new THREE.Sprite(new THREE.SpriteMaterial({
    map: hoverTexture, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
  }));
  hoverLabel.scale.set(0.64, 0.068, 1);
  hoverLabel.renderOrder = 19;
  hoverLabel.visible = false;
  scene.add(hoverLabel);

  const beams = new Map<XRInputSource, THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>>();
  const beamGeometry = new THREE.BoxGeometry(0.003, 0.003, 1);
  const beamMaterial = new THREE.MeshBasicMaterial({ color: 0x87cfff, fog: false, toneMapped: false });
  const hitMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false });
  const raycaster = new THREE.Raycaster();
  raycaster.far = rayLength;
  const eye = new THREE.Vector3();
  const heading = new THREE.Vector3(0, 0, -1);
  const right = new THREE.Vector3();
  const eyeWorld = new THREE.Vector3();
  const targetWorld = new THREE.Vector3();
  const rayRotation = new THREE.Quaternion();
  const viewerRotation = new THREE.Quaternion();
  const movement = new THREE.Vector3();
  const panelActions = new Set<VrAction>();
  const pendingSelections = new Map<XRInputSource, XRRigidTransform>();
  let lastFrameTime: number | undefined;
  let moveSource: XRInputSource | undefined;
  let turnSource: XRInputSource | undefined;
  let moveArmed = false;
  let turnArmed = false;
  let panelPlaced = false;
  let panelSignature = "";
  let hoverTopicId: string | undefined;
  let transition: { start: number; target: VrTopic | null; arrivedAt?: number } | null = null;
  let referenceSpace: XRReferenceSpace | null = null;

  function clearInput() {
    lastFrameTime = undefined;
    moveArmed = false;
    turnArmed = false;
    pendingSelections.clear();
    hoverLabel.visible = false;
    for (const beam of beams.values()) beam.visible = false;
  }

  function placePanel() {
    right.crossVectors(heading, up);
    panel.mesh.position.copy(eye).addScaledVector(heading, 1.45).addScaledVector(right, 0.38);
    panel.mesh.position.y -= 0.5;
    panel.mesh.quaternion.setFromAxisAngle(up, Math.atan2(-heading.x, -heading.z));
    panel.mesh.visible = true;
    panelPlaced = true;
  }

  function aim(pose: XRRigidTransform, hasTopic: boolean) {
    const position = pose.position;
    const orientation = pose.orientation;
    raycaster.ray.origin.set(position.x, position.y, position.z).applyMatrix4(rig.matrixWorld);
    rayRotation.copy(rig.quaternion).multiply(viewerRotation.set(orientation.x, orientation.y, orientation.z, orientation.w));
    raycaster.ray.direction.copy(forward).applyQuaternion(rayRotation);
    const panelHit = raycaster.intersectObject(panel.mesh, false)[0];
    if (panelHit?.uv) return { distance: panelHit.distance, action: panel.actionAt(panelHit.uv, hasTopic) };
    const hit = raycaster.intersectObject(nodes, false)[0];
    if (hit?.instanceId !== undefined) return { distance: hit.distance, topic: topics[hit.instanceId] };
    return { distance: rayLength };
  }

  function onSelect(event: XRInputSourceEvent) {
    if (!referenceSpace || session.visibilityState !== "visible" || transition) return;
    const pose = event.frame.getPose(event.inputSource.targetRaySpace, referenceSpace);
    if (pose) pendingSelections.set(event.inputSource, pose.transform);
  }

  function onSourcesChanged(event: XRInputSourcesChangeEvent) {
    for (const source of event.removed) {
      beams.get(source)?.removeFromParent();
      beams.delete(source);
      pendingSelections.delete(source);
      if (moveSource === source) moveArmed = false;
      if (turnSource === source) turnArmed = false;
    }
  }

  function onVisibilityChanged() {
    clearInput();
    transition = null;
    fade.visible = false;
  }

  function updateLocomotion(delta: number, trackedPointers: Map<XRInputSource, XRPose>) {
    let nextMove: XRInputSource | undefined;
    let nextTurn: XRInputSource | undefined;
    for (const source of trackedPointers.keys()) {
      if (!stick(source)) continue;
      if (source.handedness === "left") nextMove ??= source;
      if (source.handedness === "right") nextTurn ??= source;
    }
    if (moveSource !== nextMove) moveArmed = false;
    if (turnSource !== nextTurn) turnArmed = false;
    moveSource = nextMove;
    turnSource = nextTurn;

    const turn = stick(turnSource)?.[0] ?? 0;
    if (Math.abs(turn) <= deadZone) turnArmed = true;
    if (turnArmed && Math.abs(turn) > 0.7) {
      turnArmed = false;
      eyeWorld.copy(eye).applyQuaternion(rig.quaternion).add(rig.position);
      rig.rotateY(-Math.sign(turn) * turnAngle);
      rig.position.copy(eyeWorld).sub(movement.copy(eye).applyQuaternion(rig.quaternion));
    }

    const [side, back] = stick(moveSource) ?? [0, 0];
    const magnitude = Math.hypot(side, back);
    if (magnitude <= deadZone) {
      moveArmed = true;
    } else if (moveArmed) {
      right.crossVectors(heading, up);
      const speed = 0.85 * (Math.min(magnitude, 1) - deadZone) / (1 - deadZone);
      movement.copy(right).multiplyScalar(side).addScaledVector(heading, -back)
        .normalize().multiplyScalar(speed * delta).applyQuaternion(rig.quaternion);
      rig.position.add(movement);
    }
  }

  function updateTransition(time: number) {
    if (!transition) return;
    const elapsed = time - transition.start;
    if (elapsed >= fadeHalfMs && transition.arrivedAt === undefined) {
      transition.arrivedAt = time;
      if (transition.target) {
        targetWorld.copy(transition.target.position).applyMatrix4(nodes.matrixWorld);
        targetWorld.addScaledVector(movement.copy(heading).applyQuaternion(rig.quaternion), -1.25);
        rig.position.copy(targetWorld).sub(movement.copy(eye).applyQuaternion(rig.quaternion));
      } else {
        rig.position.set(0, 0, 0);
        rig.quaternion.identity();
      }
      placePanel();
    }
    fade.position.copy(eye);
    fade.material.opacity = transition.arrivedAt === undefined
      ? elapsed / fadeHalfMs : Math.max(0, 1 - (time - transition.arrivedAt) / fadeHalfMs);
    fade.visible = fade.material.opacity > 0;
    if (!fade.visible) transition = null;
  }

  function update(time: number, frame: XRFrame, space: XRReferenceSpace | null) {
    referenceSpace = space;
    const pose = space && frame.getViewerPose(space);
    if (!space || !pose || session.visibilityState !== "visible") {
      clearInput();
      transition = null;
      fade.visible = false;
      return;
    }
    const { position, orientation } = pose.transform;
    eye.set(position.x, position.y, position.z);
    movement.copy(forward).applyQuaternion(viewerRotation.set(orientation.x, orientation.y, orientation.z, orientation.w));
    movement.y = 0;
    if (movement.lengthSq() > 0.001) heading.copy(movement).normalize();
    if (!panelPlaced) placePanel();
    const delta = lastFrameTime === undefined ? 0 : Math.min((time - lastFrameTime) / 1000, 0.05);
    lastFrameTime = time;
    const trackedPointers = new Map<XRInputSource, XRPose>();
    for (const source of session.inputSources) {
      if (source.targetRayMode !== "tracked-pointer") continue;
      const pointer = frame.getPose(source.targetRaySpace, space);
      if (pointer) trackedPointers.set(source, pointer);
    }
    nodes.updateWorldMatrix(true, false);
    if (transition) updateTransition(time);
    else updateLocomotion(pendingSelections.size ? 0 : delta, trackedPointers);
    rig.updateMatrixWorld(true);

    let selected = topicsById.get(selectedTopic() ?? "");
    for (const [source, transform] of pendingSelections) {
      if (transition) break;
      if (source.targetRayMode === "tracked-pointer" && !trackedPointers.has(source)) continue;
      const hit = aim(transform, Boolean(selected));
      if (hit.action === "exit") {
        pendingSelections.clear();
        exit();
        return;
      }
      if (hit.action === "approach" || hit.action === "home") {
        transition = { start: time, target: hit.action === "approach" ? selected ?? null : null };
        moveArmed = false;
        turnArmed = false;
      } else if (hit.topic) {
        selected = hit.topic;
        selectTopic(hit.topic.id);
        placePanel();
      } else if (hit.action === "close") {
        selected = undefined;
        selectTopic(null);
      } else if (hit.distance === rayLength) {
        placePanel();
      }
    }
    pendingSelections.clear();
    rig.updateMatrixWorld(true);

    panelActions.clear();
    let hovered: VrTopic | undefined;
    for (const beam of beams.values()) beam.visible = false;
    for (const [source, pointer] of trackedPointers) {
      if (transition) break;
      let beam = beams.get(source);
      if (!beam) {
        beam = new THREE.Mesh(beamGeometry, beamMaterial);
        scene.add(beam);
        beams.set(source, beam);
      }
      const hit = aim(pointer.transform, Boolean(selected));
      if (hit.action) panelActions.add(hit.action);
      hovered ??= hit.topic;
      const length = Math.min(hit.distance, hit.topic || hit.action ? rayLength : 2.5);
      beam.position.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, length / 2);
      beam.quaternion.copy(rayRotation);
      beam.scale.z = length;
      beam.material = hit.topic || hit.action ? hitMaterial : beamMaterial;
      beam.visible = true;
    }
    hoverLabel.visible = Boolean(hovered);
    if (hovered) {
      hoverLabel.position.copy(hovered.position).applyMatrix4(nodes.matrixWorld);
      hoverLabel.position.y += 0.1;
      if (hoverTopicId !== hovered.id) {
        hoverTopicId = hovered.id;
        hoverContext.fillStyle = "#16212c";
        hoverContext.fillRect(0, 0, hoverCanvas.width, hoverCanvas.height);
        hoverContext.fillStyle = "#ffffff";
        hoverContext.font = "38px sans-serif";
        hoverContext.textBaseline = "middle";
        hoverContext.textAlign = "center";
        const title = Array.from(hovered.title);
        hoverContext.fillText(title.slice(0, 32).join("") + (title.length > 32 ? "…" : ""), 320, 34, 604);
        hoverTexture.needsUpdate = true;
      }
    }

    const signature = [selected?.id, Boolean(moveSource), Boolean(turnSource), ...panelActions].join("|");
    if (signature !== panelSignature) {
      panelSignature = signature;
      const lines = selected
        ? [selected.title, selected.status, selected.prerequisites.length ? "先修主题" : "无先修主题",
          ...selected.prerequisites.slice(0, 2)]
        : ["Clew 图谱", moveSource ? "左摇杆移动" : "等待支持摇杆的左手柄", turnSource ? "右摇杆分段转向" : "等待支持摇杆的右手柄",
          "用扳机指选主题，指向空处可召回面板"];
      if (selected && selected.prerequisites.length > 2) lines.push(`另有 ${selected.prerequisites.length - 2} 个先修主题`);
      panel.draw(lines, Boolean(selected), panelActions);
    }
  }

  session.addEventListener("select", onSelect);
  session.addEventListener("inputsourceschange", onSourcesChanged);
  session.addEventListener("visibilitychange", onVisibilityChanged);
  return {
    update,
    dispose() {
      session.removeEventListener("select", onSelect);
      session.removeEventListener("inputsourceschange", onSourcesChanged);
      session.removeEventListener("visibilitychange", onVisibilityChanged);
      clearInput();
      for (const beam of beams.values()) beam.removeFromParent();
      beams.clear();
      beamGeometry.dispose();
      beamMaterial.dispose();
      hitMaterial.dispose();
      hoverLabel.removeFromParent();
      hoverLabel.material.dispose();
      hoverTexture.dispose();
      panel.dispose();
      fade.geometry.dispose();
      fade.material.dispose();
      camera.removeFromParent();
      rig.removeFromParent();
    },
  };
}
