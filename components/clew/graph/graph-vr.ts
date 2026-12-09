import type { WebGLRenderer } from "three";

export type GraphVrState = "unavailable" | "ready" | "busy" | "active";

export function bindGraphVr(
  xr: XRSystem,
  manager: WebGLRenderer["xr"],
  onState: (state: GraphVrState) => void,
  onError: () => void,
) {
  let disposed = false;
  let supported = false;
  let supportCheck = 0;
  let session: XRSession | null = null;
  let attaching: Promise<void> | null = null;
  let ending: Promise<void> | null = null;
  let busy = false;

  const updateState = () => {
    if (disposed) return;
    onState(busy ? "busy" : session ? "active" : supported ? "ready" : "unavailable");
  };

  const checkSupport = async () => {
    const check = ++supportCheck;
    const available = await xr.isSessionSupported("immersive-vr").catch(() => false);
    if (check !== supportCheck || disposed) return;
    supported = available;
    updateState();
  };

  const onSessionEnd = () => {
    session = null;
    updateState();
  };

  const endCurrentSession = () => {
    if (!ending && session) {
      ending = session.end().finally(() => { ending = null; });
    }
    return ending;
  };

  const toggle = async () => {
    if (disposed || busy || (!session && !supported)) return;
    busy = true;
    updateState();
    try {
      if (session) {
        await endCurrentSession();
        return;
      }
      const next = await xr.requestSession("immersive-vr");
      if (disposed) {
        await next.end();
        return;
      }
      session = next;
      next.addEventListener("end", onSessionEnd, { once: true });
      const attachment = manager.setSession(next);
      attaching = attachment;
      try {
        await attachment;
      } catch (error) {
        if (session === next) await endCurrentSession()?.catch(() => undefined);
        throw error;
      } finally {
        attaching = null;
      }
    } catch {
      if (!disposed) onError();
    } finally {
      busy = false;
      updateState();
    }
  };

  manager.enabled = true;
  manager.setReferenceSpaceType("local");
  xr.addEventListener("devicechange", checkSupport);
  void checkSupport();

  return {
    toggle,
    dispose() {
      disposed = true;
      xr.removeEventListener("devicechange", checkSupport);
      const endSession = () => endCurrentSession()?.catch(() => undefined);
      return attaching ? attaching.then(endSession, endSession) : endSession();
    },
  };
}
