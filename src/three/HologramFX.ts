import * as THREE from 'three';
import { DimensionStageId, RiderCard } from '../types/rider';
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
  mode: 'ORBIT' | 'CORRIDOR' | 'COMPLETE_FAN' | 'FINAL_SUMMON';
  index: number;
  totalCount?: number;
  age: number;
  delay: number;
  maxAge: number;
}

interface SlashArc {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  age: number;
  delay: number;
  maxAge: number;
  startAngle: number;
  dir: number;
}

interface PlasmaBolt {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  age: number;
  delay: number;
  maxAge: number;
}

interface IllusionDecoy {
  group: THREE.Group;
  mats: THREE.MeshBasicMaterial[];
  targetX: number;
  age: number;
  maxAge: number;
}

interface SpeedStreak {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  speed: number;
  age: number;
  maxAge: number;
}

export class HologramFX {
  public readonly root = new THREE.Group();

  private shockwaves: Shockwave[] = [];
  private holoCards: HoloCardInstance[] = [];
  private slashArcs: SlashArc[] = [];
  private plasmaBolts: PlasmaBolt[] = [];
  private illusionDecoys: IllusionDecoy[] = [];
  private speedStreaks: SpeedStreak[] = [];

  // Final Form Ride golden mechanical deconstruction scan cage
  private ffrGroup: THREE.Group | null = null;
  private ffrAge = 0;
  private ffrMaxAge = 3.6;

  // Violent Emotion jagged purple-magenta high-voltage lightning arcs
  private lightningLines: THREE.Line[] = [];
  private lightningRemaining = 0;
  private lightningRebuildTimer = 0;

  // Clock Up Bullet-Time state (slows ambient dust & pulses electric cyan time waves)
  private clockUpRemaining = 0;
  private clockUpPulseTimer = 0;

  // Invisible optical cloak vertical scan ring
  private cloakScanMesh: THREE.Mesh | null = null;
  private cloakScanAge = 0;

  // Ambient dimensional dust particles
  private particles!: THREE.Points;
  private particleMat!: THREE.PointsMaterial;

  // Subtle floor grid / dimensional stage reflection ring
  private stageRingGroup!: THREE.Group;
  private stageRingMat!: THREE.MeshBasicMaterial;
  private stageInnerRingMat!: THREE.MeshBasicMaterial;
  private particleDriftPhase = 0;

  // Parallel World 3D Stage background sets
  private riftGroup!: THREE.Group;
  private riftMonoliths: Array<{ mesh: THREE.Mesh; baseY: number; phase: number; speed: number }> = [];
  private hikariGroup!: THREE.Group;
  private currentStage: DimensionStageId = 'STUDIO';

  constructor() {
    this.buildAmbientParticles();
    this.buildStageRings();
    this.buildParallelWorldProps();
  }

  private buildAmbientParticles() {
    const count = 200;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 15;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 9.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 13;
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

    this.stageRingGroup = ringGroup;
    this.root.add(ringGroup);
  }

