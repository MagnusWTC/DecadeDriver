import * as THREE from 'three';
import { KTouchVariant } from '../types/rider';
import { KTOUCH_KEYSETS, KTouchKeySpec } from '../data/ktouch';

const COMPLETE_CARD_1_URL = `${import.meta.env.BASE_URL}cards/decade_complete_card_png.webp`;
const COMPLETE_CARD_21_URL = `${import.meta.env.BASE_URL}cards/decade_complete_21_card_png.webp`;

/**
 * 1:1 Collector-Grade PBR Bandai CSM K-Touch (2009) & K-Touch 21 (2021) 3D Model.
 * Calibrated to the EXACT same PBR material palette, clearcoat reflections, beveled ExtrudeGeometry
 * sculpting, and Bloom-safe luminance ceilings as `DecadriverModel.ts`:
 * - Smooth beveled curved ExtrudeGeometry horizontal flank ribs with recessed dark shadow channels
 * - Piano-Black & Metallic Neo-Magenta (K-Touch 1) vs Satin Pearl-White & Metallic Magenta (K-Touch 21)
 * - Dedicated dual CanvasTextures (PBR Albedo + Selective Emissive Mask) so dark plastic & printed
 *   graphics receive genuine 3D studio lighting/reflections while ONLY active LEDs & crests glow!
 * - Zero Z-fighting via strictly separated Z planes and single-surface clearcoat display faces.
 */
export class KTouchModel {
  public readonly root = new THREE.Group();
  public readonly bodyGroup = new THREE.Group();
  public readonly interactiveMeshes: THREE.Object3D[] = [];

  private variant: KTouchVariant = 'KTOUCH';
  private transformed = false;
  private litKeys = new Set<string>();
  private activeSummonKeyId: string | null = null;
  private hoveredKeyId: string | null = null;
  private pulseKeyId: string | null = null;
  private pulseAge = 1;
  private pressTilt = 0;

  // Calibrated CSM PBR Materials (Bloom-safe, matched directly to DecadriverModel!)
  private flankRibMat!: THREE.MeshPhysicalMaterial;
  private magentaRibMat!: THREE.MeshPhysicalMaterial;
  private topCapMat!: THREE.MeshPhysicalMaterial;
  private sideTabMat!: THREE.MeshPhysicalMaterial;
  private trimSilverMat!: THREE.MeshStandardMaterial;
  private coreBlackMat!: THREE.MeshStandardMaterial;
  private recessGrooveMat!: THREE.MeshStandardMaterial;
  private emeraldLedMat!: THREE.MeshPhysicalMaterial;

  // Variant-specific front face groups
  private topClearLoop!: THREE.Mesh;
  private k1FaceGroup = new THREE.Group();
  private k21FaceGroup = new THREE.Group();
  private k1ScreenMesh!: THREE.Mesh;
  private k21ScreenMesh!: THREE.Mesh;
  private k1ScreenMat!: THREE.MeshPhysicalMaterial;
  private k21ScreenMat!: THREE.MeshPhysicalMaterial;
  private screenGlowLight!: THREE.PointLight;

  // Dual Albedo + Selective Emissive Canvases (PBR faceplate stays dark & glossy; ONLY LEDs glow!)
  private k1Canvas!: HTMLCanvasElement;
  private k1Ctx!: CanvasRenderingContext2D;
  private k1Tex!: THREE.CanvasTexture;
  private k1EmissiveCanvas!: HTMLCanvasElement;
  private k1EmissiveCtx!: CanvasRenderingContext2D;
  private k1EmissiveTex!: THREE.CanvasTexture;

  private k21Canvas!: HTMLCanvasElement;
  private k21Ctx!: CanvasRenderingContext2D;
  private k21Tex!: THREE.CanvasTexture;
  private k21EmissiveCanvas!: HTMLCanvasElement;
  private k21EmissiveCtx!: CanvasRenderingContext2D;
  private k21EmissiveTex!: THREE.CanvasTexture;

  private screenDirty = true;

  // Official real card images
  private card1Img: HTMLImageElement | null = null;
  private card1Loaded = false;
  private card21Img: HTMLImageElement | null = null;
  private card21Loaded = false;

  // Dimension Wall smooth fade & mount state (strictly unified with DecadriverModel!)
  private mounted = false;
  private dimensionFade = 1;
  private materialDefaults = new WeakMap<
    THREE.Material,
    { transparent: boolean; opacity: number; depthWrite: boolean }
  >();

  constructor() {
    this.loadCardImages();
    this.initCanvases();
    this.buildMaterials();
    this.buildRearBeltDock();
    this.buildSculptedBarrelChassis();
    this.buildKTouch1FrontFace();
    this.buildKTouch21FrontFace();

    this.root.add(this.bodyGroup);
    this.setVariant('KTOUCH');
  }

  private loadCardImages() {
    const img1 = new Image();
    img1.crossOrigin = 'anonymous';
    img1.onload = () => {
      this.card1Img = img1;
      this.card1Loaded = true;
      this.screenDirty = true;
    };
    img1.src = COMPLETE_CARD_1_URL;

    const img21 = new Image();
    img21.crossOrigin = 'anonymous';
    img21.onload = () => {
      this.card21Img = img21;
      this.card21Loaded = true;
      this.screenDirty = true;
    };
    img21.src = COMPLETE_CARD_21_URL;
  }

