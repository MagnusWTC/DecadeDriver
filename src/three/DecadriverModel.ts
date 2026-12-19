import * as THREE from 'three';
import { DriverEdition, RiderCard } from '../types/rider';
import {
  getBezelEmblemRingTexture,
  getCenterFaceplateTexture,
  getCrestLensTexture,
  getDecadeTopArchTexture
} from '../textures/cardTexture';

export type LedMode =
  | 'OFF'
  | 'IDLE'
  | 'OPEN_READY'
  | 'SCANNING'
  | 'STANDBY'
  | 'HENSHIN'
  | 'TRANSFORMED'
  | 'FINAL_ATTACK';

export class DecadriverModel {
  public readonly root = new THREE.Group();
  /** All Decadriver buckle components (mounts cleanly onto the right-hip side holster in K-Touch mode!) */
  public readonly buckleGroup = new THREE.Group();
  /** Stationary belt base (inner rail chassis, left/right 3-LED wing handles, underside CSM buttons) — hidden when core buckle detaches to right hip for K-Touch! */
  private readonly beltBaseGroup = new THREE.Group();
  private rightSideHolster!: THREE.Group;

  // Articulated groups
  public readonly leftHandleGroup = new THREE.Group();
  public readonly rightHandleGroup = new THREE.Group();
  public readonly turretGroup = new THREE.Group();
  public readonly cardMountGroup = new THREE.Group();

  // Interactive hit meshes tagged via userData.interactType
  public readonly interactiveMeshes: THREE.Object3D[] = [];

  // Dynamic materials (Classic White vs Neo Magenta)
  private armorShellMat!: THREE.MeshPhysicalMaterial;
  private faceplateMat!: THREE.MeshPhysicalMaterial;
  private wingFrameMat!: THREE.MeshStandardMaterial;
  private buttonDomeMat!: THREE.MeshPhysicalMaterial;
  private rubyRimMat!: THREE.MeshPhysicalMaterial;
  private lensDomeMat!: THREE.MeshPhysicalMaterial;
  private armorTrimMat!: THREE.MeshStandardMaterial;
  private bezelEmblemMat!: THREE.MeshStandardMaterial;
  private handleGripMat!: THREE.MeshStandardMaterial;
  private leftHoverGlowMat!: THREE.MeshBasicMaterial;
  private rightHoverGlowMat!: THREE.MeshBasicMaterial;

  // LEDs & Lens elements
  private perimeterLeds: THREE.MeshStandardMaterial[] = [];
  private sidePodLeds: THREE.MeshStandardMaterial[] = [];
  private greenSignalMat!: THREE.MeshStandardMaterial;
  private lensCrestMat!: THREE.MeshBasicMaterial;
  private lensCoreLight!: THREE.PointLight;
  private scannerBeamMesh!: THREE.Mesh;
  private scannerBeamMat!: THREE.MeshBasicMaterial;
  private slotGuideGlowMat!: THREE.MeshBasicMaterial;

  // Mechanical state
  private openAmount = 0;
  private edition: DriverEdition = 'CLASSIC';
  private currentCard: RiderCard | null = null;
  private ledMode: LedMode = 'IDLE';
  private activeColor = new THREE.Color('#ff1f7a');
  private secondaryColor = new THREE.Color('#ffffff');
  private scanFlash = 0;
  private henshinTimer = 0;
  private hoverSide: 'LEFT' | 'RIGHT' | 'SLOT' | null = null;
  private invisibleActive = false;
  private cloakBlend = 0;
  private dimensionFade = 1;
  private materialDefaults = new WeakMap<
    THREE.Material,
    { transparent: boolean; opacity: number; depthWrite: boolean }
  >();

  // Authentic CSM handle slide travel
  public static readonly HANDLE_TRAVEL = 0.62;

  constructor() {
    this.root.add(this.buckleGroup);
    this.buckleGroup.add(this.beltBaseGroup);
    this.buildMaterials();
    this.buildBeltStraps();
    this.buildInnerRailChassis();
    this.buildCenterCameraFrame();
    this.buildSlidingWingHandles();
    this.buildCentralTurret();
    this.buildUndersideCsmButtons();

    this.setOpenAmount(0);
    this.setEdition('CLASSIC');
  }

