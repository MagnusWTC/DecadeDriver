import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying float vWaveCrest;
  uniform float uTime;
  uniform float uProgress;
  uniform float uLayerOffset;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Monumental gentle curved-portal arch + flowing silk drapery wave in 3D space
    float xCentered = (uv.x - 0.5) * 2.0;
    float portalCurve = -(xCentered * xCentered) * 0.62;

    float phase = uTime * 1.45 + uLayerOffset * 2.3;
    float slowBillow = sin(uv.x * 4.8 + phase + uv.y * 1.6) * 0.24;
    float fineRipple = cos(uv.x * 9.5 - phase * 1.35 + uv.y * 2.4) * 0.09;

    // Stronger gentle sway near the hanging bottom hem of the curtain
    float hangWeight = 0.45 + (1.0 - uv.y) * 0.65;
    float envelope = sin(clamp(uProgress, 0.0, 1.0) * 3.14159265);
    float disp = (slowBillow + fineRipple) * hangWeight * (0.45 + 0.55 * envelope);

    pos.z += portalCurve + disp;
    vWaveCrest = clamp((slowBillow + fineRipple) * 2.0 + 0.5, 0.0, 1.0);

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying float vWaveCrest;

  uniform float uTime;
  uniform float uProgress;
  uniform float uLayerSeed;
  uniform float uOpacityScale;
  uniform float uIsHighlightLayer;

  // Smooth C2 quintic value noise (zero grid artifacts)
  float hash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.52;
    mat2 rot = mat2(0.84, 0.54, -0.54, 0.84);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.02 + vec2(3.1, 1.7);
      a *= 0.5;
    }
    return v;
  }

  // Ridged aurora fold function: produces crisp luminous silk pleats like real Northern Lights!
  float ridgedAurora(vec2 p) {
    float n = vnoise(p);
    float r = 1.0 - abs(n * 2.0 - 1.0);
    return r * r;
  }

  void main() {
    float t = uTime * 0.52 + uLayerSeed * 4.7;

    // Vertically stretched coordinates -> authentic tall hanging Aurora Curtain folds
    vec2 p = vec2(vUv.x * 3.4, vUv.y * 0.82);

    // 2-level domain warping -> liquid-silver atmospheric smoke & flowing aurora drapes
    vec2 q = vec2(
      fbm(p + vec2(uLayerSeed * 2.1, -t * 0.42)),
      fbm(p + vec2(4.7 + uLayerSeed, 1.9 - t * 0.34))
    );
    float bodySmoke = fbm(p + 1.55 * q + vec2(t * 0.22, -t * 0.58));

    // Tall silky vertical aurora light pleats (organic, NOT periodic sine stripes!)
    float pleatA = ridgedAurora(vec2(vUv.x * 4.6 + q.x * 1.45 + t * 0.28, vUv.y * 0.72 - t * 0.38));
    float pleatB = ridgedAurora(vec2(vUv.x * 8.8 - q.y * 1.25 - t * 0.34, vUv.y * 1.05 - t * 0.55));
    float fineWisp = ridgedAurora(vec2(vUv.x * 14.0 + q.x * 1.8 + t * 0.45, vUv.y * 1.2 - t * 0.72));

    float silkFolds = pow(pleatA, 1.85) * 0.62 + pow(pleatB, 2.3) * 0.48 + pow(fineWisp, 3.0) * 0.25;

    // Authentic TV-show Decade Aurora Curtain 4-stage timing:
    // 0.00 -> 0.34: Curtain descends swiftly & densely from above, swallowing the old belt
    // 0.34 -> 0.56: Lush silver-grey veil holds full coverage while belt is 100% hidden & swapped
    // 0.56 -> 0.86: Curtain lifts & dissolves completely to 0 opacity by p = 0.86!
    // 0.86 -> 1.00: Curtain is 100% GONE while the new belt completes its smooth solid reveal!
    float dropFront = 1.05 - smoothstep(0.0, 0.32, uProgress) * 1.24;
    float liftTail = smoothstep(0.54, 0.86, uProgress) * 1.28;

    // Uneven organic hanging curtain drapes along bottom edge (like real Aurora Borealis)
    float bottomDrape = (q.x - 0.5) * 0.24 + (pleatA - 0.5) * 0.14;
    float topDrape = (q.y - 0.5) * 0.18;

    float enteredMask = smoothstep(dropFront - 0.16, dropFront + 0.1, vUv.y + bottomDrape);
    float exitMask = 1.0 - smoothstep(liftTail - 0.2, liftTail + 0.14, 1.0 - vUv.y + bottomDrape * 0.85);

    // Tall elliptical portal-veil side feathering (no hard rectangular edges!)
    float xDist = abs(vUv.x - 0.5) * 2.0;
    float yCurve = abs(vUv.y - 0.5) * 2.0;
    float edgeNoise = (q.x - 0.5) * 0.22 + (bodySmoke - 0.5) * 0.14;
    float portalSideMask = 1.0 - smoothstep(0.62 - yCurve * 0.1, 0.98, xDist + edgeNoise);
    float verticalCapMask = smoothstep(0.0, 0.12, vUv.y + topDrape * 0.4) * smoothstep(1.0, 0.84, vUv.y + topDrape * 0.4);

    // Luminous lower aurora hem glow (real Northern Lights & TV Dimension Wall glow brightest at the hanging lower rim!)
    float hemBand = exp(-pow(((vUv.y + bottomDrape) - max(0.08, dropFront + 0.05)) * 4.4, 2.0));
    float hemGlow = hemBand * (0.45 + 0.55 * pleatA) * (1.0 - smoothstep(0.58, 0.86, uProgress));

    // Authentic Kamen Rider Decade monochromatic liquid-silver / charcoal-grey palette!
    vec3 deepCharcoal = vec3(0.07, 0.075, 0.09);
    vec3 smokyPewter = vec3(0.36, 0.39, 0.43);
    vec3 liquidSilver = vec3(0.76, 0.79, 0.84);
    vec3 pearlWhite = vec3(0.96, 0.98, 1.0);

    float lum = clamp(bodySmoke * 0.55 + silkFolds * 0.72 + vWaveCrest * 0.14, 0.0, 1.0);
    vec3 col = mix(deepCharcoal, smokyPewter, smoothstep(0.12, 0.46, lum));
    col = mix(col, liquidSilver, smoothstep(0.42, 0.76, lum));
    col = mix(col, pearlWhite, smoothstep(0.74, 0.98, lum));

    // Add luminous pearlescent hem highlight and fine silver filaments
    col += vec3(0.88, 0.91, 0.96) * (hemGlow * 0.52 + pow(fineWisp, 3.8) * 0.32);

    float shapeMask = enteredMask * exitMask * portalSideMask * verticalCapMask;
    // Fast ramp-in (0.0 -> 0.06) so curtain appears immediately; guaranteed 0 opacity by p = 0.86!
    float globalFade = smoothstep(0.0, 0.06, uProgress) * (1.0 - smoothstep(0.72, 0.86, uProgress));

    float alpha;
    if (uIsHighlightLayer > 0.5) {
      // Front additive filament veil: only bright pearlescent silk ridges & hanging hem glow!
      float ridgeMask = smoothstep(0.32, 0.92, silkFolds + hemGlow * 0.65);
      alpha = shapeMask * ridgeMask * globalFade * uOpacityScale;
      col *= 1.15;
    } else {
      // Richer mid-transition silver mist density so the belt is completely veiled during the swap!
      float peakBoost = smoothstep(0.24, 0.44, uProgress) * (1.0 - smoothstep(0.56, 0.76, uProgress));
      float density = clamp(0.42 + bodySmoke * 0.44 + silkFolds * 0.38 + hemGlow * 0.22 + peakBoost * 0.28, 0.0, 0.98);
      alpha = shapeMask * density * globalFade * uOpacityScale;
    }

    if (alpha < 0.008) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.97));
  }