  /**
   * Builds lightweight 3D environmental stage props for Parallel World stage switching:
   * - DIMENSION_RIFT: floating magenta/cyan Decade barcode monolith shards + dimensional halo
   * - HIKARI_STUDIO: warm golden vintage photo-studio backdrop pillars & soft light cone
   */
  private buildParallelWorldProps() {
    // 1. Nine Worlds Dimension Rift Props
    this.riftGroup = new THREE.Group();
    const shardColors = ['#ff1f7a', '#22d3ee', '#facc15', '#c026d3'];
    for (let i = 0; i < 18; i++) {
      const ang = (i / 18) * Math.PI * 2;
      const dist = 6.2 + (i % 3) * 1.45;
      const h = 1.4 + (i % 4) * 0.65;
      const w = 0.08 + (i % 3) * 0.06;
      const col = shardColors[i % shardColors.length];
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(col),
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), mat);
      const baseY = ((i % 5) - 2) * 0.72 + 0.35;
      mesh.position.set(Math.cos(ang) * dist, baseY, Math.sin(ang) * dist - 1.5);
      mesh.lookAt(0, baseY, 0);
      this.riftGroup.add(mesh);
      this.riftMonoliths.push({
        mesh,
        baseY,
        phase: i * 0.75,
        speed: 0.9 + (i % 3) * 0.35
      });
    }

    // Giant distant dimensional ring horizon
    const riftHalo = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.035, 12, 96),
      new THREE.MeshBasicMaterial({
        color: '#ff1f7a',
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    riftHalo.position.set(0, 0.4, -3.5);
    riftHalo.rotation.x = 0.25;
    this.riftGroup.add(riftHalo);
    this.riftGroup.visible = false;
    this.root.add(this.riftGroup);

    // 2. Hikari Photo Studio Vintage Backdrop Props
    this.hikariGroup = new THREE.Group();
    const scrollMat = new THREE.MeshStandardMaterial({
      color: '#2c1d18',
      roughness: 0.88,
      metalness: 0.05
    });
    const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(14, 7.5), scrollMat);
    backdrop.position.set(0, 1.5, -5.6);
    this.hikariGroup.add(backdrop);

    // Subtle vintage brass photo-backdrop frame bar at top
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d4a359',
      metalness: 0.82,
      roughness: 0.32
    });
    const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 14.4, 16), brassMat);
    topBar.rotation.z = Math.PI / 2;
    topBar.position.set(0, 5.15, -5.5);
    this.hikariGroup.add(topBar);

    // Warm golden overhead spotlight halo cone
    const coneMat = new THREE.MeshBasicMaterial({
      color: '#ffcf86',
      transparent: true,
      opacity: 0.055,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const spotCone = new THREE.Mesh(new THREE.ConeGeometry(4.2, 7.2, 32, 1, true), coneMat);
    spotCone.position.set(0, 2.0, -0.4);
    this.hikariGroup.add(spotCone);

    this.hikariGroup.visible = false;
    this.root.add(this.hikariGroup);
  }

  public setStage(stage: DimensionStageId) {
    this.currentStage = stage;
    this.riftGroup.visible = stage === 'DIMENSION_RIFT';
    this.hikariGroup.visible = stage === 'HIKARI_STUDIO';

    if (stage === 'HIKARI_STUDIO') {
      this.particleMat.color.set('#f5c278');
      this.stageRingMat.color.set('#e5a553');
    } else if (stage === 'DIMENSION_RIFT') {
      this.particleMat.color.set('#ff1f7a');
      this.stageRingMat.color.set('#22d3ee');
    } else {
      this.particleMat.color.set('#ff2a85');
      this.stageRingMat.color.set('#e60064');
    }
  }

  public setThemeColor(hex: string) {
    this.particleMat.color.set(hex);
    this.stageRingMat.color.set(hex);
  }

  public isClockUpActive(): boolean {
    return this.clockUpRemaining > 0;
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

  private spawnCrossSlash(colorHex: string) {
    this.clearSlashArcs();
    const specs = [
      { delay: 0, startAngle: -Math.PI * 0.45, dir: 1 },
      { delay: 0.14, startAngle: Math.PI * 0.55, dir: -1 }
    ];
    for (const sp of specs) {
      const geo = new THREE.RingGeometry(1.05, 1.68, 36, 1, -0.45, Math.PI * 0.92);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, 0, 0.95 + sp.delay * 0.6);
      mesh.rotation.z = sp.startAngle;
      mesh.rotation.y = sp.dir * 0.22;
      this.root.add(mesh);
      this.slashArcs.push({
        mesh,
        mat,
        age: 0,
        delay: sp.delay,
        maxAge: 0.68,
        startAngle: sp.startAngle,
        dir: sp.dir
      });
    }
  }

  private spawnPlasmaBarrage(colorHex: string) {
    this.clearPlasmaBolts();
    for (let i = 0; i < 10; i++) {
      const geo = new THREE.CylinderGeometry(0.032, 0.052, 0.85, 8);
      geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(i % 2 === 0 ? colorHex : '#ffffff'),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      const spreadX = (Math.random() - 0.5) * 1.4;
      const spreadY = (Math.random() - 0.5) * 0.95;
      mesh.position.set(spreadX * 0.28, spreadY * 0.25, 0.75);
      mesh.visible = false;
      this.root.add(mesh);

      this.plasmaBolts.push({
        mesh,
        mat,
        vel: new THREE.Vector3(spreadX * 2.2, spreadY * 1.6, 14.5 + Math.random() * 4),
        age: 0,
        delay: i * 0.09,
        maxAge: 0.65
      });
    }
  }

  private spawnIllusionDecoys(cardTex: THREE.Texture, colorHex: string) {
    this.clearIllusionDecoys();
    const offsets = [-2.5, -1.3, 1.3, 2.5];
    for (const targetX of offsets) {
      const group = new THREE.Group();
      const mats: THREE.MeshBasicMaterial[] = [];

      const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.86, 40), ringMat);
      group.add(ring);
      mats.push(ringMat);

      const cardMat = new THREE.MeshBasicMaterial({
        map: cardTex,
        color: new THREE.Color(colorHex),
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const cardMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.3), cardMat);
      cardMesh.position.z = 0.05;
      group.add(cardMesh);
      mats.push(cardMat);

      group.position.set(0, 0, -0.25);
      this.root.add(group);
      this.illusionDecoys.push({
        group,
        mats,
        targetX,
        age: 0,
        maxAge: 3.6
      });
    }
  }

  private spawnClockUpFX() {
    this.clockUpRemaining = 4.4;
    this.clockUpPulseTimer = 0;
    this.spawnShockwave('#22d3ee', 3);

    // High-speed electric blue time streaks
    this.clearSpeedStreaks();
    for (let i = 0; i < 22; i++) {
      const geo = new THREE.PlaneGeometry(1.8 + Math.random() * 2.2, 0.028);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(i % 3 === 0 ? '#ffffff' : '#38bdf8'),
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 5
      );
      this.root.add(mesh);
      this.speedStreaks.push({
        mesh,
        mat,
        speed: 18 + Math.random() * 14,
        age: 0,
        maxAge: 4.2
      });
    }
  }

  private spawnInvisibleScanFX(colorHex: string) {
    if (this.cloakScanMesh) {
      this.root.remove(this.cloakScanMesh);
      this.cloakScanMesh.geometry.dispose();
      (this.cloakScanMesh.material as THREE.Material).dispose();
    }
    const geo = new THREE.TorusGeometry(1.75, 0.032, 12, 64);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex || '#38bdf8'),
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.cloakScanMesh = new THREE.Mesh(geo, mat);
    this.cloakScanMesh.position.set(0, -1.2, 0);
    this.cloakScanAge = 0;
    this.root.add(this.cloakScanMesh);
  }

  private spawnFinalFormCage() {
    this.clearFfrGroup();
    const grp = new THREE.Group();

    // Wireframe geometric energy icosahedron + twin counter-rotating golden rings
    const wireGeo = new THREE.IcosahedronGeometry(1.95, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: '#facc15',
      wireframe: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const cage = new THREE.Mesh(wireGeo, wireMat);
    cage.name = 'cage';
    grp.add(cage);

    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ff1f7a',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const scanRing = new THREE.Mesh(new THREE.RingGeometry(1.45, 1.56, 48), ringMat);
    scanRing.rotation.x = Math.PI / 2;
    scanRing.name = 'scanRing';
    grp.add(scanRing);

    this.ffrGroup = grp;
    this.ffrAge = 0;
    this.root.add(grp);
  }

  private spawnViolentEmotionLightning() {
    this.lightningRemaining = 4.2;
    this.lightningRebuildTimer = 0;
    this.rebuildLightningArcs();
  }

  private rebuildLightningArcs() {
    this.clearLightning();
    const colors = ['#c026d3', '#ff1f7a', '#f5d0fe'];
    for (let i = 0; i < 6; i++) {
      const pts: THREE.Vector3[] = [];
      const baseAngle = (i / 6) * Math.PI * 2 + Math.random() * 0.5;
      const segs = 9;
      for (let s = 0; s <= segs; s++) {
        const u = s / segs;
        const r = 0.65 + u * 2.15;
        const ang = baseAngle + (Math.random() - 0.5) * 0.42;
        const jitterY = (Math.random() - 0.5) * 0.95;
        const jitterZ = 0.25 + (Math.random() - 0.5) * 0.9;
        pts.push(new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r * 0.72 + jitterY, jitterZ));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: colors[i % colors.length],
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending
      });
      const line = new THREE.Line(geo, mat);
      this.lightningLines.push(line);
      this.root.add(line);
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
    const idLower = card.id.toLowerCase();
    const isViolent = idLower.includes('violent_emotion');
    const isClockUp =
      card.sfxProfile === 'ATTACK_CLOCKUP' || idLower.includes('clockup') || idLower.includes('clock_up');
    const isInvisible =
      card.sfxProfile === 'ATTACK_INVISIBLE' || idLower.includes('invisible');
    const isIllusion =
      card.sfxProfile === 'ATTACK_ILLUSION' || idLower.includes('illusion');
    const isBlast =
      card.sfxProfile === 'ATTACK_BLAST' || idLower.includes('blast');
    const isSlash =
      card.sfxProfile === 'ATTACK_SLASH' || idLower.includes('slash') || idLower.includes('daizantou');

    if (isViolent) {
      this.spawnViolentEmotionLightning();
    }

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
          delay: 0.14 + i * 0.08,
          maxAge: 5.4
        });
      }
      return;
    }

    if (card.category === 'FINAL_FORM_RIDE') {
      this.spawnFinalFormCage();
    }

    if (isClockUp) {
      this.spawnClockUpFX();
    }

    if (isInvisible) {
      this.spawnInvisibleScanFX(card.glowColor);
    }

    if (isIllusion) {
      this.spawnIllusionDecoys(cardTex, card.glowColor);
      return;
    }

    if (isBlast) {
      this.spawnPlasmaBarrage(card.glowColor);
    }

    if (isSlash) {
      this.spawnCrossSlash(card.glowColor);
      return;
    }

    // Orbiting translucent Rider Hologram Cards converging around the Decadriver!
    const count = isViolent ? 5 : 3;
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

  /**
   * Manual Interactive Ride Booker Sword Slash FX (dual glowing diagonal plasma blade arcs + shockwave).
   */
  public triggerManualSlashFX(colorHex = '#ff1f7a') {
    this.spawnCrossSlash(colorHex);
    this.spawnShockwave(colorHex, 1);
  }

  /**
   * Manual Interactive Ride Booker Gun Shot FX (focused rapid magenta/white plasma bolts + muzzle shockwave).
   */
  public triggerManualGunShotFX(colorHex = '#ff1f7a') {
    this.spawnShockwave(colorHex, 1);
    for (let i = 0; i < 4; i++) {
      const geo = new THREE.CylinderGeometry(0.03, 0.048, 0.95, 8);
      geo.rotateX(Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(i === 0 ? '#ffffff' : colorHex),
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      const spreadX = (Math.random() - 0.5) * 0.45;
      const spreadY = (Math.random() - 0.5) * 0.35;
      mesh.position.set(0.65 + spreadX * 0.2, 0.22 + spreadY * 0.2, 1.55);
      mesh.visible = false;
      this.root.add(mesh);

      this.plasmaBolts.push({
        mesh,
        mat,
        vel: new THREE.Vector3(6.5 + spreadX * 1.8, spreadY * 1.2, 13.5 + Math.random() * 3),
        age: 0,
        delay: i * 0.055,
        maxAge: 0.52
      });
    }
  }

  /**
   * K-Touch Complete Form / Complete 21 Signature Wing-Arc Halo of REAL Final Form Rider Cards!
   */
  public triggerCompleteFanFX(cards: RiderCard[], accentColor: string) {
    this.clearHoloCards();
    this.setThemeColor(accentColor);
    this.spawnShockwave(accentColor, 3);

    const total = cards.length;
    const geo = new THREE.PlaneGeometry(0.86, 1.26);
    cards.forEach((card, i) => {
      const tex = getCardFrontTexture(card);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: new THREE.Color('#ffffff'),
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const mesh = new THREE.Mesh(geo, mat);
      this.root.add(mesh);

      this.holoCards.push({
        mesh,
        mat,
        mode: 'COMPLETE_FAN',
        index: i,
        totalCount: total,
        age: 0,
        delay: 0.08 + i * 0.055,
        maxAge: 7.5
      });
    });
  }

  /**
   * Summons a giant luminous 3D Final Form Rider Card floating heroically beside K-Touch!
   */
  public triggerFinalFormSummonFX(card: RiderCard) {
    this.clearHoloCards();
    this.setThemeColor(card.glowColor);
    this.spawnShockwave(card.glowColor, 2);

    const tex = getCardFrontTexture(card);
    const geo = new THREE.PlaneGeometry(1.38, 2.02);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: new THREE.Color('#ffffff'),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    const mesh = new THREE.Mesh(geo, mat);
    this.root.add(mesh);

    this.holoCards.push({
      mesh,
      mat,
      mode: 'FINAL_SUMMON',
      index: 0,
      age: 0,
      delay: 0,
      maxAge: 4.8
    });
  }

  public clearHoloCards() {
    for (const hc of this.holoCards) {
      this.root.remove(hc.mesh);
      hc.mat.dispose();
    }
    this.holoCards = [];
  }

  private clearSlashArcs() {
    for (const s of this.slashArcs) {
      this.root.remove(s.mesh);
      s.mesh.geometry.dispose();
      s.mat.dispose();
    }
    this.slashArcs = [];
  }

  private clearPlasmaBolts() {
    for (const b of this.plasmaBolts) {
      this.root.remove(b.mesh);
      b.mesh.geometry.dispose();
      b.mat.dispose();
    }
    this.plasmaBolts = [];
  }

  private clearIllusionDecoys() {
    for (const d of this.illusionDecoys) {
      this.root.remove(d.group);
      d.mats.forEach((m) => m.dispose());
    }
    this.illusionDecoys = [];
  }

  private clearSpeedStreaks() {
    for (const s of this.speedStreaks) {
      this.root.remove(s.mesh);
      s.mesh.geometry.dispose();
      s.mat.dispose();
    }
    this.speedStreaks = [];
  }

  private clearFfrGroup() {
    if (!this.ffrGroup) return;
    this.root.remove(this.ffrGroup);
    this.ffrGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });
    this.ffrGroup = null;
  }

  private clearLightning() {
    for (const l of this.lightningLines) {
      this.root.remove(l);
      l.geometry.dispose();
      (l.material as THREE.Material).dispose();
    }
    this.lightningLines = [];
  }

  public update(
    dt: number,
    elapsed: number,
    audioEnergy?: { bass: number; mid: number; high: number; total: number }
  ) {
    const bass = audioEnergy?.bass ?? 0;
    const mid = audioEnergy?.mid ?? 0;
    const high = audioEnergy?.high ?? 0;

    // Clock Up Bullet-Time slows down ambient dust dramatically!
    let timeScale = 1;
    if (this.clockUpRemaining > 0) {
      this.clockUpRemaining = Math.max(0, this.clockUpRemaining - dt);
      timeScale = 0.04;
      this.clockUpPulseTimer += dt;
      if (this.clockUpPulseTimer > 0.72) {
        this.clockUpPulseTimer = 0;
        this.spawnShockwave('#38bdf8', 1);
      }
    }

    // 1. Drift ambient dimensional dust (accelerates with audio energy, freezes during Clock Up)
    this.particleDriftPhase += dt * timeScale * (0.045 + bass * 0.24 + mid * 0.12);
    this.particles.rotation.y = this.particleDriftPhase;
    this.particles.position.y = Math.sin(elapsed * 0.4 * timeScale) * 0.14 + bass * 0.08;
    this.particleMat.opacity = THREE.MathUtils.clamp(0.48 + bass * 0.35 + high * 0.25, 0.45, 0.95);
    this.particleMat.size = 0.044 + bass * 0.026;

    // Audio-reactive pulse on floor dimensional rings
    this.stageRingMat.opacity = THREE.MathUtils.clamp(
      0.26 + Math.sin(elapsed * 2.2) * 0.08 + bass * 0.56,
      0.2,
      0.95
    );
    this.stageInnerRingMat.opacity = THREE.MathUtils.clamp(
      0.13 + mid * 0.45 + high * 0.22,
      0.12,
      0.85
    );
    const ringScale = 1 + bass * 0.075;
    this.stageRingGroup.scale.set(ringScale, ringScale, 1);

    // Parallel World stage ambient animation
    if (this.currentStage === 'DIMENSION_RIFT') {
      this.riftGroup.rotation.y += dt * 0.08 * timeScale;
      for (const m of this.riftMonoliths) {
        m.mesh.position.y = m.baseY + Math.sin(elapsed * m.speed + m.phase) * 0.22;
      }
    }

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
        const pop = Math.min(1, t / 0.18);
        const fade = norm > 0.78 ? 1 - (norm - 0.78) / 0.22 : 1;
        hc.mesh.scale.setScalar(0.6 + pop * 0.45 + Math.sin(elapsed * 5 + hc.index) * 0.02);
        hc.mesh.position.y = 0.1 + Math.sin(elapsed * 3.5 + hc.index * 0.6) * 0.08;
        hc.mat.opacity = pop * fade * 0.72;
      } else if (hc.mode === 'COMPLETE_FAN') {
        const total = Math.max(2, hc.totalCount ?? 9);
        const u = hc.index / (total - 1) - 0.5; // -0.5 .. +0.5
        const fanAngle = u * Math.PI * 0.82; // majestic ~148° semicircular halo wing framed cleanly!
        const pop = 1 - Math.pow(1 - Math.min(1, t / 0.34), 3);
        const radius = THREE.MathUtils.lerp(1.15, 2.55, pop);
        hc.mesh.position.set(
          Math.sin(fanAngle) * radius,
          Math.cos(fanAngle) * radius * 0.72 - 0.18 + Math.sin(elapsed * 2.4 + hc.index * 0.6) * 0.04,
          -1.25 - Math.abs(u) * 0.55
        );
        hc.mesh.rotation.set(0, -fanAngle * 0.3, -fanAngle * 0.42);
        hc.mesh.scale.setScalar(0.55 + pop * 0.28);
        const fadeOut = norm > 0.8 ? 1 - (norm - 0.8) / 0.2 : 1;
        hc.mat.opacity = pop * fadeOut * 0.92;
      } else if (hc.mode === 'FINAL_SUMMON') {
        const pop = 1 - Math.pow(1 - Math.min(1, t / 0.28), 3);
        const fadeOut = norm > 0.78 ? 1 - (norm - 0.78) / 0.22 : 1;
        hc.mesh.position.set(
          THREE.MathUtils.lerp(0.6, 2.25, pop),
          0.35 + Math.sin(elapsed * 3.0) * 0.09,
          0.35
        );
        hc.mesh.rotation.y = -0.34 + Math.sin(elapsed * 2.2) * 0.08;
        hc.mesh.scale.setScalar(0.55 + pop * 0.5);
        hc.mat.opacity = pop * fadeOut * 0.95;
      } else {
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

    // 4. Update Dual Cross-Slash blade arcs
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      const s = this.slashArcs[i];
      s.age += dt;
      const t = (s.age - s.delay) / s.maxAge;
      if (t < 0) {
        s.mesh.visible = false;
        continue;
      }
      s.mesh.visible = true;
      if (t >= 1) {
        this.root.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mat.dispose();
        this.slashArcs.splice(i, 1);
      } else {
        s.mesh.rotation.z = s.startAngle + s.dir * t * Math.PI * 1.65;
        s.mesh.scale.setScalar(0.95 + t * 1.05);
        s.mat.opacity = (1 - t) * 0.96;
      }
    }

    // 5. Update Attack Blast plasma barrage bolts
    for (let i = this.plasmaBolts.length - 1; i >= 0; i--) {
      const b = this.plasmaBolts[i];
      b.age += dt;
      const t = (b.age - b.delay) / b.maxAge;
      if (t < 0) {
        b.mesh.visible = false;
        continue;
      }
      b.mesh.visible = true;
      if (t >= 1) {
        this.root.remove(b.mesh);
        b.mesh.geometry.dispose();
        b.mat.dispose();
        this.plasmaBolts.splice(i, 1);
      } else {
        b.mesh.position.addScaledVector(b.vel, dt);
        b.mat.opacity = (1 - t) * 0.95;
      }
    }

    // 6. Update Illusion Decoys
    for (let i = this.illusionDecoys.length - 1; i >= 0; i--) {
      const d = this.illusionDecoys[i];
      d.age += dt;
      const norm = d.age / d.maxAge;
      if (norm >= 1) {
        this.root.remove(d.group);
        d.mats.forEach((m) => m.dispose());
        this.illusionDecoys.splice(i, 1);
      } else {
        const slide = 1 - Math.pow(1 - Math.min(1, d.age / 0.42), 3);
        d.group.position.x = d.targetX * slide;
        d.group.position.y = Math.sin(elapsed * 4.5 + d.targetX) * 0.16;
        d.group.rotation.y = Math.sin(elapsed * 2.2 + d.targetX) * 0.35;
        const fadeOut = norm > 0.72 ? 1 - (norm - 0.72) / 0.28 : 1;
        const flicker = 0.75 + Math.sin(elapsed * 26 + d.targetX * 3) * 0.25;
        const op = Math.min(1, d.age / 0.2) * fadeOut * flicker * 0.68;
        d.mats.forEach((m) => {
          m.opacity = op;
        });
      }
    }

    // 7. Update Clock Up high-speed streaks
    for (let i = this.speedStreaks.length - 1; i >= 0; i--) {
      const st = this.speedStreaks[i];
      st.age += dt;
      const norm = st.age / st.maxAge;
      if (norm >= 1) {
        this.root.remove(st.mesh);
        st.mesh.geometry.dispose();
        st.mat.dispose();
        this.speedStreaks.splice(i, 1);
      } else {
        st.mesh.position.x += st.speed * dt;
        if (st.mesh.position.x > 8) st.mesh.position.x = -8;
        const fade = norm > 0.78 ? 1 - (norm - 0.78) / 0.22 : 1;
        st.mat.opacity = fade * 0.72;
      }
    }

    // 8. Update Invisible vertical optical scan ring
    if (this.cloakScanMesh) {
      this.cloakScanAge += dt;
      const norm = this.cloakScanAge / 1.35;
      if (norm >= 1) {
        this.root.remove(this.cloakScanMesh);
        this.cloakScanMesh.geometry.dispose();
        (this.cloakScanMesh.material as THREE.Material).dispose();
        this.cloakScanMesh = null;
      } else {
        this.cloakScanMesh.position.y = THREE.MathUtils.lerp(-1.35, 1.55, norm);
        (this.cloakScanMesh.material as THREE.MeshBasicMaterial).opacity =
          Math.sin(norm * Math.PI) * 0.92;
      }
    }

    // 9. Update Final Form Ride golden reconstruction cage
    if (this.ffrGroup) {
      this.ffrAge += dt;
      const norm = this.ffrAge / this.ffrMaxAge;
      if (norm >= 1) {
        this.clearFfrGroup();
      } else {
        const fadeIn = Math.min(1, this.ffrAge / 0.3);
        const fadeOut = norm > 0.75 ? 1 - (norm - 0.75) / 0.25 : 1;
        const cage = this.ffrGroup.getObjectByName('cage') as THREE.Mesh | undefined;
        const scanRing = this.ffrGroup.getObjectByName('scanRing') as THREE.Mesh | undefined;
        if (cage) {
          cage.rotation.y += dt * 1.4;
          cage.rotation.x += dt * 0.75;
          const sc = 0.85 + Math.sin(norm * Math.PI) * 0.35;
          cage.scale.setScalar(sc);
          (cage.material as THREE.MeshBasicMaterial).opacity = fadeIn * fadeOut * 0.55;
        }
        if (scanRing) {
          scanRing.position.y = Math.sin(elapsed * 5.2) * 1.25;
          (scanRing.material as THREE.MeshBasicMaterial).opacity = fadeIn * fadeOut * 0.88;
        }
      }
    }

    // 10. Update Violent Emotion high-voltage lightning
    if (this.lightningRemaining > 0) {
      this.lightningRemaining = Math.max(0, this.lightningRemaining - dt);
      this.lightningRebuildTimer += dt;
      if (this.lightningRemaining <= 0) {
        this.clearLightning();
      } else if (this.lightningRebuildTimer >= 0.085) {
        this.lightningRebuildTimer = 0;
        this.rebuildLightningArcs();
      }
    }
  }
}