  private buildMaterials() {
    // Classic Pearl White ABS / Neo Vibrant Metallic Magenta ABS (tuned roughness so bloom never blows out details!)
    this.armorShellMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e4e7ee'),
      metalness: 0.14,
      roughness: 0.3,
      clearcoat: 0.65,
      clearcoatRoughness: 0.2
    });

    // Front 1:1 Faceplate carrying the real official 9 (Classic) / 19 (Neo) Bandai Rider Crests!
    this.faceplateMat = new THREE.MeshPhysicalMaterial({
      map: getCenterFaceplateTexture('CLASSIC'),
      metalness: 0.08,
      roughness: 0.36,
      clearcoat: 0.28,
      clearcoatRoughness: 0.22
    });

    // Sliding wing frame material: Satin Silver on Classic White vs Glossy Jet-Black on Neo Magenta!
    this.wingFrameMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#cbd2dd'),
      metalness: 0.82,
      roughness: 0.25
    });

    // Side button center dome: Frosted Pearl-White (Classic) vs Dark Smoked Charcoal (Neo)!
    this.buttonDomeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#e9eef6'),
      metalness: 0.05,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08
    });

    // Central lens inner rim & crystal dome: Ruby-Red (Classic) vs Magenta-Rim Smoked-Clear (Neo)!
    this.rubyRimMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#9e0e1e'),
      emissive: new THREE.Color('#42040c'),
      emissiveIntensity: 0.35,
      metalness: 0.2,
      roughness: 0.18,
      clearcoat: 1.0
    });

    this.lensDomeMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#8e0c1d'),
      metalness: 0.04,
      roughness: 0.025,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      depthWrite: false
    });

    // Secondary molded accent trim
    this.armorTrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#14161e'),
      metalness: 0.35,
      roughness: 0.45
    });

    // Machined brushed-silver central camera-lens bezel ring
    this.bezelEmblemMat = new THREE.MeshStandardMaterial({
      map: getBezelEmblemRingTexture('CLASSIC'),
      metalness: 0.78,
      roughness: 0.24
    });

    // Matte black rubberized handle grip
    this.handleGripMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#13141a'),
      metalness: 0.18,
      roughness: 0.72
    });

    this.leftHoverGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff1f7a'),
      transparent: true,
      opacity: 0
    });
    this.rightHoverGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff1f7a'),
      transparent: true,
      opacity: 0
    });
  }

  /**
   * Realistic curved waist belt straps + sculpted silver strap loops + Ride Booker hip holster.
   */
  private buildBeltStraps() {
    const strapGroup = new THREE.Group();
    const strapMat = new THREE.MeshStandardMaterial({
      color: '#14151b',
      metalness: 0.15,
      roughness: 0.72
    });
    const ribMat = new THREE.MeshStandardMaterial({
      color: '#252833',
      metalness: 0.42,
      roughness: 0.46
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: '#bfc7d5',
      metalness: 0.85,
      roughness: 0.24
    });

    const beltRadius = 2.85;
    const beltCenterZ = -2.55;
    const segments = 24;

    for (const side of [-1, 1]) {
      for (let i = 0; i < segments; i++) {
        const t = i / (segments - 1);
        const angle = (0.56 + t * 2.46) * side;
        const x = Math.sin(angle) * beltRadius;
        const z = beltCenterZ + Math.cos(angle) * beltRadius;

        const link = new THREE.Group();
        link.position.set(x, 0, z);
        link.rotation.y = angle;

        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.76, 0.14), strapMat);
        seg.castShadow = true;
        seg.receiveShadow = true;
        link.add(seg);

        // Tactical ribbed strap detail
        if (i > 1 && i < segments - 2) {
          for (const ry of [-0.22, 0, 0.22]) {
            const rib = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.045), ribMat);
            rib.position.set(0, ry, 0.08);
            link.add(rib);
          }
        }

        // Authentic metallic side belt loop brackets right next to buckle
        if (i === 0 || i === 1) {
          const loop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.88, 0.2), silverMat);
          link.add(loop);
        }

        strapGroup.add(link);
      }
    }

    // Rear belt clasp block
    const rearClasp = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.92, 0.24), ribMat);
    rearClasp.position.set(0, 0, beltCenterZ - beltRadius);
    strapGroup.add(rearClasp);

    // Sleek Left-Hip Ride Booker Mounting Clip Bracket (holds our real articulated 1:1 RideBooker3D!)
    const holster = new THREE.Group();
    holster.position.set(-2.82, -0.05, -1.72);
    holster.rotation.y = -0.46;
    const hBase = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.72, 0.42), ribMat);
    holster.add(hBase);
    const hRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.14), silverMat);
    hRail.position.set(-0.04, 0, 0);
    holster.add(hRail);
    strapGroup.add(holster);

    // Authentic Right-Hip Decadriver Side Holder (K-Touch 模式右侧腰挂底座!)
    const rightHolster = new THREE.Group();
    rightHolster.position.set(2.88, -0.04, -1.72);
    rightHolster.rotation.y = 0.46;
    const rhBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.02, 0.72), ribMat);
    rightHolster.add(rhBase);
    const rhRail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.68, 0.18), silverMat);
    rhRail.position.set(0.06, 0, 0);
    rightHolster.add(rhRail);
    rightHolster.visible = false;
    this.rightSideHolster = rightHolster;
    strapGroup.add(rightHolster);

    this.root.add(strapGroup);
  }

  /**
   * Inner black mechanical rail block + twin chrome telescoping rods + crimson lock tabs
   * revealed authentically when the handles slide outward!
   */
  private buildInnerRailChassis() {
    const blackMat = new THREE.MeshStandardMaterial({
      color: '#101116',
      metalness: 0.28,
      roughness: 0.52
    });
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: '#282c36',
      metalness: 0.65,
      roughness: 0.35
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#d4dce8',
      metalness: 0.92,
      roughness: 0.18
    });
    const redTabMat = new THREE.MeshStandardMaterial({
      color: '#d90452',
      metalness: 0.4,
      roughness: 0.35
    });

    // Core inner black rectangular body (kept cleanly behind the rotating central buckle!)
    const coreBox = new THREE.Mesh(new THREE.BoxGeometry(2.55, 1.32, 0.38), blackMat);
    coreBox.position.set(0, 0, -0.14);
    coreBox.castShadow = true;
    coreBox.receiveShadow = true;
    this.beltBaseGroup.add(coreBox);

    // Corrugated mechanical accordion ribs on inner chassis (seen in the exposed sliding gap!)
    for (let x = -1.28; x <= 1.28; x += 0.13) {
      if (Math.abs(x) < 0.78) continue;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.12, 0.06), gunmetalMat);
      rib.position.set(x, 0, 0.05);
      this.beltBaseGroup.add(rib);
    }

    // Twin cylindrical precision chrome telescoping rails (strictly behind z=0.08 for zero clash during 90° rotation)
    for (const ry of [-0.46, 0.46]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 3.25, 20), chromeMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, ry, 0.03);
      this.beltBaseGroup.add(rod);
    }

    // Signature magenta/red mechanical detent stops visible when opened
    for (const sx of [-1.06, 1.06]) {
      const tab = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.3, 0.08), redTabMat);
      tab.position.set(sx, 0, 0.05);
      this.beltBaseGroup.add(tab);
    }
  }

  /**
   * 1:1 REAL-LIFE DECADRIVER CENTRAL BODY (matched directly to physical Bandai Decadriver photo):
   * - TWO separate sculpted Upper & Lower curved Pearl-White (Classic) / Metallic-Magenta (Neo) half-shells
   * - Recessed matte-black circular groove (r=0.675..0.725) & horizontal waist split (y=-0.175..+0.175)
   * - Right horizontal waist: 6 vertical corrugated black fins; Left waist: curved U-notch collar
   * - Exact 12-hour clock layout: 12:00 Emerald-Green oval O-Signal + 9 official Heisei Phase 1 crests
   *   (or 19 Heisei crests on Neo Magenta), all pointing radially outward!
   * - Low-profile contoured metallic silver top chassis edge behind the circular white crown
   */
  private buildCenterCameraFrame() {
    const group = new THREE.Group();
    const matteBlackMat = new THREE.MeshStandardMaterial({
      color: '#07080b',
      metalness: 0.05,
      roughness: 0.86
    });
    const satinSilverMat = new THREE.MeshStandardMaterial({
      color: '#c8d0dc',
      metalness: 0.82,
      roughness: 0.26
    });

    // 1. Deep matte-black recessed core backing behind the upper/lower white half-shells
    // Creates the authentic black circular gap around the silver turret AND the black horizontal waist channel!
    const blackBackingShape = new THREE.Shape();
    blackBackingShape.moveTo(-1.06, -0.82);
    blackBackingShape.quadraticCurveTo(-1.12, 0, -1.06, 0.82);
    blackBackingShape.quadraticCurveTo(0, 1.12, 1.06, 0.82);
    blackBackingShape.quadraticCurveTo(1.12, 0, 1.06, -0.82);
    blackBackingShape.quadraticCurveTo(0, -1.12, -1.06, -0.82);
    blackBackingShape.closePath();
    const backHole = new THREE.Path();
    backHole.absarc(0, 0, 0.65, 0, Math.PI * 2, true);
    blackBackingShape.holes.push(backHole);

    const blackBackingGeo = new THREE.ExtrudeGeometry(blackBackingShape, {
      depth: 0.23,
      bevelEnabled: false
    });
    const blackBacking = new THREE.Mesh(blackBackingGeo, matteBlackMat);
    blackBacking.position.set(0, 0, 0.09);
    group.add(blackBacking);

    // Right waist (3:00): 6 crisp vertical corrugated black mechanical fins (rotates to 6:00 when opened!)
    for (let i = 0; i < 6; i++) {
      const fx = 0.76 + i * 0.052;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.34, 0.06), matteBlackMat);
      fin.position.set(fx, 0, 0.34);
      group.add(fin);
    }

    // Left waist (9:00): Curved U-notch collar hugging the card-slot side (rotates to 12:00 top when opened!)
    const leftNotchRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.026, 12, 24, Math.PI),
      this.wingFrameMat
    );
    leftNotchRing.rotation.z = -Math.PI / 2;
    leftNotchRing.position.set(-1.08, 0, 0.335);
    group.add(leftNotchRing);

    // 2. Sculpted UPPER & LOWER White/Magenta Half-Shells (exact rounded-barrel contour from real photo!)
    const waistY = 0.185;
    const innerR = 0.728;

    const createHalfShell = (sign: 1 | -1, inset = 0) => {
      const sh = new THREE.Shape();
      const wy = waistY + inset * 0.6;
      const ir = innerR + inset * 0.4;
      const startAng = Math.asin(Math.min(0.95, wy / ir));
      const xIn = Math.cos(startAng) * ir;
      const xOuter = 1.075 - inset;
      const xCorner = 0.84 - inset * 0.8;
      const yCorner = 0.92 - inset * 0.8;
      const yCrown = 1.115 - inset;

      if (sign === 1) {
        // Upper half-shell: counter-clockwise around exterior, clockwise along inner circular aperture
        // WITH the authentic carved 12:00 arch notch for the recessed Emerald-Green O-Signal lens!
        const nw = 0.078 + inset * 0.5;
        const ny = 0.812;
        const aRight = Math.acos(nw / ir);
        const aLeft = Math.PI - aRight;

        sh.moveTo(xIn, wy);
        sh.lineTo(xOuter, wy);
        sh.quadraticCurveTo(xOuter + 0.015, 0.62, xCorner, yCorner);
        sh.quadraticCurveTo(0, yCrown + 0.14, -xCorner, yCorner);
        sh.quadraticCurveTo(-(xOuter + 0.015), 0.62, -xOuter, wy);
        sh.lineTo(-xIn, wy);
        sh.absarc(0, 0, ir, Math.PI - startAng, aLeft, true);
        sh.lineTo(-nw, ny);
        sh.absarc(0, ny, nw, Math.PI, 0, true);
        sh.lineTo(nw, Math.sin(aRight) * ir);
        sh.absarc(0, 0, ir, aRight, startAng, true);
        sh.closePath();
      } else {
        // Lower half-shell: exact vertical mirror
        sh.moveTo(-xIn, -wy);
        sh.lineTo(-xOuter, -wy);
        sh.quadraticCurveTo(-(xOuter + 0.015), -0.62, -xCorner, -yCorner);
        sh.quadraticCurveTo(0, -(yCrown + 0.14), xCorner, -yCorner);
        sh.quadraticCurveTo(xOuter + 0.015, -0.62, xOuter, -wy);
        sh.lineTo(xIn, -wy);
        sh.absarc(0, 0, ir, -startAng, -(Math.PI - startAng), true);
        sh.closePath();
      }
      return sh;
    };

    for (const sign of [1, -1] as const) {
      const shellGeo = new THREE.ExtrudeGeometry(createHalfShell(sign, 0), {
        depth: 0.24,
        bevelEnabled: true,
        bevelThickness: 0.042,
        bevelSize: 0.032,
        bevelSegments: 4
      });
      const shellMesh = new THREE.Mesh(shellGeo, this.armorShellMat);
      shellMesh.position.set(0, 0, 0.1);
      shellMesh.castShadow = true;
      shellMesh.receiveShadow = true;
      group.add(shellMesh);

      // UV-mapped front faceplate carrying the razor-sharp 2048x2048 official Rider Crests!
      const faceGeo = new THREE.ShapeGeometry(createHalfShell(sign, 0.01), 56);
      const fPos = faceGeo.attributes.position;
      const fUv = faceGeo.attributes.uv;
      for (let i = 0; i < fPos.count; i++) {
        const vx = fPos.getX(i);
        const vy = fPos.getY(i);
        fUv.setXY(i, vx / 2.28 + 0.5, vy / 2.28 + 0.5);
      }
      const faceMesh = new THREE.Mesh(faceGeo, this.faceplateMat);
      faceMesh.position.set(0, 0, 0.385);
      faceMesh.receiveShadow = true;
      group.add(faceMesh);
    }

    // 3. Sleek Low-Profile Metallic Silver Top Chassis Rim (tucked behind the top white curve, rotates 90° CW with buckle!)
    const topRimShape = new THREE.Shape();
    topRimShape.moveTo(-1.12, 0.72);
    topRimShape.lineTo(-0.92, 1.04);
    topRimShape.quadraticCurveTo(0, 1.19, 0.92, 1.04);
    topRimShape.lineTo(1.12, 0.72);
    topRimShape.lineTo(-1.12, 0.72);
    topRimShape.closePath();

    const topRimGeo = new THREE.ExtrudeGeometry(topRimShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.018,
      bevelSegments: 2
    });
    const topRimMesh = new THREE.Mesh(topRimGeo, this.wingFrameMat);
    topRimMesh.position.set(0, 0, 0.08);
    topRimMesh.castShadow = true;
    group.add(topRimMesh);

    // Subtle engraved "D E C A D E" silver strip on the 12:00 crown edge (rotates to 3:00 side when opened!)
    const topDeckPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 0.14),
      new THREE.MeshStandardMaterial({
        map: getDecadeTopArchTexture(),
        metalness: 0.78,
        roughness: 0.28
      })
    );
    topDeckPlate.rotation.x = -Math.PI / 2;
    topDeckPlate.position.set(0, 1.13, 0.18);
    group.add(topDeckPlate);

    // 4. THE SIGNATURE EMERALD-GREEN O-SIGNAL LENS AT 12:00
    // Nestled flush inside the carved 12:00 arch notch; rotates 90° clockwise to 3:00 when belt opens!
    const gw = 0.064;
    const gTopCenterY = 0.814;
    const gBottomR = 0.728;
    const gBottomAng = Math.acos(gw / gBottomR);
    const greenLensShape = new THREE.Shape();
    greenLensShape.moveTo(-gw, Math.sin(gBottomAng) * gBottomR);
    greenLensShape.lineTo(-gw, gTopCenterY);
    greenLensShape.absarc(0, gTopCenterY, gw, Math.PI, 0, true);
    greenLensShape.lineTo(gw, Math.sin(gBottomAng) * gBottomR);
    greenLensShape.absarc(0, 0, gBottomR, gBottomAng, Math.PI - gBottomAng, false);
    greenLensShape.closePath();

    // Tight dark bezel liner sitting directly inside the carved 12:00 notch
    const greenWell = new THREE.Mesh(
      new THREE.ExtrudeGeometry(greenLensShape, { depth: 0.05, bevelEnabled: false }),
      matteBlackMat
    );
    greenWell.scale.set(1.16, 1.02, 1);
    greenWell.position.set(0, -0.014, 0.325);
    group.add(greenWell);

    this.greenSignalMat = new THREE.MeshPhysicalMaterial({
      color: '#095c24',
      emissive: new THREE.Color('#0f7a32'),
      emissiveIntensity: 0.2,
      roughness: 0.06,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03
    });
    const greenLensGeo = new THREE.ExtrudeGeometry(greenLensShape, {
      depth: 0.038,
      bevelEnabled: true,
      bevelThickness: 0.024,
      bevelSize: 0.014,
      bevelSegments: 4
    });
    const greenOrb = new THREE.Mesh(greenLensGeo, this.greenSignalMat);
    greenOrb.position.set(0, 0, 0.352);
    group.add(greenOrb);

    // Mount the entire central card-reader housing inside `turretGroup` (offset by -0.22 to match turretGroup z=0.22)
    // so pulling the belt open physically rotates the ENTIRE central buckle 90° clockwise (both Classic White & Neo Magenta)!
    group.position.set(0, 0, -0.22);
    this.turretGroup.add(group);
  }

  /**
   * 1:1 REAL-LIFE METALLIC SATIN-SILVER TAPERED SLIDING WING HANDLES (matched directly to real photo!):
   * - Curved tapered metallic satin-silver outer chassis frame (no bulky black rubber box!)
   * - Deep matte-black recessed upper & lower trapezoidal cavities divided by slanted outer silver struts
   * - Twin raised brushed-silver horizontal bridge rails framing the central button track
   * - 3 Iconic translucent frosted-white domed buttons with Green / Red / Blue colored rings
   *   (BOTH left & right wings read GREEN -> RED -> BLUE from left to right, exact 1:1 match to real toy!)
   */
  private buildSlidingWingHandles() {
    const matteBlackMat = new THREE.MeshStandardMaterial({
      color: '#0b0c10',
      metalness: 0.18,
      roughness: 0.7
    });

    // Exact real-life Classic button ring colors reading LEFT -> RIGHT on BOTH wings: Green, Red, Blue!
    // (Switched dynamically to all-Magenta rings when Neo edition is selected!)
    const rgbLeftToRight = ['#22c55e', '#ef4444', '#3b82f6'];

    const buildSide = (side: -1 | 1) => {
      const group = side === -1 ? this.leftHandleGroup : this.rightHandleGroup;
      const sideLabel = side === -1 ? 'LEFT' : 'RIGHT';
      const hoverMat = side === -1 ? this.leftHoverGlowMat : this.rightHoverGlowMat;

      // 1. Curved Tapered Wing Body (Satin Silver on Classic White / Glossy Jet-Black on Neo Magenta!)
      const wingShape = new THREE.Shape();
      if (side === 1) {
        wingShape.moveTo(0.96, 0.87);
        wingShape.lineTo(1.76, 0.65);
        wingShape.quadraticCurveTo(1.94, 0.59, 1.96, 0.42);
        wingShape.quadraticCurveTo(2.02, 0, 1.96, -0.42);
        wingShape.quadraticCurveTo(1.94, -0.59, 1.76, -0.65);
        wingShape.lineTo(0.96, -0.87);
        wingShape.closePath();
      } else {
        wingShape.moveTo(-0.96, 0.87);
        wingShape.lineTo(-0.96, -0.87);
        wingShape.lineTo(-1.76, -0.65);
        wingShape.quadraticCurveTo(-1.94, -0.59, -1.96, -0.42);
        wingShape.quadraticCurveTo(-2.02, 0, -1.96, 0.42);
        wingShape.quadraticCurveTo(-1.94, 0.59, -1.76, 0.65);
        wingShape.closePath();
      }

      const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.26,
        bevelEnabled: true,
        bevelThickness: 0.036,
        bevelSize: 0.03,
        bevelSegments: 3
      });
      const wingMesh = new THREE.Mesh(wingGeo, this.wingFrameMat);
      wingMesh.position.set(0, 0, 0.02);
      wingMesh.castShadow = true;
      wingMesh.receiveShadow = true;
      wingMesh.userData = { interactType: 'HANDLE', side: sideLabel };
      group.add(wingMesh);
      this.interactiveMeshes.push(wingMesh);

      // 2. Deep Recessed Matte-Black Upper & Lower Trapezoidal Cavities (exact real-life hollow wing look!)
      for (const vy of [1, -1]) {
        const cavShape = new THREE.Shape();
        if (side === 1) {
          cavShape.moveTo(1.12, 0.23 * vy);
          cavShape.lineTo(1.84, 0.23 * vy);
          cavShape.lineTo(1.80, 0.54 * vy);
          cavShape.lineTo(1.12, 0.72 * vy);
          cavShape.closePath();
        } else {
          cavShape.moveTo(-1.12, 0.23 * vy);
          cavShape.lineTo(-1.12, 0.72 * vy);
          cavShape.lineTo(-1.80, 0.54 * vy);
          cavShape.lineTo(-1.84, 0.23 * vy);
          cavShape.closePath();
        }
        const cavMesh = new THREE.Mesh(new THREE.ShapeGeometry(cavShape), matteBlackMat);
        cavMesh.position.set(0, 0, 0.318);
        cavMesh.userData = { interactType: 'HANDLE', side: sideLabel };
        group.add(cavMesh);
        this.interactiveMeshes.push(cavMesh);

        // Slanted vertical strut rib dividing the outer corner of each black cavity!
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.44, 0.055), this.wingFrameMat);
        strut.position.set(1.68 * side, 0.42 * vy, 0.325);
        strut.rotation.z = side * vy * 0.16;
        group.add(strut);
      }

      // 3. Sculpted Vertical Inner Shoulder Collar Bar hugging the curved central shell
      const innerCollar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.56, 0.1), this.wingFrameMat);
      innerCollar.position.set(1.11 * side, 0, 0.305);
      innerCollar.userData = { interactType: 'HANDLE', side: sideLabel };
      group.add(innerCollar);
      this.interactiveMeshes.push(innerCollar);

      // 4. Matte-Black Central Button Channel Bed + Twin Raised Horizontal Bridge Rails
      const btnChannel = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.36, 0.06), matteBlackMat);
      btnChannel.position.set(1.48 * side, 0, 0.305);
      btnChannel.userData = { interactType: 'HANDLE', side: sideLabel };
      group.add(btnChannel);
      this.interactiveMeshes.push(btnChannel);

      for (const ty of [-0.205, 0.205]) {
        const bridgeRail = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.065, 0.09), this.wingFrameMat);
        bridgeRail.position.set(1.49 * side, ty, 0.335);
        bridgeRail.userData = { interactType: 'HANDLE', side: sideLabel };
        group.add(bridgeRail);
      }

      // 5. Three Iconic Domed Round Buttons with Colored Rings!
      // Classic: Frosted-white domes + Green/Red/Blue rings; Neo: Dark smoked domes + Pink/Magenta rings!
      const xsLeftToRight = side === -1 ? [-1.72, -1.48, -1.24] : [1.24, 1.48, 1.72];
      for (let i = 0; i < 3; i++) {
        const px = xsLeftToRight[i];
        const ringColor = rgbLeftToRight[i];

        // Dark recessed socket base
        const socket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.092, 0.098, 0.04, 24),
          matteBlackMat
        );
        socket.rotation.x = Math.PI / 2;
        socket.position.set(px, 0, 0.34);
        group.add(socket);

        // Button center dome cap (switches between pearl-white on Classic & dark charcoal on Neo)
        const domeCap = new THREE.Mesh(new THREE.SphereGeometry(0.072, 20, 14), this.buttonDomeMat);
        domeCap.scale.set(1, 1, 0.56);
        domeCap.position.set(px, 0, 0.358);
        group.add(domeCap);

        // Colored translucent ring bezel around the button dome
        const ringMat = new THREE.MeshStandardMaterial({
          color: ringColor,
          emissive: new THREE.Color(ringColor),
          emissiveIntensity: 0.42,
          roughness: 0.16,
          metalness: 0.12
        });
        this.sidePodLeds.push(ringMat);

        const colorRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.072, 0.02, 14, 28),
          ringMat
        );
        colorRing.position.set(px, 0, 0.368);
        group.add(colorRing);
      }

      // Subtle hover glow accent along curved outer edge when mouse hovers handle
      const hoverStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.78, 0.32), hoverMat);
      hoverStrip.position.set(1.99 * side, 0, 0.16);
      group.add(hoverStrip);

      this.beltBaseGroup.add(group);
    };

    buildSide(-1);
    buildSide(1);
  }

  /**
   * 1:1 REAL-LIFE CENTRAL ROTATING TURRET (matched directly to ref_center_zoom.png!):
   * - Smooth, wide, clean Satin-Silver beveled circular lens bezel (r = 0.475..0.672)
   * - Crisp recessed Ruby-Red inner lens rim step (r = 0.45..0.478)
   * - Glossy Clear-Red ("クリアレッド") convex acrylic crystal dome lens
   * - High-Res 1024x1024 Official Rider Crest optical chamber inside (deep ruby glass when idle,
   *   brilliantly illuminating the official Rider Crest when card is scanned/transformed!)
   */
  private buildCentralTurret() {
    this.turretGroup.position.set(0, 0, 0.22);
    this.buckleGroup.add(this.turretGroup);

    const satinSilverMat = new THREE.MeshStandardMaterial({
      color: '#d4dce8',
      metalness: 0.84,
      roughness: 0.24
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#111218',
      metalness: 0.55,
      roughness: 0.38
    });

    // 1. Main circular turret barrel (fits cleanly inside the 0.728 white shell aperture leaving a real black gap!)
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.675, 0.69, 0.36, 60),
      darkMetalMat
    );
    body.rotation.x = Math.PI / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    this.turretGroup.add(body);

    // 2. Smooth Satin-Silver Outer Bezel Chamfer Ring
    const outerRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.662, 0.028, 18, 64),
      satinSilverMat
    );
    outerRim.position.set(0, 0, 0.184);
    this.turretGroup.add(outerRim);

    // 3. WIDE SMOOTH SATIN-SILVER CIRCULAR CAMERA LENS FACE RING (exact 1:1 width from real photo!)
    const ringGeo = new THREE.RingGeometry(0.474, 0.668, 64);
    const posAttr = ringGeo.attributes.position;
    const uvAttr = ringGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      uvAttr.setXY(i, vx / 1.35 + 0.5, vy / 1.35 + 0.5);
    }
    const silverRingMesh = new THREE.Mesh(ringGeo, this.bezelEmblemMat);
    silverRingMesh.position.set(0, 0, 0.204);
    this.turretGroup.add(silverRingMesh);

    // Smooth inner machined silver chamfer lip bordering the ruby lens
    const innerRetainer = new THREE.Mesh(
      new THREE.TorusGeometry(0.476, 0.022, 16, 60),
      satinSilverMat
    );
    innerRetainer.position.set(0, 0, 0.208);
    this.turretGroup.add(innerRetainer);

    // Iconic inner glass bezel rim (Ruby-Red on Classic / Translucent Magenta on Neo)
    const rubyInnerRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.454, 0.016, 14, 56),
      this.rubyRimMat
    );
    rubyInnerRing.position.set(0, 0, 0.202);
    this.turretGroup.add(rubyInnerRing);

    // 4. 12 Subtle Recessed Internal Optical LED Segments tucked behind the ruby inner rim
    const ledCount = 12;
    const ledRingR = 0.44;
    for (let i = 0; i < ledCount; i++) {
      const angle = (i / ledCount) * Math.PI * 2 + Math.PI / 2;
      const lx = Math.cos(angle) * ledRingR;
      const ly = Math.sin(angle) * ledRingR;

      const ledMat = new THREE.MeshStandardMaterial({
        color: '#2a050b',
        emissive: new THREE.Color('#ff1f7a'),
        emissiveIntensity: 0.08,
        roughness: 0.14,
        metalness: 0.1
      });
      this.perimeterLeds.push(ledMat);

      const ledSeg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.014), ledMat);
      ledSeg.position.set(lx, ly, 0.194);
      ledSeg.rotation.z = angle + Math.PI / 2;
      this.turretGroup.add(ledSeg);
    }

    // 5. Internal Illuminated 1024x1024 Official Rider Crest Optical Chamber Disc
    this.lensCrestMat = new THREE.MeshBasicMaterial({
      map: getCrestLensTexture(null),
      color: new THREE.Color('#ffffff')
    });
    const crestDisc = new THREE.Mesh(new THREE.CircleGeometry(0.452, 56), this.lensCrestMat);
    crestDisc.position.set(0, 0, 0.188);
    this.turretGroup.add(crestDisc);

    // 6. Smooth Glossy Convex Acrylic Crystal Dome Lens (Ruby-Red on Classic / Clear-Smoked on Neo)
    const lensGeo = new THREE.SphereGeometry(0.776, 44, 24, 0, Math.PI * 2, 0, Math.PI * 0.2);
    const lensMesh = new THREE.Mesh(lensGeo, this.lensDomeMat);
    lensMesh.rotation.x = Math.PI / 2;
    lensMesh.position.set(0, 0, -0.432);
    lensMesh.userData = { interactType: 'LENS' };
    this.turretGroup.add(lensMesh);
    this.interactiveMeshes.push(lensMesh);

    // Internal LED backlight casting warm ruby/Rider-colored optical glow
    this.lensCoreLight = new THREE.PointLight('#ff1f7a', 0.45, 3.8, 2.0);
    this.lensCoreLight.position.set(0, 0, 0.45);
    this.turretGroup.add(this.lensCoreLight);

    // 7. Optical Card Slot (tucked at -X / 9:00 behind the left wing when closed -> rotates 90° clockwise straight UP to +Y / 12:00 when open!)
    const slotGroup = new THREE.Group();
    slotGroup.position.set(-1.05, 0, -0.02);
    slotGroup.rotation.z = Math.PI / 2;

    const slotHousing = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.13, 0.22), satinSilverMat);
    slotHousing.userData = { interactType: 'SLOT' };
    slotGroup.add(slotHousing);
    this.interactiveMeshes.push(slotHousing);

    const slotAperture = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.145, 0.07),
      new THREE.MeshBasicMaterial({ color: '#030306' })
    );
    slotAperture.position.set(0, 0.01, 0);
    slotGroup.add(slotAperture);

    this.slotGuideGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#22d3ee'),
      transparent: true,
      opacity: 0
    });
    const slotGuide = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.024, 0.09), this.slotGuideGlowMat);
    slotGuide.position.set(0, 0.072, 0);
    slotGroup.add(slotGuide);

    // Optical Barcode Scanner Laser Beam aligned with the LEFT barcode side of the inserted card!
    this.scannerBeamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff1f7a'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.scannerBeamMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.22), this.scannerBeamMat);
    this.scannerBeamMesh.position.set(-0.28, 0.12, 0.06);
    slotGroup.add(this.scannerBeamMesh);

    this.turretGroup.add(slotGroup);

    // 8. Card Mount Group inside turret (rotates 90° smoothly WITH the entire central buckle!)
    // When open (turretGroup.rotation.z = -PI/2), total z rotation = 0 -> card slides straight down from top (+Y).
    // When closed (turretGroup.rotation.z = 0), total z rotation = +PI/2 -> card rotates 90° CCW to lock sideways inside belt!
    this.cardMountGroup.rotation.z = Math.PI / 2;
    this.cardMountGroup.position.set(0, 0, -0.01);
    this.turretGroup.add(this.cardMountGroup);
  }

  /**
   * Authentic CSM Underside Control Buttons: Magenta BGM Button, Silver Dialogue Button & Speaker Grille.
   */
  private buildUndersideCsmButtons() {
    const group = new THREE.Group();
    group.position.set(0, -1.06, -0.1);

    const bgmBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.08, 16),
      new THREE.MeshStandardMaterial({
        color: '#e60064',
        emissive: '#5a0026',
        roughness: 0.3,
        metalness: 0.3
      })
    );
    bgmBtn.position.set(-0.44, -0.02, 0);
    bgmBtn.userData = { interactType: 'CSM_BGM' };
    group.add(bgmBtn);
    this.interactiveMeshes.push(bgmBtn);

    const voiceBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 0.08, 16),
      new THREE.MeshStandardMaterial({
        color: '#cbd5e1',
        roughness: 0.24,
        metalness: 0.85
      })
    );
    voiceBtn.position.set(0.44, -0.02, 0);
    voiceBtn.userData = { interactType: 'CSM_VOICE' };
    group.add(voiceBtn);
    this.interactiveMeshes.push(voiceBtn);

    const slitMat = new THREE.MeshBasicMaterial({ color: '#050508' });
    for (let i = -2; i <= 2; i++) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.24), slitMat);
      slit.position.set(i * 0.09, -0.02, 0);
      group.add(slit);
    }

    this.beltBaseGroup.add(group);
  }

  /**
   * TV-Accurate K-Touch Side-Holster Mounting!
   * When K-Touch is mounted onto the front center belt dock, ONLY the detached bare center
   * Decadriver core buckle (without the side wing handles or rail base) clips onto the right-hip holder!
   */
  public setBuckleHolstered(holstered: boolean) {
    this.rightSideHolster.visible = holstered;
    this.beltBaseGroup.visible = !holstered;
    if (holstered) {
      this.setOpenAmount(0);
      this.buckleGroup.position.set(2.96, -0.02, -1.56);
      this.buckleGroup.rotation.set(0, 1.18, 0);
      this.buckleGroup.scale.setScalar(0.64);
    } else {
      this.buckleGroup.position.set(0, 0, 0);
      this.buckleGroup.rotation.set(0, 0, 0);
      this.buckleGroup.scale.setScalar(1);
    }
  }

  /**
   * Switch cleanly between Classic 2009 White Decadriver (9 Heisei Crest Dial)
   * and 2019 Neo Magenta Decadriver (20 Heisei Crest Dial)!
   */
  public setEdition(edition: DriverEdition) {
    this.edition = edition;
    this.faceplateMat.map = getCenterFaceplateTexture(edition);
    this.faceplateMat.needsUpdate = true;
    this.bezelEmblemMat.map = getBezelEmblemRingTexture(edition);
    this.bezelEmblemMat.needsUpdate = true;
    this.lensCrestMat.map = getCrestLensTexture(this.currentCard, edition);
    this.lensCrestMat.needsUpdate = true;

    const classicRgb = ['#22c55e', '#ef4444', '#3b82f6'];

    if (edition === 'CLASSIC') {
      // Classic 2009 White Decadriver: Pearl White shell + Satin Silver wings + Pearl-White RGB buttons + Ruby lens!
      this.armorShellMat.color.set('#cfd5df');
      this.armorShellMat.metalness = 0.08;
      this.armorShellMat.roughness = 0.36;
      this.faceplateMat.color.set('#d2d8e2');
      this.faceplateMat.metalness = 0.03;
      this.faceplateMat.roughness = 0.48;
      this.faceplateMat.clearcoat = 0.1;

      this.wingFrameMat.color.set('#cbd2dd');
      this.wingFrameMat.metalness = 0.82;
      this.wingFrameMat.roughness = 0.25;

      this.buttonDomeMat.color.set('#e9eef6');
      this.buttonDomeMat.roughness = 0.14;

      this.rubyRimMat.color.set('#9e0e1e');
      this.rubyRimMat.emissive.set('#42040c');
      this.lensDomeMat.color.set('#8e0c1d');
      this.lensDomeMat.opacity = 0.34;

      this.sidePodLeds.forEach((mat, idx) => {
        const col = classicRgb[idx % 3];
        mat.color.set(col);
        mat.emissive.set(col);
      });
    } else {
      // Neo 2019 Magenta Decadriver: Vibrant Magenta shell + Glossy Jet-Black wings + Dark Smoked Magenta-Ring buttons + Magenta-Rim Smoked lens!
      this.armorShellMat.color.set('#d61466');
      this.armorShellMat.metalness = 0.28;
      this.armorShellMat.roughness = 0.28;
      this.faceplateMat.color.set('#ffffff');
      this.faceplateMat.metalness = 0.16;
      this.faceplateMat.roughness = 0.32;
      this.faceplateMat.clearcoat = 0.38;

      this.wingFrameMat.color.set('#14151b');
      this.wingFrameMat.metalness = 0.28;
      this.wingFrameMat.roughness = 0.32;

      this.buttonDomeMat.color.set('#22242c');
      this.buttonDomeMat.roughness = 0.22;

      this.rubyRimMat.color.set('#b82864');
      this.rubyRimMat.emissive.set('#5a0f32');
      this.lensDomeMat.color.set('#221c24');
      this.lensDomeMat.opacity = 0.24;

      this.sidePodLeds.forEach((mat) => {
        mat.color.set('#e05a98');
        mat.emissive.set('#d63384');
      });
    }

    // Keep cached original opacity in sync for lensDomeMat across Classic (0.34) <-> Neo (0.24)
    if (this.materialDefaults.has(this.lensDomeMat)) {
      this.materialDefaults.set(this.lensDomeMat, {
        transparent: true,
        opacity: this.lensDomeMat.opacity,
        depthWrite: false
      });
      if (this.dimensionFade < 0.995) {
        this.lensDomeMat.opacity *= this.dimensionFade;
      }
    }
  }

  public getEdition(): DriverEdition {
    return this.edition;
  }

  public setOpenAmount(amount: number) {
    this.openAmount = THREE.MathUtils.clamp(amount, 0, 1);
    const travel = this.openAmount * DecadriverModel.HANDLE_TRAVEL;

    this.leftHandleGroup.position.x = -travel;
    this.rightHandleGroup.position.x = travel;

    // Mechanical rack-and-pinion linkage: entire central card-reader buckle rotates 90° CLOCKWISE
    // as handles slide outward (12:00 green O-Signal -> 3:00 right; 9:00 card slot -> 12:00 top)!
    const rotT = THREE.MathUtils.smoothstep(this.openAmount, 0.14, 0.92);
    this.turretGroup.rotation.z = -rotT * (Math.PI / 2);
  }

  public getOpenAmount(): number {
    return this.openAmount;
  }

  public setHoverSide(side: 'LEFT' | 'RIGHT' | 'SLOT' | null) {
    this.hoverSide = side;
  }

  public setCardVisual(card: RiderCard | null) {
    this.currentCard = card;
    this.lensCrestMat.map = getCrestLensTexture(card, this.edition);
    this.lensCrestMat.needsUpdate = true;
    if (card) {
      this.activeColor.set(card.glowColor);
      this.secondaryColor.set(card.primaryColor);
    } else {
      this.activeColor.set('#ff1f7a');
      this.secondaryColor.set('#ffffff');
    }
  }

  public setLedMode(mode: LedMode) {
    this.ledMode = mode;
    if (mode === 'HENSHIN' || mode === 'FINAL_ATTACK') {
      this.henshinTimer = 0;
    }
  }

  public triggerScanFlash() {
    this.scanFlash = 1.0;
  }

  /**
   * Toggles optical camouflage translucency for ATTACK RIDE: INVISIBLE!
   */
  public setInvisibleMode(active: boolean) {
    this.invisibleActive = active;
  }

  public getDimensionFade(): number {
    return this.dimensionFade;
  }

  /**
   * Smoothly fades the entire Decadriver into/out of the Dimension Wall mist (0 = hidden, 1 = fully solid).
   * Preserves every material's original transparency settings and cleanly restores them at 1.
   */
  public setDimensionFade(alpha: number) {
    const clamped = THREE.MathUtils.clamp(alpha, 0, 1);
    if (Math.abs(clamped - this.dimensionFade) < 0.001) return;
    this.dimensionFade = clamped;

    if (clamped <= 0.005) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;

    const fullySolid = clamped >= 0.995;
    this.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        // Skip purely hover/scan helper materials driven dynamically in update()
        if (
          mat === this.leftHoverGlowMat ||
          mat === this.rightHoverGlowMat ||
          mat === this.slotGuideGlowMat ||
          mat === this.scannerBeamMat
        ) {
          continue;
        }
        let orig = this.materialDefaults.get(mat);
        if (!orig) {
          orig = {
            transparent: mat.transparent,
            opacity: mat.opacity,
            depthWrite: mat.depthWrite
          };
          this.materialDefaults.set(mat, orig);
        }

        if (fullySolid) {
          if (mat.transparent !== orig.transparent) {
            mat.transparent = orig.transparent;
            mat.needsUpdate = true;
          }
          mat.opacity = orig.opacity;
          mat.depthWrite = orig.depthWrite;
        } else {
          if (!mat.transparent) {
            mat.transparent = true;
            mat.needsUpdate = true;
          }
          mat.opacity = orig.opacity * clamped;
          mat.depthWrite = clamped > 0.65 ? orig.depthWrite : false;
        }
      }
    });
  }

  public update(dt: number, elapsed: number) {
    this.henshinTimer += dt;

    // 0. Smooth Optical Camouflage Cloak transition (ATTACK RIDE: INVISIBLE)
    const cloakTarget = this.invisibleActive ? 1 : 0;
    if (
      this.dimensionFade >= 0.99 &&
      (Math.abs(this.cloakBlend - cloakTarget) > 0.002 || this.cloakBlend > 0.002)
    ) {
      this.cloakBlend = THREE.MathUtils.lerp(this.cloakBlend, cloakTarget, 1 - Math.exp(-7 * dt));
      if (this.cloakBlend < 0.005 && !this.invisibleActive) {
        this.cloakBlend = 0;
      }
      const shimmer = this.cloakBlend > 0 ? Math.sin(elapsed * 18) * 0.04 * this.cloakBlend : 0;
      const bodyOpacity = THREE.MathUtils.clamp(1 - this.cloakBlend * 0.78 + shimmer, 0.16, 1);
      const isTranslucent = this.cloakBlend > 0.01;

      const cloakMats = [
        this.armorShellMat,
        this.faceplateMat,
        this.wingFrameMat,
        this.buttonDomeMat,
        this.bezelEmblemMat,
        this.handleGripMat
      ];
      for (const m of cloakMats) {
        if (m.transparent !== isTranslucent) {
          m.transparent = isTranslucent;
          m.needsUpdate = true;
        }
        m.opacity = bodyOpacity;
      }
    }

    // 1. Hover glow
    this.leftHoverGlowMat.opacity = THREE.MathUtils.lerp(
      this.leftHoverGlowMat.opacity,
      this.hoverSide === 'LEFT' ? 0.72 : 0,
      dt * 12
    );
    this.rightHoverGlowMat.opacity = THREE.MathUtils.lerp(
      this.rightHoverGlowMat.opacity,
      this.hoverSide === 'RIGHT' ? 0.72 : 0,
      dt * 12
    );

    // 2. Top Emerald Green O-Signal subtle living pulse (deep translucent emerald glass in IDLE!)
    const greenBoost =
      this.ledMode === 'SCANNING' || this.ledMode === 'HENSHIN' || this.ledMode === 'FINAL_ATTACK'
        ? 2.0 + Math.sin(elapsed * 22) * 0.65
        : 0.18 + Math.sin(elapsed * 2.4) * 0.06;
    this.greenSignalMat.emissiveIntensity = greenBoost;

    // 3. Slot guide glow when open
    const slotGlowTarget =
      this.openAmount > 0.85 && (this.ledMode === 'OPEN_READY' || this.hoverSide === 'SLOT')
        ? 0.55 + Math.sin(elapsed * 6) * 0.35
        : 0;
    this.slotGuideGlowMat.opacity = THREE.MathUtils.lerp(
      this.slotGuideGlowMat.opacity,
      slotGlowTarget,
      dt * 10
    );

    // 4. Optical barcode laser beam decay
    if (this.scanFlash > 0) {
      this.scanFlash = Math.max(0, this.scanFlash - dt * 2.2);
      this.scannerBeamMat.opacity = this.scanFlash * (0.65 + Math.sin(elapsed * 55) * 0.35);
      this.scannerBeamMat.color.copy(this.activeColor);
    } else {
      this.scannerBeamMat.opacity = 0;
    }

    // 5. Left & Right horizontal black-band circular indicator pods
    for (let i = 0; i < this.sidePodLeds.length; i++) {
      const pod = this.sidePodLeds[i];
      if (this.ledMode === 'HENSHIN' || this.ledMode === 'FINAL_ATTACK') {
        pod.emissiveIntensity = 1.4 + Math.sin(elapsed * 24 + i * 1.1) * 0.9;
      } else if (this.ledMode === 'STANDBY') {
        pod.emissiveIntensity = 0.6 + Math.pow(Math.sin(elapsed * 7.2 + i) * 0.5 + 0.5, 2) * 1.4;
      } else if (this.ledMode === 'TRANSFORMED') {
        pod.emissiveIntensity = 1.15;
      } else {
        pod.emissiveIntensity = 0.22 + Math.sin(elapsed * 2.0 + i * 0.8) * 0.08;
      }
    }

    // 6. Perimeter 10 Micro-LEDs (balanced intensity so Rider Crests remain crystal clear!)
    const count = this.perimeterLeds.length;
    let coreIntensity = 0.55;
    const rainbowColor = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const mat = this.perimeterLeds[i];
      let intensity = 0.15;

      switch (this.ledMode) {
        case 'OFF':
          intensity = 0.05;
          mat.emissive.set('#222222');
          break;
        case 'IDLE': {
          intensity = 0.06;
          mat.emissive.set('#6e0a18');
          coreIntensity = 0.28 + Math.sin(elapsed * 2.0) * 0.06;
          break;
        }
        case 'OPEN_READY': {
          const idx = Math.floor(elapsed * 12) % count;
          const dist = Math.min(Math.abs(i - idx), count - Math.abs(i - idx));
          intensity = dist === 0 ? 2.2 : dist === 1 ? 0.95 : 0.2;
          mat.emissive.set(dist <= 1 ? '#22d3ee' : '#ff1f7a');
          coreIntensity = 0.75;
          break;
        }
        case 'SCANNING': {
          intensity = Math.sin(elapsed * 45 + i * 1.3) > 0 ? 2.6 : 0.35;
          mat.emissive.copy(this.activeColor);
          coreIntensity = 1.6;
          break;
        }
        case 'STANDBY': {
          const beat = Math.pow(Math.sin(elapsed * 7.2) * 0.5 + 0.5, 2.5);
          const pair = i % 2 === 0 ? beat : 1 - beat;
          intensity = 0.3 + pair * 2.0;
          mat.emissive.copy(i % 2 === 0 ? this.activeColor : this.secondaryColor);
          coreIntensity = 0.85 + beat * 0.95;
          break;
        }
        case 'HENSHIN': {
          if (this.henshinTimer < 1.3) {
            rainbowColor.setHSL(((i / count) + elapsed * 1.8) % 1, 1.0, 0.52);
            mat.emissive.copy(rainbowColor);
            intensity = 2.2 + Math.sin(elapsed * 30 + i) * 0.6;
            coreIntensity = 2.1;
          } else {
            const pulse = Math.sin(elapsed * 16) * 0.5 + 0.5;
            mat.emissive.copy(this.activeColor);
            intensity = 1.4 + pulse * 1.5;
            coreIntensity = 1.7 + pulse * 0.9;
          }
          break;
        }
        case 'TRANSFORMED': {
          const shimmer = Math.sin(elapsed * 4.5 - i * 0.65) * 0.5 + 0.5;
          mat.emissive.copy(this.activeColor);
          intensity = 1.1 + shimmer * 0.85;
          coreIntensity = 1.35 + Math.sin(elapsed * 3.2) * 0.22;
          break;
        }
        case 'FINAL_ATTACK': {
          const fast = Math.sin(elapsed * 32 - i * 0.9) * 0.5 + 0.5;
          mat.emissive.set(i % 2 === 0 ? '#ff006e' : '#facc15');
          intensity = 1.4 + fast * 2.2;
          coreIntensity = 2.3 + fast * 1.0;
          break;
        }
      }

      mat.emissiveIntensity = intensity;
    }

    this.lensCoreLight.color.copy(this.activeColor);
    this.lensCoreLight.intensity = coreIntensity * this.dimensionFade;
    const brightness =
      this.ledMode === 'TRANSFORMED' ||
      this.ledMode === 'HENSHIN' ||
      this.ledMode === 'FINAL_ATTACK'
        ? 1.0
        : this.ledMode === 'STANDBY'
          ? 0.92
          : 0.86;
    this.lensCrestMat.color.setScalar(brightness);
  }
}