`;

interface CurtainLayer {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  baseZ: number;
  speedMul: number;
}

/**
 * TV-Accurate Kamen Rider Decade Dimensional Wall ("Aurora Curtain" / 次元壁).
 * Built as a 3-layer volumetric curved 3D liquid-silver aurora curtain standing and sweeping
 * through 3D space around the Decadriver — complete with domain-warped Northern Lights silk folds,
 * organic billowing lower tassels, rising silver mist motes, and 2.75s pacing synced to `real_aurora_curtain.wav`.
 */
export class AuroraCurtainFX {
  public readonly root = new THREE.Group();
  private readonly layers: CurtainLayer[] = [];

  // Ethereal rising silver mist motes suspended inside the curtain
  private readonly mistPoints: THREE.Points;
  private readonly mistMat: THREE.PointsMaterial;
  private readonly mistBasePositions: Float32Array;

  private active = false;
  private progress = 0;
  private duration = 2.75;
  private midpointFired = false;
  private onMidpoint: (() => void) | null = null;
  private onProgress: ((p: number) => void) | null = null;
  private onComplete: (() => void) | null = null;

  constructor() {
    this.root.visible = false;

    const layerConfigs = [
      // All 3 curved aurora layers sit cleanly IN FRONT of the belt (+Z >= 1.25) so belt handles never clip through!
      { z: 1.28, w: 8.8, h: 7.6, seed: 0.7, opacity: 0.88, additive: false, speedMul: 0.92, order: 40 },
      { z: 1.68, w: 8.4, h: 8.0, seed: 2.3, opacity: 0.94, additive: false, speedMul: 1.0, order: 42 },
      { z: 2.05, w: 7.8, h: 7.6, seed: 4.1, opacity: 0.58, additive: true, speedMul: 1.14, order: 44 }
    ];

    for (const cfg of layerConfigs) {
      const geo = new THREE.PlaneGeometry(cfg.w, cfg.h, 72, 48);
      const mat = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uLayerOffset: { value: cfg.seed },
          uLayerSeed: { value: cfg.seed },
          uOpacityScale: { value: cfg.opacity },
          uIsHighlightLayer: { value: cfg.additive ? 1.0 : 0.0 }
        },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        blending: cfg.additive ? THREE.AdditiveBlending : THREE.NormalBlending
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, 0.25, cfg.z);
      mesh.renderOrder = cfg.order;
      mesh.frustumCulled = false;
      this.root.add(mesh);

      this.layers.push({
        mesh,
        mat,
        baseZ: cfg.z,
        speedMul: cfg.speedMul
      });
    }

    // Subtle rising pearl-silver atmospheric mist motes inside the Dimension Wall
    const moteCount = 90;
    const positions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 6.4;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 5.8;
      positions[i * 3 + 2] = 0.2 + (Math.random() - 0.5) * 1.4;
    }
    this.mistBasePositions = new Float32Array(positions);

    const mistGeo = new THREE.BufferGeometry();
    mistGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.mistMat = new THREE.PointsMaterial({
      color: new THREE.Color('#e2e8f0'),
      size: 0.055,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.mistPoints = new THREE.Points(mistGeo, this.mistMat);
    this.mistPoints.renderOrder = 45;
    this.root.add(this.mistPoints);
  }

  public trigger(options?: {
    duration?: number;
    onMidpoint?: () => void;
    onProgress?: (p: number) => void;
    onComplete?: () => void;
  }) {
    this.active = true;
    this.progress = 0;
    this.duration = options?.duration ?? 2.75;
    this.midpointFired = false;
    this.onMidpoint = options?.onMidpoint ?? null;
    this.onProgress = options?.onProgress ?? null;
    this.onComplete = options?.onComplete ?? null;
    this.root.visible = true;

    for (const layer of this.layers) {
      layer.mat.uniforms.uProgress.value = 0;
    }
  }

  public isActive(): boolean {
    return this.active;
  }

  /**
   * Aligns the towering 3D curtain smoothly to face the camera's horizontal yaw while
   * sweeping right through the Decadriver in true 3D space (producing real depth parallax!).
   */
  public update(dt: number, elapsed: number, camera: THREE.PerspectiveCamera) {
    if (!this.active) return;

    this.progress += dt / this.duration;
    const p = Math.min(1, this.progress);

    // Gently orient vertical curtain around Y axis toward the viewer so it looks majestic from any orbit angle
    const yaw = Math.atan2(camera.position.x, camera.position.z);
    this.root.rotation.y = yaw;

    // Subtle majestic forward-to-back dimensional drift while staying strictly in front of the belt
    const sweepZ = THREE.MathUtils.lerp(0.32, -0.18, Math.min(1, p / 0.86));

    // Curtain itself vanishes cleanly at p = 0.86 so final 0.86..1.00 belongs solely to the new belt!
    const curtainVis = p < 0.87;
    for (const layer of this.layers) {
      layer.mesh.visible = curtainVis;
      layer.mat.uniforms.uTime.value = elapsed * layer.speedMul;
      layer.mat.uniforms.uProgress.value = p;
      layer.mesh.position.z = layer.baseZ + sweepZ;
    }

    // Animate rising silver mist motes (also vanish by p = 0.86!)
    const posAttr = this.mistPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      const idx = i / 3;
      arr[i] = this.mistBasePositions[i] + Math.sin(elapsed * 1.4 + idx) * 0.14;
      arr[i + 1] = this.mistBasePositions[i + 1] + p * 1.65;
      arr[i + 2] = this.mistBasePositions[i + 2] + 1.35 + sweepZ;
    }
    posAttr.needsUpdate = true;
    const mistEnv =
      THREE.MathUtils.smoothstep(p, 0.0, 0.14) * (1 - THREE.MathUtils.smoothstep(p, 0.68, 0.86));
    this.mistMat.opacity = mistEnv * 0.52;
    this.mistPoints.visible = curtainVis;

    // Trigger silent edition swap right at peak opaque Dimension Wall coverage (~44%, belt is 100% hidden!)
    if (!this.midpointFired && p >= 0.44) {
      this.midpointFired = true;
      const cb = this.onMidpoint;
      this.onMidpoint = null;
      cb?.();
    }

    this.onProgress?.(p);

    if (this.progress >= 1.0) {
      this.active = false;
      this.root.visible = false;
      const done = this.onComplete;
      this.onProgress = null;
      this.onComplete = null;
      done?.();
    }
  }

  public dispose() {
    for (const layer of this.layers) {
      layer.mesh.geometry.dispose();
      layer.mat.dispose();
    }
    this.mistPoints.geometry.dispose();
    this.mistMat.dispose();
  }
}
