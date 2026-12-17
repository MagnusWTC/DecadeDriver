import * as THREE from 'three';
import { RiderCard } from '../../types/rider';
import { getCardFrontTexture } from '../../textures/cardTexture';

const GHOST_VERTEX = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uSqueeze;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Slight heroic horizontal velocity skew during convergence
    pos.x += sin(uv.y * 6.28318 + uTime * 14.0) * 0.03 * uSqueeze;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const GHOST_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uCardMap;
  uniform vec3 uTint;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uDissolve;

  float hash1(float n) {
    return fract(sin(n * 127.1) * 43758.5453123);
  }

  void main() {
    vec4 tex = texture2D(uCardMap, vUv);
    float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));

    // Authentic Kamen Rider Decade vertical barcode light-slat scanlines!
    float colIdx = floor(vUv.x * 34.0);
    float barWeight = step(0.28, hash1(colIdx + 3.7));
    float barFine = sin(vUv.x * 110.0) * 0.5 + 0.5;
    float scanWave = sin(vUv.y * 18.0 - uTime * 16.0) * 0.5 + 0.5;

    // Bright holographic frame rim
    float edgeX = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
    float edgeY = smoothstep(0.0, 0.045, vUv.y) * smoothstep(1.0, 0.955, vUv.y);
    float borderRim = 1.0 - edgeX * edgeY;

    // Upward vertical barcode streak dissolve after convergence!
    float dissolveMask = smoothstep(uDissolve - 0.18, uDissolve + 0.14, vUv.y + barWeight * 0.18);

    vec3 baseCol = mix(uTint * (0.35 + lum * 0.95), vec3(1.0), borderRim * 0.55 + scanWave * 0.16);
    float barcodeMod = mix(0.68, 1.22, barWeight * 0.7 + barFine * 0.3);
    vec3 finalCol = baseCol * barcodeMod;

    float alpha = (0.38 + lum * 0.52 + borderRim * 0.5) * uOpacity * dissolveMask;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(finalCol, clamp(alpha, 0.0, 0.92));
  }
`;

const BURST_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BURST_FRAGMENT = /* glsl */ `
  varying vec2 vUv;
  uniform float uProgress;
  uniform vec3 uColor;

  float hash1(float n) {
    return fract(sin(n * 91.7) * 43758.5453);
  }

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float dist = length(centered);

    // Expanding crisp vertical Decade barcode flash burst at convergence moment!
    float col = floor(vUv.x * 46.0);
    float bar = step(0.32, hash1(col + 1.3));
    float radial = exp(-dist * dist * (2.6 - uProgress * 1.4));
    float ring = exp(-pow((dist - uProgress * 1.35) * 8.0, 2.0));
    float fade = (1.0 - smoothstep(0.15, 1.0, uProgress));

    vec3 colMix = mix(uColor, vec3(1.0, 0.96, 0.98), radial * 0.75 + ring * 0.5);
    float alpha = (radial * (0.45 + bar * 0.55) + ring * 0.85) * fade;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(colMix * 1.15, clamp(alpha, 0.0, 0.95));
  }
