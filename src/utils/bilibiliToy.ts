interface ToySafeArea {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

interface ToyContainerState {
  safeArea?: ToySafeArea;
}

interface BilibiliToySdk {
  isSupport?: (api: string) => boolean | Promise<boolean>;
  getContainerState?: () => ToyContainerState | Promise<ToyContainerState>;
  onContainerChange?: (cb: (state: ToyContainerState) => void) => (() => void) | void;
}

declare global {
  interface Window {
    toy?: BilibiliToySdk;
  }
}

function applySafeArea(safeArea?: ToySafeArea) {
  if (!safeArea || typeof document === 'undefined') return;
  const root = document.documentElement;
  const setPx = (name: string, value?: number) => {
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
      root.style.setProperty(name, `${Math.round(value)}px`);
    }
  };
  setPx('--toy-safe-top', safeArea.top);
  setPx('--toy-safe-right', safeArea.right);
  setPx('--toy-safe-bottom', safeArea.bottom);
  setPx('--toy-safe-left', safeArea.left);
}

/**
 * Integrates with Bilibili Toy App SDK (`window.toy`) to reserve safeArea
 * around the App's top capsule and bottom interaction bar.
 * Silently no-ops on Web / PC / non-Bilibili environments.
 */
export function initBilibiliToySafeArea() {
  if (typeof window === 'undefined') return;

  const setup = async () => {
    const toy = window.toy;
    if (!toy) return;

    try {
      let supported = true;
      if (typeof toy.isSupport === 'function') {
        supported = Boolean(await toy.isSupport('getContainerState'));
      }
      if (!supported) return;

      if (typeof toy.getContainerState === 'function') {
        const state = await toy.getContainerState();
        applySafeArea(state?.safeArea);
      }

      if (typeof toy.onContainerChange === 'function') {
        toy.onContainerChange((state) => {
          applySafeArea(state?.safeArea);
        });
      }
    } catch {
      // Ignore `unsupported` errors on desktop/mobile web browsers
    }
  };

  void setup();
}