  private initCanvases() {
    const makePair = (w: number, h: number) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;

      const ec = document.createElement('canvas');
      ec.width = w;
      ec.height = h;
      const etex = new THREE.CanvasTexture(ec);
      etex.colorSpace = THREE.SRGBColorSpace;
      etex.anisotropy = 8;

      return { c, ctx: c.getContext('2d')!, tex, ec, ectx: ec.getContext('2d')!, etex };
    };

    const p1 = makePair(1024, 704);
    this.k1Canvas = p1.c;
    this.k1Ctx = p1.ctx;
    this.k1Tex = p1.tex;
    this.k1EmissiveCanvas = p1.ec;
    this.k1EmissiveCtx = p1.ectx;
    this.k1EmissiveTex = p1.etex;

    const p21 = makePair(1024, 820);
    this.k21Canvas = p21.c;
    this.k21Ctx = p21.ctx;
    this.k21Tex = p21.tex;
    this.k21EmissiveCanvas = p21.ec;
    this.k21EmissiveCtx = p21.ectx;
    this.k21EmissiveTex = p21.etex;
  }

  private buildMaterials() {
    // Alternating main ribs: Piano-Black ABS (K-Touch 1) vs Bloom-safe Pearl-White ABS (K-Touch 21)
    this.flankRibMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#13151b'),
      metalness: 0.16,
      roughness: 0.24,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14
    });

    // Rich Metallic Bandai CSM Neo-Magenta ABS (exact tone matched to DecadriverModel NEO!)
    this.magentaRibMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#c81460'),
      metalness: 0.26,
      roughness: 0.29,
      clearcoat: 0.62,
      clearcoatRoughness: 0.18
    });

    // Top crown molding: Piano-Black (K-Touch 1) vs CSM Magenta (K-Touch 21)
    this.topCapMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#14161d'),
      metalness: 0.2,
      roughness: 0.28,
      clearcoat: 0.72,
      clearcoatRoughness: 0.16
    });

    // Right protruding lock tabs
    this.sideTabMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#13151c'),
      metalness: 0.22,
      roughness: 0.28,
      clearcoat: 0.7
    });

    // Brushed satin silver trim (matched directly to DecadriverModel satinSilverMat!)
    this.trimSilverMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#b8c1cf'),
      metalness: 0.82,
      roughness: 0.26
    });

    // Deep matte-black molded chassis core
    this.coreBlackMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#0c0d12'),
      metalness: 0.14,
      roughness: 0.54
    });

    // Ultra-deep recessed shadow groove backing between sculpted ribs
    this.recessGrooveMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#050609'),
      metalness: 0.05,
      roughness: 0.88
    });

    // Deep jewel-like translucent Emerald-Green 3:00 LED (matched to Decadriver O-Signal!)
    this.emeraldLedMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c9e5b'),
      emissive: new THREE.Color('#0fa860'),
      emissiveIntensity: 0.48,
      metalness: 0.08,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06
    });

    // K-Touch 1 Seated Laminated Card Surface (real physical specular clearcoat + selective LED under-glow!)
    this.k1ScreenMat = new THREE.MeshPhysicalMaterial({
      map: this.k1Tex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: this.k1EmissiveTex,
      emissiveIntensity: 1.15,
      metalness: 0.18,
      roughness: 0.26,
      clearcoat: 0.82,
      clearcoatRoughness: 0.14
    });

    // K-Touch 21 Curved Glossy Black "21" Faceplate (true PBR plastic lighting + selective golden LED glow!)
    this.k21ScreenMat = new THREE.MeshPhysicalMaterial({
      map: this.k21Tex,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: this.k21EmissiveTex,
      emissiveIntensity: 1.15,
      metalness: 0.16,
      roughness: 0.28,
      clearcoat: 0.78,
      clearcoatRoughness: 0.15,
      transparent: true,
      alphaTest: 0.02
    });
  }

  /**
   * Helper: Creates a sleek rounded-end beveled ExtrudeGeometry bar for injection-molded CSM ribs!
   * Gives smooth specular edge-catches along top/bottom/side bevels instead of sharp blocky BoxGeometry.
   */
  private createBeveledRibGeo(
    xMin: number,
    xMax: number,
    yCenter: number,
    height: number,
    depth: number,
    curveSide: 'LEFT' | 'RIGHT' | 'BOTH'
  ): THREE.ExtrudeGeometry {
    const h2 = height * 0.5;
    const r = Math.min(h2 * 0.65, 0.042);
    const shape = new THREE.Shape();

    const rLeft = curveSide === 'LEFT' || curveSide === 'BOTH' ? r : 0.012;
    const rRight = curveSide === 'RIGHT' || curveSide === 'BOTH' ? r : 0.012;

    shape.moveTo(xMin + rLeft, yCenter - h2);
    shape.lineTo(xMax - rRight, yCenter - h2);
    shape.quadraticCurveTo(xMax, yCenter - h2, xMax, yCenter - h2 + rRight);
    shape.lineTo(xMax, yCenter + h2 - rRight);
    shape.quadraticCurveTo(xMax, yCenter + h2, xMax - rRight, yCenter + h2);
    shape.lineTo(xMin + rLeft, yCenter + h2);
    shape.quadraticCurveTo(xMin, yCenter + h2, xMin, yCenter + h2 - rLeft);
    shape.lineTo(xMin, yCenter - h2 + rLeft);
    shape.quadraticCurveTo(xMin, yCenter - h2, xMin + rLeft, yCenter - h2);
    shape.closePath();

    return new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.026,
      bevelSize: 0.02,
      bevelSegments: 4
    });
  }

  /**
   * Sculpted Rear Belt Mounting Cradle locking onto the front center of the curved waist belt.
   */
  private buildRearBeltDock() {
    const gunmetalMat = new THREE.MeshStandardMaterial({
      color: '#1b1e27',
      metalness: 0.62,
      roughness: 0.38
    });
    const backDock = new THREE.Mesh(
      this.createBeveledRibGeo(-1.26, 1.26, 0, 0.92, 0.24, 'BOTH'),
      gunmetalMat
    );
    backDock.position.set(0, 0, -0.32);
    backDock.castShadow = true;
    backDock.receiveShadow = true;
    this.bodyGroup.add(backDock);
  }

  /**
   * 1:1 Sculpted Bandai CSM K-Touch Barrel Body matched directly to Photos 1 & 2:
   * - Curved tapered barrel core with deep matte-black shadow channels between ribs
   * - Smooth beveled ExtrudeGeometry horizontal ribs (following continuous elliptical barrel curve!)
   * - Sculpted left thumb-pull U-notch + right twin beveled lock tabs + 3:00 recessed emerald LED & vent slits
   */
  private buildSculptedBarrelChassis() {
    // 1. Continuous curved-barrel inner chassis core (ends at z = +0.20)
    const barrelShape = new THREE.Shape();
    barrelShape.moveTo(-1.14, -0.84);
    barrelShape.lineTo(1.14, -0.84);
    barrelShape.quadraticCurveTo(1.52, 0, 1.14, 0.84);
    barrelShape.lineTo(-1.14, 0.84);
    barrelShape.quadraticCurveTo(-1.52, 0, -1.14, -0.84);
    barrelShape.closePath();

    const barrelGeo = new THREE.ExtrudeGeometry(barrelShape, {
      depth: 0.22,
      bevelEnabled: true,
      bevelThickness: 0.032,
      bevelSize: 0.03,
      bevelSegments: 4
    });
    const barrelCore = new THREE.Mesh(barrelGeo, this.recessGrooveMat);
    barrelCore.position.set(0, 0, -0.06);
    barrelCore.castShadow = true;
    barrelCore.receiveShadow = true;
    this.bodyGroup.add(barrelCore);

    // 2. Sculpted Beveled Top & Bottom Crown Caps + Brushed Silver Trim Strips
    const topCap = new THREE.Mesh(
      this.createBeveledRibGeo(-1.14, 1.14, 0.86, 0.1, 0.22, 'BOTH'),
      this.topCapMat
    );
    topCap.position.set(0, 0, -0.02);
    topCap.castShadow = true;
    this.bodyGroup.add(topCap);

    const topSilver = new THREE.Mesh(
      this.createBeveledRibGeo(-1.08, 1.08, 0.8, 0.028, 0.22, 'BOTH'),
      this.trimSilverMat
    );
    topSilver.position.set(0, 0, 0.01);
    this.bodyGroup.add(topSilver);

    const botCap = new THREE.Mesh(
      this.createBeveledRibGeo(-1.12, 1.12, -0.86, 0.095, 0.22, 'BOTH'),
      this.flankRibMat
    );
    botCap.position.set(0, 0, -0.02);
    this.bodyGroup.add(botCap);

    const botSilver = new THREE.Mesh(
      this.createBeveledRibGeo(-1.05, 1.05, -0.91, 0.024, 0.2, 'BOTH'),
      this.trimSilverMat
    );
    botSilver.position.set(0, 0, -0.01);
    this.bodyGroup.add(botSilver);

    // Top frosted-clear molded acrylic hanger clip (12:00 on K-Touch 1!)
    const clearAcrylicMat = new THREE.MeshPhysicalMaterial({
      color: '#cfd6e0',
      roughness: 0.18,
      metalness: 0.06,
      transparent: true,
      opacity: 0.42,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06
    });
    const loopGeo = this.createBeveledRibGeo(-0.2, 0.2, 0.96, 0.14, 0.09, 'BOTH');
    this.topClearLoop = new THREE.Mesh(loopGeo, clearAcrylicMat);
    this.topClearLoop.position.set(0.04, 0, 0.0);
    this.bodyGroup.add(this.topClearLoop);

    // 3. Smoothly Tapered Beveled Horizontal Flank Ribs (exact continuous barrel curve!)
    const ribRows: Array<{
      y: number;
      h: number;
      isMagenta: boolean;
      outerX: number;
      isCenterBand?: boolean;
    }> = [
      { y: 0.72, h: 0.102, isMagenta: false, outerX: 1.29 },
      { y: 0.56, h: 0.096, isMagenta: true, outerX: 1.39 },
      { y: 0.40, h: 0.104, isMagenta: false, outerX: 1.47 },
      { y: 0.24, h: 0.096, isMagenta: true, outerX: 1.52 },
      { y: 0.0, h: 0.225, isMagenta: false, outerX: 1.54, isCenterBand: true },
      { y: -0.24, h: 0.096, isMagenta: true, outerX: 1.52 },
      { y: -0.40, h: 0.104, isMagenta: false, outerX: 1.47 },
      { y: -0.56, h: 0.096, isMagenta: true, outerX: 1.39 },
      { y: -0.72, h: 0.102, isMagenta: false, outerX: 1.29 }
    ];

    for (const r of ribRows) {
      const mat = r.isMagenta ? this.magentaRibMat : this.flankRibMat;

      // Left Flank Beveled Rib (recessed at center to sculpt the iconic thumb-pull U-notch!)
      const leftInner = r.isCenterBand ? -0.94 : -0.82;
      const leftOuter = r.isCenterBand ? -1.26 : -r.outerX;
      const leftGeo = this.createBeveledRibGeo(
        leftOuter,
        leftInner,
        r.y,
        r.h,
        r.isCenterBand ? 0.16 : 0.22,
        'LEFT'
      );
      const leftMesh = new THREE.Mesh(leftGeo, r.isCenterBand ? this.coreBlackMat : mat);
      leftMesh.position.set(0, 0, 0.01);
      leftMesh.castShadow = true;
      leftMesh.receiveShadow = true;
      this.bodyGroup.add(leftMesh);

      // Right Flank Beveled Rib
      const rightInner = 0.82;
      const rightGeo = this.createBeveledRibGeo(rightInner, r.outerX, r.y, r.h, 0.22, 'RIGHT');
      const rightMesh = new THREE.Mesh(rightGeo, mat);
      rightMesh.position.set(0, 0, 0.01);
      rightMesh.castShadow = true;
      rightMesh.receiveShadow = true;
      this.bodyGroup.add(rightMesh);
    }

    // 4. Right-Side Twin Protruding Beveled Mechanical Lock Tabs (exact Photos 1 & 2!)
    for (const ty of [0.24, -0.38]) {
      const tabGeo = this.createBeveledRibGeo(1.44, 1.74, ty, 0.105, 0.14, 'RIGHT');
      const tab = new THREE.Mesh(tabGeo, this.sideTabMat);
      tab.position.set(0, 0, 0.02);
      tab.castShadow = true;
      this.bodyGroup.add(tab);
    }

    // 5. Right-Side 3:00 Recessed Emerald-Green Indicator LED + Molded Black Housing + Twin Micro Vent Slits
    const ledFrameGeo = this.createBeveledRibGeo(1.06, 1.4, 0, 0.16, 0.04, 'BOTH');
    const ledFrame = new THREE.Mesh(ledFrameGeo, this.recessGrooveMat);
    ledFrame.position.set(0, 0, 0.235);
    this.bodyGroup.add(ledFrame);

    const ledJewelGeo = this.createBeveledRibGeo(1.14, 1.34, 0, 0.072, 0.036, 'BOTH');
    const ledJewel = new THREE.Mesh(ledJewelGeo, this.emeraldLedMat);
    ledJewel.position.set(0, 0, 0.262);
    this.bodyGroup.add(ledJewel);

    // Subtle micro vent slits immediately left of the 3:00 emerald LED (visible on Photo 1!)
    for (const vy of [-0.045, 0.045]) {
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.03), this.trimSilverMat);
      slit.position.set(1.02, vy, 0.26);
      this.bodyGroup.add(slit);
    }

    // Subtle left thumb-pull U-notch sculpted bezel
    const notchBezel = new THREE.Mesh(
      this.createBeveledRibGeo(-1.34, -1.04, 0, 0.24, 0.05, 'BOTH'),
      this.recessGrooveMat
    );
    notchBezel.position.set(0, 0, 0.19);
    this.bodyGroup.add(notchBezel);

    // Core PointLight for soft responsive touch illumination
    this.screenGlowLight = new THREE.PointLight('#ff1f7a', 0.45, 5.0, 1.8);
    this.screenGlowLight.position.set(0, 0, 1.35);
    this.bodyGroup.add(this.screenGlowLight);
  }

  /**
   * K-Touch 1 (2009) Front Face Assembly (matched to Photo 1):
   * - Molded matte-black center housing + 3D recessed card rim frame
   * - Upper 4-icon white LCD status strip (`||||▶  [DCD]  🔊  🔋`) cleanly proud at z = 0.285
   * - Real seated `decade_complete_card_png.webp` laminated touch card cleanly at z = 0.305
   */
  private buildKTouch1FrontFace() {
    // Center matte-black housing (front face strictly at z = 0.26)
    const housingGeo = this.createBeveledRibGeo(-0.96, 0.96, -0.02, 1.52, 0.12, 'BOTH');
    const centerBlock = new THREE.Mesh(housingGeo, this.coreBlackMat);
    centerBlock.position.set(0, 0, 0.115);
    this.k1FaceGroup.add(centerBlock);

    // Subtle 3D molded frame border hugging the seated Complete Card
    const cardFrameGeo = this.createBeveledRibGeo(-0.96, 0.96, -0.14, 1.33, 0.04, 'BOTH');
    const cardFrame = new THREE.Mesh(cardFrameGeo, this.recessGrooveMat);
    cardFrame.position.set(0, 0, 0.235);
    this.k1FaceGroup.add(cardFrame);

    // Upper 4-icon white LCD status bar (cleanly proud at z = 0.288)
    const statusCanvas = document.createElement('canvas');
    statusCanvas.width = 512;
    statusCanvas.height = 88;
    const sctx = statusCanvas.getContext('2d')!;
    sctx.fillStyle = '#090a0e';
    sctx.fillRect(0, 0, 512, 88);
    sctx.strokeStyle = 'rgba(203, 213, 225, 0.22)';
    sctx.lineWidth = 3;
    sctx.strokeRect(4, 4, 504, 80);

    // Icon 1: |||||▶
    sctx.fillStyle = '#dde3ec';
    for (let i = 0; i < 5; i++) sctx.fillRect(34 + i * 8, 28, 4, 32);
    sctx.beginPath();
    sctx.moveTo(78, 26);
    sctx.lineTo(108, 44);
    sctx.lineTo(78, 62);
    sctx.closePath();
    sctx.fill();

    // Icon 2: [DCD]
    sctx.fillRect(190, 26, 56, 36);
    sctx.fillStyle = '#090a0e';
    sctx.font = '900 22px Orbitron, sans-serif';
    sctx.textAlign = 'center';
    sctx.textBaseline = 'middle';
    sctx.fillText('DCD', 218, 45);

    // Icon 3: Speaker
    sctx.fillStyle = '#dde3ec';
    sctx.fillRect(326, 36, 12, 16);
    sctx.beginPath();
    sctx.moveTo(338, 36);
    sctx.lineTo(354, 24);
    sctx.lineTo(354, 64);
    sctx.lineTo(338, 52);
    sctx.closePath();
    sctx.fill();
    sctx.strokeStyle = '#dde3ec';
    sctx.lineWidth = 4;
    sctx.beginPath();
    sctx.moveTo(364, 30);
    sctx.lineTo(374, 24);
    sctx.moveTo(364, 44);
    sctx.lineTo(377, 44);
    sctx.moveTo(364, 58);
    sctx.lineTo(374, 64);
    sctx.stroke();

    // Icon 4: 5-Bar Battery
    sctx.strokeStyle = '#dde3ec';
    sctx.lineWidth = 3.5;
    sctx.strokeRect(436, 28, 52, 32);
    sctx.fillStyle = '#dde3ec';
    sctx.fillRect(430, 36, 6, 16);
    for (let i = 0; i < 5; i++) sctx.fillRect(442 + i * 9, 34, 6, 20);

    const statusTex = new THREE.CanvasTexture(statusCanvas);
    statusTex.colorSpace = THREE.SRGBColorSpace;
    const statusBar = new THREE.Mesh(
      new THREE.PlaneGeometry(1.42, 0.22),
      new THREE.MeshPhysicalMaterial({
        map: statusTex,
        roughness: 0.22,
        metalness: 0.1,
        clearcoat: 0.75
      })
    );
    statusBar.position.set(0, 0.61, 0.288);
    this.k1FaceGroup.add(statusBar);

    // Main Interactive Complete Card Display cleanly at z = 0.308 (ZERO Z-fighting!)
    this.k1ScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.88, 1.29), this.k1ScreenMat);
    this.k1ScreenMesh.position.set(0, -0.14, 0.308);
    this.k1ScreenMesh.userData = { interactType: 'KTOUCH_SCREEN' };
    this.k1FaceGroup.add(this.k1ScreenMesh);

    this.bodyGroup.add(this.k1FaceGroup);
  }

  /**
   * K-Touch 21 (2021) Front Face Assembly (matched pixel-for-pixel to Photo 2!):
   * - Sculpted 3D convex-sided beveled black faceplate body + single PBR clearcoat graphic plane at z = 0.308
   */
  private buildKTouch21FrontFace() {
    // 3D beveled convex-sided black faceplate housing behind the graphic face (front ends strictly at z = 0.275)
    const plateShape = new THREE.Shape();
    plateShape.moveTo(-0.78, -0.82);
    plateShape.lineTo(0.78, -0.82);
    plateShape.quadraticCurveTo(1.06, 0, 0.78, 0.82);
    plateShape.lineTo(-0.78, 0.82);
    plateShape.quadraticCurveTo(-1.06, 0, -0.78, -0.82);
    plateShape.closePath();

    const plateGeo = new THREE.ExtrudeGeometry(plateShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.028,
      bevelSize: 0.022,
      bevelSegments: 4
    });
    const plateMesh = new THREE.Mesh(plateGeo, this.coreBlackMat);
    plateMesh.position.set(0, 0, 0.125);
    plateMesh.castShadow = true;
    plateMesh.receiveShadow = true;
    this.k21FaceGroup.add(plateMesh);

    // Single crisp PBR clearcoat "21" graphic & interactive touch plane at z = 0.308 (ZERO Z-fighting!)
    this.k21ScreenMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.72), this.k21ScreenMat);
    this.k21ScreenMesh.position.set(0, 0.0, 0.308);
    this.k21ScreenMesh.userData = { interactType: 'KTOUCH_SCREEN' };
    this.k21FaceGroup.add(this.k21ScreenMesh);

    this.bodyGroup.add(this.k21FaceGroup);
  }

  // ==================== PUBLIC API ====================

  public setVariant(variant: KTouchVariant) {
    this.variant = variant;
    this.resetSelection();

    this.interactiveMeshes.length = 0;

    if (variant === 'KTOUCH') {
      // Photo 1: Piano-Black & Metallic Magenta alternating flanks + Black top cap & lock tabs!
      this.flankRibMat.color.set('#13151b');
      this.flankRibMat.metalness = 0.18;
      this.flankRibMat.roughness = 0.22;
      this.flankRibMat.clearcoat = 0.88;
      this.flankRibMat.clearcoatRoughness = 0.12;

      this.topCapMat.color.set('#14161d');
      this.sideTabMat.color.set('#13151c');
      this.topClearLoop.visible = true;

      this.k1FaceGroup.visible = true;
      this.k21FaceGroup.visible = false;
      this.interactiveMeshes.push(this.k1ScreenMesh);
    } else {
      // Photo 2: Bloom-safe Pearl-White ABS (matched to DecadriverModel!) & Metallic Magenta flanks!
      this.flankRibMat.color.set('#bdc4d0');
      this.flankRibMat.metalness = 0.12;
      this.flankRibMat.roughness = 0.36;
      this.flankRibMat.clearcoat = 0.56;
      this.flankRibMat.clearcoatRoughness = 0.22;

      this.topCapMat.color.set('#c81460');
      this.sideTabMat.color.set('#c81460');
      this.topClearLoop.visible = false;

      this.k1FaceGroup.visible = false;
      this.k21FaceGroup.visible = true;
      this.interactiveMeshes.push(this.k21ScreenMesh);
    }

    this.screenDirty = true;
  }

  public getVariant(): KTouchVariant {
    return this.variant;
  }

  public getKeys(): KTouchKeySpec[] {
    return KTOUCH_KEYSETS[this.variant];
  }

  public isTransformed(): boolean {
    return this.transformed;
  }

  public getLitCount(): number {
    let count = 0;
    for (const k of this.getKeys()) {
      if (k.kind === 'RIDER' && this.litKeys.has(k.id)) count++;
    }
    return count;
  }

  public resetSelection() {
    this.litKeys.clear();
    this.transformed = false;
    this.activeSummonKeyId = null;
    this.pulseKeyId = null;
    this.screenDirty = true;
  }

  public setCompleteActive() {
    this.litKeys.clear();
    for (const k of this.getKeys()) {
      if (k.kind === 'RIDER' || k.kind === 'FINAL') {
        this.litKeys.add(k.id);
      }
    }
    this.transformed = true;
    this.activeSummonKeyId = null;
    this.screenGlowLight.color.set(this.variant === 'KTOUCH_21' ? '#facc15' : '#ff1f7a');
    this.screenDirty = true;
  }

  public setHoveredKey(keyId: string | null) {
    if (this.hoveredKeyId === keyId) return;
    this.hoveredKeyId = keyId;
    this.screenDirty = true;
  }

  public hitTestUV(uv: THREE.Vector2): KTouchKeySpec | null {
    const u = uv.x;
    const v = 1 - uv.y;
    for (const key of this.getKeys()) {
      const r = key.rect;
      if (u >= r.x && u <= r.x + r.w && v >= r.y && v <= r.y + r.h) {
        return key;
      }
    }
    return null;
  }

  public markKeyPressed(key: KTouchKeySpec) {
    this.pressTilt = 1.0;
    this.pulseKeyId = key.id;
    this.pulseAge = 0;

    if (key.kind === 'CANCEL') {
      this.resetSelection();
      return;
    }

    if (key.kind === 'FINAL') {
      this.setCompleteActive();
    } else if (this.transformed) {
      this.activeSummonKeyId = key.id;
      this.screenGlowLight.color.set(key.color);
    } else {
      this.litKeys.add(key.id);
      this.screenGlowLight.color.set(key.color);
    }

    this.screenDirty = true;
  }

  public setMounted(mounted: boolean) {
    this.mounted = mounted;
    this.root.visible = this.mounted && this.dimensionFade > 0.005;
  }

  public isMounted(): boolean {
    return this.mounted;
  }

  public getDimensionFade(): number {
    return this.dimensionFade;
  }

  public setDimensionFade(alpha: number) {
    const clamped = THREE.MathUtils.clamp(alpha, 0, 1);
    this.dimensionFade = clamped;

    if (!this.mounted || clamped <= 0.005) {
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

  // ==================== SELECTIVE ALBEDO + EMISSIVE RENDERERS ====================

  /**
   * Renders LED highlights onto BOTH the Albedo canvas (subtle tint) and the dedicated
   * Emissive canvas (so ONLY active/hovered LEDs emit light — plastic faceplate stays pure PBR!).
   */
  private drawSelectiveLedOverlays(
    albedoCtx: CanvasRenderingContext2D,
    emissiveCtx: CanvasRenderingContext2D,
    W: number,
    H: number
  ) {
    for (const key of this.getKeys()) {
      const rx = key.rect.x * W;
      const ry = key.rect.y * H;
      const rw = key.rect.w * W;
      const rh = key.rect.h * H;
      const cx = rx + rw / 2;
      const cy = ry + rh / 2;

      const isLit = this.litKeys.has(key.id);
      const isHovered = this.hoveredKeyId === key.id;
      const isSummoned = this.activeSummonKeyId === key.id;
      const isPulsing = this.pulseKeyId === key.id && this.pulseAge < 0.45;

      if (!isLit && !isHovered && !isSummoned && !isPulsing) continue;

      for (const [ctx, isEmissive] of [
        [albedoCtx, false] as const,
        [emissiveCtx, true] as const
      ]) {
        ctx.save();
        if (isLit || isSummoned) {
          const rad = Math.max(rw, rh) * (isSummoned ? 0.68 : 0.54);
          const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
          glow.addColorStop(
            0,
            isEmissive
              ? isSummoned
                ? 'rgba(255,255,255,0.85)'
                : `${key.color}cc`
              : `${key.color}55`
          );
          glow.addColorStop(0.55, `${key.color}${isEmissive ? '48' : '22'}`);
          glow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalCompositeOperation = 'screen';
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.fill();
        }

        if (isHovered || isSummoned) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = isSummoned ? '#ffffff' : '#38bdf8';
          ctx.lineWidth = isSummoned ? 4 : 2.5;
          ctx.beginPath();
          ctx.roundRect(rx + 4, ry + 4, rw - 8, rh - 8, 9);
          ctx.stroke();
        }

        if (isPulsing) {
          const t = this.pulseAge / 0.45;
          ctx.globalCompositeOperation = 'screen';
          ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - t) * (isEmissive ? 0.9 : 0.6)})`;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.min(rw, rh) * (0.18 + t * 0.5), 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  /**
   * Renders K-Touch 1 (2009) Real Complete Card Face (PBR Albedo + Selective Emissive Mask).
   */
  private redrawKTouch1Screen() {
    const ctx = this.k1Ctx;
    const ectx = this.k1EmissiveCtx;
    const W = this.k1Canvas.width;
    const H = this.k1Canvas.height;

    ctx.fillStyle = '#0b0c10';
    ctx.fillRect(0, 0, W, H);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    if (this.card1Loaded && this.card1Img) {
      ctx.drawImage(this.card1Img, 0, 0, W, H);
      // Subtle ambient backlight ONLY inside the 4x3 icon matrix so crests stay readable in dark shadows
      ectx.save();
      ectx.globalAlpha = 0.22;
      ectx.drawImage(
        this.card1Img,
        this.card1Img.naturalWidth * 0.42,
        this.card1Img.naturalHeight * 0.23,
        this.card1Img.naturalWidth * 0.52,
        this.card1Img.naturalHeight * 0.57,
        W * 0.42,
        H * 0.23,
        W * 0.52,
        H * 0.57
      );
      ectx.restore();
    }

    this.drawSelectiveLedOverlays(ctx, ectx, W, H);
    this.k1Tex.needsUpdate = true;
    this.k1EmissiveTex.needsUpdate = true;
  }

  /**
   * Renders K-Touch 21 (2021) Convex Jet-Black "21" Faceplate (true PBR plastic Albedo + Selective Golden Window Emissive).
   */
  private redrawKTouch21Screen() {
    const ctx = this.k21Ctx;
    const ectx = this.k21EmissiveCtx;
    const W = this.k21Canvas.width;
    const H = this.k21Canvas.height;

    ctx.clearRect(0, 0, W, H);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, W, H);

    // 1. Clip to Photo 2's iconic convex-sided curved barrel jet-black faceplate
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(145, 16);
    ctx.lineTo(W - 145, 16);
    ctx.quadraticCurveTo(W - 18, H * 0.5, W - 145, H - 16);
    ctx.lineTo(145, H - 16);
    ctx.quadraticCurveTo(18, H * 0.5, 145, 16);
    ctx.closePath();
    ctx.clip();

    // Rich deep jet-black molded plastic faceplate (lit by 3D studio lights, NOT self-emissive!)
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#101219');
    bg.addColorStop(0.5, '#141720');
    bg.addColorStop(1, '#0d0f15');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle molded inner bevel rim around the black faceplate
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 6;
    ctx.stroke();

    // 2. Printed CSM Neo-Magenta Horizontal Circuit Trace Lines (matched to Decadriver NEO magenta!)
    const magenta = '#d41b6e';
    ctx.strokeStyle = magenta;
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const drawCircuitLine = (pts: Array<[number, number]>) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();
    };

    drawCircuitLine([[50, 96], [260, 96]]);
    drawCircuitLine([[280, 96], [380, 96]]);
    drawCircuitLine([[465, 96], [565, 96]]);
    drawCircuitLine([[635, 96], [710, 96]]);
    drawCircuitLine([[790, 96], [960, 96]]);

    drawCircuitLine([[40, 148], [295, 148], [328, 180], [670, 180], [705, 148], [975, 148]]);
    drawCircuitLine([[30, 188], [265, 188], [295, 218], [625, 218]]);
    drawCircuitLine([[765, 188], [985, 188]]);
    drawCircuitLine([[785, 224], [990, 224]]);

    drawCircuitLine([[45, 650], [210, 650]]);
    drawCircuitLine([[45, 692], [295, 692], [330, 668], [675, 668], [715, 692], [965, 692]]);
    drawCircuitLine([[70, 732], [250, 732]]);
    drawCircuitLine([[775, 732], [955, 732]]);

    // 3. Top Magenta 4-Icon Status Row (`|||||▶  [DCD]  🔊  🔋`)
    ctx.fillStyle = magenta;
    for (let i = 0; i < 4; i++) ctx.fillRect(190 + i * 11, 78, 5, 34);
    ctx.beginPath();
    ctx.moveTo(238, 76);
    ctx.lineTo(266, 95);
    ctx.lineTo(238, 114);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = magenta;
    ctx.lineWidth = 4;
    ctx.strokeRect(388, 76, 68, 38);
    ctx.fillStyle = magenta;
    ctx.font = '900 22px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DCD', 422, 96);

    ctx.fillRect(574, 86, 12, 18);
    ctx.beginPath();
    ctx.moveTo(586, 86);
    ctx.lineTo(604, 74);
    ctx.lineTo(604, 116);
    ctx.lineTo(586, 104);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(612, 82);
    ctx.lineTo(623, 76);
    ctx.moveTo(612, 95);
    ctx.lineTo(625, 95);
    ctx.moveTo(612, 108);
    ctx.lineTo(623, 114);
    ctx.stroke();

    ctx.strokeRect(724, 78, 56, 34);
    ctx.fillRect(716, 86, 8, 18);
    for (let i = 0; i < 5; i++) ctx.fillRect(730 + i * 9.5, 84, 6, 22);

    // 4. Left Card Edge Crescent Peek (authentic detail from Photo 2!)
    if (this.card21Loaded && this.card21Img) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(24, 305, 80, 210);
      ctx.clip();
      ctx.drawImage(this.card21Img, 0, 0, 140, this.card21Img.naturalHeight, 24, 290, 115, 240);
      ctx.restore();
    }

    // 5. GIANT BOLD GEOMETRIC MAGENTA "2" (Left) & "1" (Right)
    ctx.fillStyle = magenta;
    ctx.beginPath();
    ctx.moveTo(118, 222);
    ctx.lineTo(272, 222);
    ctx.lineTo(294, 244);
    ctx.lineTo(294, 434);
    ctx.lineTo(156, 578);
    ctx.lineTo(296, 578);
    ctx.lineTo(296, 636);
    ctx.lineTo(108, 636);
    ctx.lineTo(108, 560);
    ctx.lineTo(240, 418);
    ctx.lineTo(240, 276);
    ctx.lineTo(154, 276);
    ctx.lineTo(154, 342);
    ctx.lineTo(106, 342);
    ctx.lineTo(106, 236);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#101219';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(232, 330);
    ctx.lineTo(302, 285);
    ctx.moveTo(185, 644);
    ctx.lineTo(255, 568);
    ctx.stroke();

    ctx.fillStyle = magenta;
    ctx.beginPath();
    ctx.moveTo(732, 260);
    ctx.lineTo(792, 212);
    ctx.lineTo(848, 212);
    ctx.lineTo(848, 578);
    ctx.lineTo(906, 578);
    ctx.lineTo(906, 636);
    ctx.lineTo(724, 636);
    ctx.lineTo(724, 578);
    ctx.lineTo(784, 578);
    ctx.lineTo(784, 286);
    ctx.lineTo(732, 326);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#101219';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(776, 446);
    ctx.lineTo(856, 392);
    ctx.stroke();

    // 6. Bottom Iconic Magenta "—— K - T O U C H ——" Lettering
    ctx.strokeStyle = magenta;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(125, 766);
    ctx.lineTo(255, 766);
    ctx.moveTo(765, 766);
    ctx.lineTo(895, 766);
    ctx.stroke();

    ctx.fillStyle = magenta;
    ctx.font = '800 34px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('K - T O U C H', W / 2, 766);

    // 7. Center Recessed Square Touch Window with the REAL 4x3 Golden Crest Matrix!
    const winX = W * 0.285;
    const winY = H * 0.295;
    const winW = W * 0.43;
    const winH = H * 0.495;

    // Deep recessed molded bezel shadow around the square window
    ctx.fillStyle = '#06070a';
    ctx.beginPath();
    ctx.roundRect(winX, winY, winW, winH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    if (this.card21Loaded && this.card21Img) {
      const iw = this.card21Img.naturalWidth;
      const ih = this.card21Img.naturalHeight;
      const sx = iw * 0.432;
      const sy = ih * 0.238;
      const sw = iw * 0.482;
      const sh = ih * 0.525;

      // Draw crisp golden icons into Albedo
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(winX + 6, winY + 6, winW - 12, winH - 12, 12);
      ctx.clip();
      ctx.drawImage(this.card21Img, sx, sy, sw, sh, winX + 8, winY + 8, winW - 16, winH - 16);
      ctx.restore();

      // Selective subtle golden backlight ONLY inside the recessed touch window (NOT on the black "21" shell!)
      ectx.save();
      ectx.beginPath();
      ectx.roundRect(winX + 6, winY + 6, winW - 12, winH - 12, 12);
      ectx.clip();
      ectx.globalAlpha = 0.36;
      ectx.drawImage(this.card21Img, sx, sy, sw, sh, winX + 8, winY + 8, winW - 16, winH - 16);
      ectx.restore();
    }

    this.drawSelectiveLedOverlays(ctx, ectx, W, H);
    ctx.restore();

    this.k21Tex.needsUpdate = true;
    this.k21EmissiveTex.needsUpdate = true;
  }

  public update(dt: number, elapsed: number) {
    if (!this.root.visible) return;

    // Tactile micro-recoil tilt when tapping the 3D touchscreen
    if (this.pressTilt > 0.001) {
      this.pressTilt = Math.max(0, this.pressTilt - dt * 5.2);
    }
    this.bodyGroup.rotation.x = -this.pressTilt * 0.065;
    this.bodyGroup.position.z = -this.pressTilt * 0.045;

    if (this.pulseAge < 0.5) {
      this.pulseAge += dt;
      this.screenDirty = true;
    }

    const pulse = Math.sin(elapsed * (this.transformed ? 6.5 : 2.4)) * 0.5 + 0.5;
    // Deep emerald gem pulse (never blows out into neon white!)
    this.emeraldLedMat.emissiveIntensity = (this.transformed ? 1.45 : 0.38) + pulse * 0.32;
    this.screenGlowLight.intensity = (this.transformed ? 0.95 : 0.25 + pulse * 0.12) * this.dimensionFade;

    if (this.screenDirty) {
      if (this.variant === 'KTOUCH') {
        this.redrawKTouch1Screen();
      } else {
        this.redrawKTouch21Screen();
      }
      this.screenDirty = false;
    }
  }
}
