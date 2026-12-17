/**
 * Safe tactile vibration helper for mobile & handheld devices.
 * Silently no-ops on desktop browsers or iOS Safari where Vibration API is unavailable.
 */
function vibrate(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore permission / browser restrictions
    }
  }
}

export const haptics = {
  /** Subtle click for card selection, favorite toggle, or UI pills */
  tap: () => vibrate(10),
  /** Mechanical detent snap when pulling Decadriver handles open */
  handleOpen: () => vibrate([14, 24, 18]),
  /** Optical latch click when Rider Card seats into slot */
  cardLock: () => vibrate([12, 18, 28]),
  /** Heavy slam + core rotation impact on Henshin */
  henshinSlam: () => vibrate([32, 24, 52]),
  /** Multi-stage shockwave burst for FINAL ATTACK RIDE */
  finalAttack: () => vibrate([42, 26, 36, 22, 78]),
  /** Crisp double-click feel for Tsukasa's twin-lens camera shutter */
  cameraShutter: () => vibrate([16, 28, 12])
};
