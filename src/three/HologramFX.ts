import * as THREE from 'three';
import { RiderCard } from '../types/rider';
import { getCardFrontTexture } from '../textures/cardTexture';

interface Shockwave {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  maxAge: number;
  speed: number;
}

interface HoloCardInstance {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  mode: 'ORBIT' | 'CORRIDOR';
  index: number;
  age: number;
  delay: number;
  maxAge: number;
}

export class HologramFX {
  public readonly root = new THREE.Group();

  private shockwaves: Shockwave[] = [];
  private holoCards: HoloCardInstance[] = [];
  private slashMesh: THREE.Mesh | null = null;
  private slashAge = 0;

  // Ambient dimensional dust particles
  private particles!: THREE.Points;
  private particleMat!: THREE.PointsMaterial;

  // Subtle floor grid / dimensional stage reflection ring
  private stageRingMat!: THREE.MeshBasicMaterial;
  private stageInnerRingMat!: THREE.MeshBasicMaterial;

  constructor() {
    this.buildAmbientParticles();
    this.buildStageRings();
  }

  private buildAmbientParticles() {
    const count = 180;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 9;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 12;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    this.particleMat = new THREE.PointsMaterial({
      color: new THREE.Color('#ff2a85'),
      size: 0.045,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.particles = new THREE.Points(geo, this.particleMat);
    this.root.add(this.particles);
  }

  private buildStageRings() {
    const ringGroup = new THREE.Group();
    ringGroup.position.set(0, -1.65, -0.5);
    ringGroup.rotation.x = -Math.PI / 2;

    this.stageRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#e60064'),
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.75, 2.84, 72),
      this.stageRingMat
    );
    ringGroup.add(outerRing);

    this.stageInnerRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(1.72, 1.76, 64),
      this.stageInnerRingMat
    );
    ringGroup.add(innerRing);

    // Subtle polar grid lines
    const grid = new THREE.PolarGridHelper(3.4, 10, 4, 64, 0x3b1230, 0x1d1b2e);
    grid.rotation.x = Math.PI / 2;
    ringGroup.add(grid);

