import * as THREE from 'three';

export type CinematicSequenceType =
  | 'CARD_INSERT'
  | 'HENSHIN'
  | 'FINAL_ATTACK'
  | 'VIOLENT_EMOTION'
  | 'CLOCK_UP';

interface Keyframe {
  time: number;
  pos: [number, number, number];
  look: [number, number, number];
}

const SEQUENCES: Record<CinematicSequenceType, { duration: number; frames: Keyframe[] }> = {
  CARD_INSERT: {
    duration: 1.05,
    frames: [
      { time: 0.0, pos: [1.35, 1.35, 5.1], look: [0, 0.25, 0] },
      { time: 0.55, pos: [0.55, 2.25, 3.85], look: [0, 0.62, 0] },
      { time: 1.05, pos: [0.35, 1.85, 4.35], look: [0, 0.35, 0] }
    ]
  },
  HENSHIN: {
    duration: 3.1,
    frames: [
      // Snap push-in to the central crystal lens on slam-close
      { time: 0.0, pos: [0.15, 0.18, 4.35], look: [0, 0.0, 0] },
      { time: 0.45, pos: [0.0, 0.02, 3.65], look: [0, -0.02, 0] },
      // Dramatic low-angle hero arc sweep left -> right as hologram cards converge
      { time: 1.35, pos: [-2.45, -0.35, 5.25], look: [0, 0.05, 0] },
      { time: 2.35, pos: [2.35, 0.45, 5.65], look: [-0.12, -0.08, 0] },
      // Settle gracefully back into collector HERO composition
      { time: 3.1, pos: [1.55, 0.55, 6.15], look: [-0.22, -0.16, 0] }
    ]
  },
  FINAL_ATTACK: {
    duration: 4.5,
    frames: [
      // Pull out behind the 10 giant magenta cards corridor!
      { time: 0.0, pos: [1.4, 0.85, 7.6], look: [0, 0.15, 2.0] },
      { time: 0.9, pos: [0.0, 0.38, 10.6], look: [0, 0.12, 0.0] },
      // Hold dramatically while all 10 cards materialize down the tunnel
      { time: 1.65, pos: [0.0, 0.32, 10.4], look: [0, 0.1, 0.0] },
      // Iconic Rider Kick POV high-speed dive straight through all 10 cards!
      { time: 2.75, pos: [0.0, 0.12, 3.05], look: [0, 0.0, 0.0] },
      // Recoil shockwave pull-out to panoramic WIDE view
      { time: 3.45, pos: [2.4, 1.15, 7.8], look: [-0.1, 0.05, 1.2] },
      { time: 4.5, pos: [2.8, 1.35, 8.2], look: [-0.15, 0.05, 1.5] }
    ]
  },
  VIOLENT_EMOTION: {
    duration: 3.2,
    frames: [
      { time: 0.0, pos: [0.2, -0.15, 4.2], look: [0, 0.05, 0] },
      { time: 0.9, pos: [-1.85, -0.88, 4.85], look: [0, 0.15, 0] },
      { time: 2.1, pos: [2.1, -0.65, 5.2], look: [0, 0.12, 0] },
      { time: 3.2, pos: [1.55, 0.55, 6.15], look: [-0.22, -0.16, 0] }
    ]
  },
  CLOCK_UP: {
    duration: 3.0,
    frames: [
      { time: 0.0, pos: [1.2, 0.4, 5.4], look: [0, 0, 0] },
      { time: 0.65, pos: [-3.2, 0.25, 4.3], look: [0, 0, 0] },
      { time: 1.65, pos: [3.2, 0.65, 4.5], look: [0, 0, 0] },
      { time: 3.0, pos: [1.55, 0.55, 6.15], look: [-0.22, -0.16, 0] }
    ]
  }
};

/**
 * Tokusatsu Dynamic Camera Director.
 * Orchestrates dramatic push-ins, hero orbits, and the 10-card Final Attack tunnel dive.
 * Automatically yields control immediately whenever the user interacts with OrbitControls.
 */
export class CinematicDirector {
  private enabled = true;
  private activeType: CinematicSequenceType | null = null;
  private elapsed = 0;