`;

interface GhostSlot {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
  startPos: THREE.Vector3;
  startRotY: number;
}

/**
 * Kamen Rider Decade Iconic CMY (Cyan / Magenta / Yellow) 3-Ghost Barcode Convergence FX!
 * Pre-allocates 3 custom-shader Rider Card holographic ghosts + 1 convergence barcode flash plane
 * so every KAMEN RIDE / FORM RIDE transformation delivers the signature TV-show 3-color merge!
 */
export class CmyBarcodeGhostFX {
  public readonly root = new THREE.Group();
  private readonly ghosts: GhostSlot[] = [];
  private readonly burstMesh: THREE.Mesh;
  private readonly burstMat: THREE.ShaderMaterial;

  private active = false;
  private age = 0;
  private readonly totalDuration = 1.25;
  private readonly convergeTime = 0.46;
  private convergeFired = false;
  private onConverge: (() => void) | null = null;

  constructor() {
    this.root.visible = false;

    const dummyTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    dummyTex.needsUpdate = true;

    const cardGeo = new THREE.PlaneGeometry(1.52, 2.22, 12, 18);

    const configs: Array<{ color: string; startPos: [number, number, number]; rotY: number }> = [
      // Left: Process Cyan
      { color: '#00e5ff', startPos: [-2.85, 0.14, 0.95], rotY: 0.46 },
      // Center: Decade Magenta
      { color: '#ff1f7a', startPos: [0.0, 0.42, -1.55], rotY: 0.0 },
      // Right: Process Yellow
      { color: '#ffe600', startPos: [2.85, 0.14, 0.95], rotY: -0.46 }
    ];

    for (const cfg of configs) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: GHOST_VERTEX,
        fragmentShader: GHOST_FRAGMENT,
        uniforms: {
          uCardMap: { value: dummyTex },
          uTint: { value: new THREE.Color(cfg.color) },
          uOpacity: { value: 0 },
          uTime: { value: 0 },
          uSqueeze: { value: 1 },
          uDissolve: { value: 0 }
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      });

      const mesh = new THREE.Mesh(cardGeo, mat);
      mesh.renderOrder = 32;
      this.root.add(mesh);
      this.ghosts.push({
        mesh,
        mat,
        startPos: new THREE.Vector3(...cfg.startPos),
        startRotY: cfg.rotY
      });
    }

    // Convergence Climax Barcode Energy Burst Plane
    this.burstMat = new THREE.ShaderMaterial({
      vertexShader: BURST_VERTEX,
      fragmentShader: BURST_FRAGMENT,
      uniforms: {
        uProgress: { value: 0 },
        uColor: { value: new THREE.Color('#ff1f7a') }
      },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });
    this.burstMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), this.burstMat);
    this.burstMesh.position.set(0, 0.08, 0.92);
    this.burstMesh.renderOrder = 34;
    this.burstMesh.visible = false;
    this.root.add(this.burstMesh);
  }

  public trigger(card: RiderCard, onConverge?: () => void) {
    const tex = getCardFrontTexture(card);
    this.active = true;
    this.age = 0;
    this.convergeFired = false;
    this.onConverge = onConverge ?? null;
    this.root.visible = true;
    this.burstMesh.visible = false;
    this.burstMat.uniforms.uColor.value.set(card.glowColor || '#ff1f7a');

    for (const g of this.ghosts) {
      g.mat.uniforms.uCardMap.value = tex;
      g.mat.uniforms.uOpacity.value = 0;
      g.mat.uniforms.uDissolve.value = 0;
      g.mesh.position.copy(g.startPos);
      g.mesh.rotation.set(0, g.startRotY, 0);
      g.mesh.scale.setScalar(0.88);
    }
  }

  public update(dt: number, elapsed: number) {
    if (!this.active) return;

    this.age += dt;
    if (this.age >= this.totalDuration) {
      this.active = false;
      this.root.visible = false;
      this.burstMesh.visible = false;
      return;
    }

    const mergeT = Math.min(1, this.age / this.convergeTime);
    // Aggressive ease-in-out snap as the 3 CMY cards slam together!
    const snap = mergeT < 0.5 ? 4 * mergeT * mergeT * mergeT : 1 - Math.pow(-2 * mergeT + 2, 3) / 2;

    if (!this.convergeFired && this.age >= this.convergeTime) {
      this.convergeFired = true;
      this.burstMesh.visible = true;
      const cb = this.onConverge;
      this.onConverge = null;
      cb?.();
    }

    const postT =
      this.age > this.convergeTime
        ? THREE.MathUtils.clamp((this.age - this.convergeTime) / (this.totalDuration - this.convergeTime), 0, 1)
        : 0;

    // Update the 3 CMY ghost cards
    const targetCenter = new THREE.Vector3(0, 0.08, 0.88);
    for (let i = 0; i < this.ghosts.length; i++) {
      const g = this.ghosts[i];
      g.mat.uniforms.uTime.value = elapsed;
      g.mat.uniforms.uSqueeze.value = 1 - snap;

      if (this.age <= this.convergeTime) {
        g.mesh.position.lerpVectors(g.startPos, targetCenter, snap);
        g.mesh.position.z += i * 0.015; // tiny Z offset prevents Z-fighting at overlap
        g.mesh.rotation.y = THREE.MathUtils.lerp(g.startRotY, 0, snap);
        g.mesh.scale.setScalar(THREE.MathUtils.lerp(0.85, 1.08, snap));
        g.mat.uniforms.uOpacity.value = Math.min(1, mergeT * 2.8) * 0.86;
        g.mat.uniforms.uDissolve.value = 0;
      } else {
        // Post-merge: merged prism expands slightly and dissolves upward into barcode light streaks!
        g.mesh.position.copy(targetCenter);
        g.mesh.position.y += postT * 0.35;
        g.mesh.position.z += i * 0.015;
        g.mesh.rotation.y = 0;
        g.mesh.scale.setScalar(1.08 + postT * 0.24);
        g.mat.uniforms.uOpacity.value = (1 - postT) * 0.92;
        g.mat.uniforms.uDissolve.value = postT * 1.15;
      }
    }

    // Update climax barcode flash burst
    if (this.burstMesh.visible) {
      this.burstMat.uniforms.uProgress.value = postT;
      this.burstMesh.scale.setScalar(0.85 + postT * 0.55);
      if (postT >= 1) {
        this.burstMesh.visible = false;
      }
    }
  }

  public dispose() {
    if (this.ghosts[0]) {
      this.ghosts[0].mesh.geometry.dispose();
    }
    for (const g of this.ghosts) {
      g.mat.dispose();
    }
    this.burstMesh.geometry.dispose();
    this.burstMat.dispose();
  }
}