    this.root.add(ringGroup);
  }

  public setThemeColor(hex: string) {
    this.particleMat.color.set(hex);
    this.stageRingMat.color.set(hex);
  }

  public spawnShockwave(colorHex: string, count = 2) {
    for (let i = 0; i < count; i++) {
      const geo = new THREE.RingGeometry(0.65, 0.78, 48);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, 0, 0.55 + i * 0.12);
      this.root.add(mesh);

      this.shockwaves.push({
        mesh,
        mat,
        age: -i * 0.14,
        maxAge: 1.15,
        speed: 4.2 + i * 1.1
      });
    }
  }

  /**
   * Triggers dramatic card-specific 3D holographic effects on transformation!
   */
  public triggerCardFX(card: RiderCard) {
    this.clearHoloCards();
    this.setThemeColor(card.glowColor);
    this.spawnShockwave(card.glowColor, card.category === 'FINAL_ATTACK_RIDE' ? 4 : 2);

    const cardTex = getCardFrontTexture(card);

    if (card.category === 'FINAL_ATTACK_RIDE') {
      // Iconic 10 Giant Magenta Holographic Rider Cards Corridor!
      const geo = new THREE.PlaneGeometry(1.45, 2.18);
      for (let i = 0; i < 10; i++) {
        const mat = new THREE.MeshBasicMaterial({
          map: cardTex,
          color: new THREE.Color('#ff4da6'),
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(0, 0.15, 1.35 + i * 0.72);
        this.root.add(mesh);

        this.holoCards.push({
          mesh,
          mat,
          mode: 'CORRIDOR',
          index: i,
          age: 0,
          delay: 0.15 + i * 0.08,
          maxAge: 5.2
        });
      }
    } else if (card.sfxProfile === 'ATTACK_SLASH') {
      // Sweeping diagonal plasma blade arc
      if (this.slashMesh) {
        this.root.remove(this.slashMesh);
      }
      const geo = new THREE.RingGeometry(1.1, 1.65, 32, 1, -0.4, Math.PI * 0.9);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(card.glowColor),
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      this.slashMesh = new THREE.Mesh(geo, mat);
      this.slashMesh.position.set(0, 0, 0.95);
      this.slashMesh.rotation.z = -Math.PI * 0.4;
      this.slashAge = 0;
      this.root.add(this.slashMesh);
    } else {
      // Orbiting translucent Rider Hologram Cards converging around the Decadriver!
      const count = card.sfxProfile === 'ATTACK_ILLUSION' ? 6 : 3;
      const geo = new THREE.PlaneGeometry(0.92, 1.38);
      for (let i = 0; i < count; i++) {
        const mat = new THREE.MeshBasicMaterial({
          map: cardTex,
          color: new THREE.Color(card.glowColor),
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const mesh = new THREE.Mesh(geo, mat);
        this.root.add(mesh);

        this.holoCards.push({
          mesh,
          mat,
          mode: 'ORBIT',
          index: i,
          age: 0,
          delay: i * 0.1,
          maxAge: 3.4
        });
      }
    }
  }

  public clearHoloCards() {
    for (const hc of this.holoCards) {
      this.root.remove(hc.mesh);
      hc.mat.dispose();
    }
    this.holoCards = [];
  }

  public update(dt: number, elapsed: number) {
    // 1. Drift ambient dimensional dust
    this.particles.rotation.y = elapsed * 0.045;
    this.particles.position.y = Math.sin(elapsed * 0.4) * 0.14;

    // Subtle pulse on stage rings
    this.stageRingMat.opacity = 0.28 + Math.sin(elapsed * 2.2) * 0.1;

    // 2. Update expanding shockwave rings
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      if (sw.age < 0) {
        sw.mesh.visible = false;
        continue;
      }
      sw.mesh.visible = true;
      const t = sw.age / sw.maxAge;
      if (t >= 1) {
        this.root.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const scale = 1 + t * sw.speed;
      sw.mesh.scale.setScalar(scale);
      sw.mesh.position.z += dt * 1.4;
      sw.mat.opacity = (1 - t) * (1 - t) * 0.85;
    }

    // 3. Update holographic cards (Orbit vs 10-Card Final Attack Corridor)
    for (let i = this.holoCards.length - 1; i >= 0; i--) {
      const hc = this.holoCards[i];
      hc.age += dt;
      const t = hc.age - hc.delay;
      if (t < 0) {
        hc.mesh.visible = false;
        continue;
      }
      hc.mesh.visible = true;
      const norm = t / hc.maxAge;
      if (norm >= 1) {
        this.root.remove(hc.mesh);
        hc.mat.dispose();
        this.holoCards.splice(i, 1);
        continue;
      }

      if (hc.mode === 'CORRIDOR') {
        // Snap-in scale pop + gentle dimensional float + fade out
        const pop = Math.min(1, t / 0.18);
        const fade = norm > 0.78 ? 1 - (norm - 0.78) / 0.22 : 1;
        hc.mesh.scale.setScalar(0.6 + pop * 0.45 + Math.sin(elapsed * 5 + hc.index) * 0.02);
        hc.mesh.position.y = 0.1 + Math.sin(elapsed * 3.5 + hc.index * 0.6) * 0.08;
        hc.mat.opacity = pop * fade * 0.68;
      } else {
        // Orbit around Decadriver then converge inward!
        const angle = (hc.index * Math.PI * 2) / 3 + t * 2.8;
        const radius = THREE.MathUtils.lerp(2.35, 0.55, Math.min(1, norm * 1.15));
        hc.mesh.position.set(
          Math.cos(angle) * radius,
          Math.sin(t * 2.5 + hc.index) * 0.35,
          Math.sin(angle) * radius * 0.65 + 0.4
        );
        hc.mesh.rotation.y = -angle + Math.PI / 2;
        const fadeIn = Math.min(1, t / 0.25);
        const fadeOut = norm > 0.72 ? 1 - (norm - 0.72) / 0.28 : 1;
        hc.mat.opacity = fadeIn * fadeOut * 0.72;
      }
    }

    // 4. Update Attack Slash blade arc
    if (this.slashMesh) {
      this.slashAge += dt;
      const mat = this.slashMesh.material as THREE.MeshBasicMaterial;
      const t = this.slashAge / 0.65;
      if (t >= 1) {
        this.root.remove(this.slashMesh);
        this.slashMesh.geometry.dispose();
        mat.dispose();
        this.slashMesh = null;
      } else {
        this.slashMesh.rotation.z = -Math.PI * 0.4 + t * Math.PI * 1.6;
        this.slashMesh.scale.setScalar(1 + t * 0.9);
        mat.opacity = (1 - t) * 0.95;
      }
    }
  }
}