  private readonly startPos = new THREE.Vector3();
  private readonly startLook = new THREE.Vector3();
  private readonly outPos = new THREE.Vector3();
  private readonly outLook = new THREE.Vector3();

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.cancel();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public isActive(): boolean {
    return this.activeType !== null;
  }

  public cancel() {
    this.activeType = null;
  }

  public play(
    type: CinematicSequenceType,
    currentCamPos: THREE.Vector3,
    currentLookTarget: THREE.Vector3
  ) {
    if (!this.enabled) return;
    this.activeType = type;
    this.elapsed = 0;
    this.startPos.copy(currentCamPos);
    this.startLook.copy(currentLookTarget);
  }

  /**
   * Computes smoothly interpolated camera position & lookAt target for the current frame.
   * Applies portrait aspect compensation so mobile screens never clip the belt.
   */
  public update(
    dt: number,
    aspect: number,
    camera: THREE.PerspectiveCamera,
    target: THREE.Vector3
  ): boolean {
    if (!this.enabled || !this.activeType) return false;

    const seq = SEQUENCES[this.activeType];
    this.elapsed += dt;

    const t = Math.min(this.elapsed, seq.duration);
    const frames = seq.frames;

    // Locate surrounding keyframes
    let k0 = frames[0];
    let k1 = frames[frames.length - 1];
    for (let i = 0; i < frames.length - 1; i++) {
      if (t >= frames[i].time && t <= frames[i + 1].time) {
        k0 = frames[i];
        k1 = frames[i + 1];
        break;
      }
    }

    const span = Math.max(0.0001, k1.time - k0.time);
    const rawU = THREE.MathUtils.clamp((t - k0.time) / span, 0, 1);
    // Smoothstep easing between keyframes
    const u = rawU * rawU * (3 - 2 * rawU);

    // Blend seamlessly from actual starting camera position during the first 0.25s
    const blendIn = THREE.MathUtils.clamp(this.elapsed / 0.28, 0, 1);
    const blendEase = blendIn * blendIn * (3 - 2 * blendIn);

    this.outPos.set(
      THREE.MathUtils.lerp(k0.pos[0], k1.pos[0], u),
      THREE.MathUtils.lerp(k0.pos[1], k1.pos[1], u),
      THREE.MathUtils.lerp(k0.pos[2], k1.pos[2], u)
    );
    this.outLook.set(
      THREE.MathUtils.lerp(k0.look[0], k1.look[0], u),
      THREE.MathUtils.lerp(k0.look[1], k1.look[1], u),
      THREE.MathUtils.lerp(k0.look[2], k1.look[2], u)
    );

    // Portrait mobile framing scale so the wide Decadriver (including wide-open handles during CARD_INSERT) stays neatly inside narrow viewports
    if (aspect < 1.0) {
      const mobileScale = THREE.MathUtils.clamp(1.22 / Math.max(aspect, 0.38), 1.15, 2.75);
      this.outLook.x = 0;
      this.outLook.y -= 0.16;
      const offset = this.outPos.clone().sub(this.outLook);
      offset.x *= this.activeType === 'CARD_INSERT' ? 0.35 : 0.62;
      offset.multiplyScalar(mobileScale);
      if (this.activeType === 'CARD_INSERT') {
        const vFovRad = THREE.MathUtils.degToRad(camera.fov || 40);
        const tanHalfH = Math.tan(vFovRad * 0.5) * Math.max(aspect, 0.35);
        const minOpenDist = 3.35 / tanHalfH;
        if (offset.length() < minOpenDist) {
          offset.setLength(minOpenDist);
        }
      }
      this.outPos.copy(this.outLook).add(offset);
    }

    const finalPos = this.startPos.clone().lerp(this.outPos, blendEase);
    const finalLook = this.startLook.clone().lerp(this.outLook, blendEase);

    const damp = 1 - Math.exp(-8.5 * dt);
    camera.position.lerp(finalPos, damp);
    target.lerp(finalLook, damp);

    if (this.elapsed >= seq.duration) {
      this.activeType = null;
    }
    return true;
  }
}
