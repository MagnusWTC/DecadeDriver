export type OrientationPreference = 'AUTO' | 'PORTRAIT' | 'LANDSCAPE';

export interface StagePoint {
  x: number;
  y: number;
  stageWidth: number;
  stageHeight: number;
}

export interface StageRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Maps physical browser viewport coordinates (clientX, clientY) into stage-local coordinates.
 * When `forcedLandscape` is active, `.app-stage` is rotated 90° clockwise across a portrait screen
 * (screenW x screenH -> stageW = screenH, stageH = screenW):
 *   stageX = clientY
 *   stageY = screenW - clientX
 */
export function clientToStagePoint(
  clientX: number,
  clientY: number,
  forcedLandscape: boolean
): StagePoint {
  const screenW = window.innerWidth;
  const screenH = window.innerHeight;
  if (!forcedLandscape) {
    return { x: clientX, y: clientY, stageWidth: screenW, stageHeight: screenH };
  }
  return {
    x: clientY,
    y: screenW - clientX,
    stageWidth: screenH,
    stageHeight: screenW
  };
}

/**
 * Converts a DOM element's physical getBoundingClientRect() into stage-local coordinates
 * when `.app-stage` is rotated 90° clockwise.
 */
export function elementToStageRect(el: Element, forcedLandscape: boolean): StageRect {
  const r = el.getBoundingClientRect();
  if (!forcedLandscape) {
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  }
  const screenW = window.innerWidth;
  return {
    left: r.top,
    top: screenW - r.right,
    width: r.height,
    height: r.width
  };
}

/**
 * Wraps a PointerEvent so OrbitControls reads rotated stage-local clientX/clientY
 * seamlessly when forced CSS landscape mode is active.
 */
export function adaptPointerEventForStage(e: PointerEvent, forcedLandscape: boolean): PointerEvent {
  if (!forcedLandscape) return e;
  const pt = clientToStagePoint(e.clientX, e.clientY, true);
  return new Proxy(e, {
    get(target, prop, receiver) {
      if (prop === 'clientX' || prop === 'pageX') return pt.x;
      if (prop === 'clientY' || prop === 'pageY') return pt.y;
      const val = Reflect.get(target, prop, target);
      return typeof val === 'function' ? val.bind(target) : val;
    }
  });
}

/**
 * Best-effort native screen orientation lock (works on fullscreen Android / Capacitor WebView;
 * silently falls back on iOS Safari & Bilibili WKWebView where CSS forced-landscape takes over).
 */
export async function tryLockNativeOrientation(target: 'PORTRAIT' | 'LANDSCAPE'): Promise<boolean> {
  try {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { lock?: (mode: string) => Promise<void>; unlock?: () => void })
      | undefined;
    if (!orientation || typeof orientation.lock !== 'function') return false;
    await orientation.lock(target === 'LANDSCAPE' ? 'landscape' : 'portrait');
    return true;
  } catch {
    return false;
  }
}

export function tryUnlockNativeOrientation() {
  try {
    const orientation = window.screen?.orientation as
      | (ScreenOrientation & { unlock?: () => void })
      | undefined;
    orientation?.unlock?.();
  } catch {
    // Ignore unsupported environments
  }
}
