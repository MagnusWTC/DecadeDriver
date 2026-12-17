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
  private ledMode: LedMode = 'IDLE';
  private activeColor = new THREE.Color('#ff1f7a');
  private secondaryColor = new THREE.Color('#ffffff');
  private scanFlash = 0;
  private henshinTimer = 0;
  private hoverSide: 'LEFT' | 'RIGHT' | 'SLOT' | null = null;

  // Authentic CSM handle slide travel
  public static readonly HANDLE_TRAVEL = 0.62;

  constructor() {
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

    // Authentic Left-Hip Ride Booker Holster (驾驭卡盒挂扣)
    const holster = new THREE.Group();
    holster.position.set(-2.9, -0.05, -1.75);
    holster.rotation.y = -0.45;
    const hBody = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 0.62), ribMat);
    holster.add(hBody);
    const hAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.16, 0.56),
      new THREE.MeshStandardMaterial({ color: '#d4005e', metalness: 0.4, roughness: 0.35 })
    );
    hAccent.position.set(0, 0.26, 0);
    holster.add(hAccent);
    strapGroup.add(holster);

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

    // Core inner black rectangular body
    const coreBox = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.48, 0.42), blackMat);
    coreBox.position.set(0, 0, -0.08);
    coreBox.castShadow = true;
    coreBox.receiveShadow = true;
    this.root.add(coreBox);

    // Corrugated mechanical accordion ribs on inner chassis (seen in the exposed sliding gap!)
    for (let x = -1.5; x <= 1.5; x += 0.14) {
      if (Math.abs(x) < 0.85) continue;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.24, 0.08), gunmetalMat);
      rib.position.set(x, 0, 0.14);
      this.root.add(rib);
    }

    // Twin cylindrical precision chrome telescoping rails
    for (const ry of [-0.56, 0.56]) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 4.1, 20), chromeMat);
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, ry, 0.11);
      this.root.add(rod);
    }

    // Signature magenta/red mechanical detent stops visible when opened
    for (const sx of [-1.12, 1.12]) {
      const tab = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.12), redTabMat);
      tab.position.set(sx, 0, 0.16);
      this.root.add(tab);
    }
  }

  /**
   * 1:1 Authentic Central Camera-Body Contoured Frame (matching final_formride_decadriver_png.webp!):
   * - Sculpted rounded-octagonal Pearl-White (Classic) / Metallic-Magenta (Neo) faceplate
   *   carrying the 100% official Bandai Rider Crests printed directly around the central silver lens!
   * - Top-center emerald-green O-Signal oval jewel at 12:00 (between Kuuga & Kiva)
   * - Top sculpted brushed-silver crown arch engraved with "D E C A D E"
   */
  private buildCenterCameraFrame() {
    const group = new THREE.Group();
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: '#181a22',
      metalness: 0.48,
      roughness: 0.38
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: '#cfd7e4',
      metalness: 0.88,
      roughness: 0.22
    });

    // Helper for authentic contoured rounded-octagonal Decadriver central shell
    const createFrameShape = (outerS: number, chamfer: number, holeR: number) => {
      const sh = new THREE.Shape();
      sh.moveTo(-outerS + chamfer, -outerS);
      sh.lineTo(outerS - chamfer, -outerS);
      sh.lineTo(outerS, -outerS + chamfer);
      sh.lineTo(outerS, outerS - chamfer);
      sh.lineTo(outerS - chamfer, outerS);
      sh.lineTo(-outerS + chamfer, outerS);
      sh.lineTo(-outerS, outerS - chamfer);
      sh.lineTo(-outerS, -outerS + chamfer);
      sh.closePath();

      const hole = new THREE.Path();
      hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
      sh.holes.push(hole);
      return sh;
    };

    const frameShape = createFrameShape(1.12, 0.36, 0.695);
    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.042,
      bevelSize: 0.036,
      bevelSegments: 4
    });
    const frameMesh = new THREE.Mesh(frameGeo, this.armorShellMat);
    frameMesh.position.set(0, 0, 0.06);
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    group.add(frameMesh);

    // 1:1 High-Res Front Faceplate Mesh (carries the real 9 Classic / 19 Neo official Rider Crests + horizontal black side bands!)
    const faceShape = createFrameShape(1.105, 0.355, 0.702);
    const faceGeo = new THREE.ShapeGeometry(faceShape, 48);
    const fPos = faceGeo.attributes.position;
    const fUv = faceGeo.attributes.uv;
    for (let i = 0; i < fPos.count; i++) {
      const vx = fPos.getX(i);
      const vy = fPos.getY(i);
      fUv.setXY(i, vx / 2.28 + 0.5, vy / 2.28 + 0.5);
    }
    const faceMesh = new THREE.Mesh(faceGeo, this.faceplateMat);
    faceMesh.position.set(0, 0, 0.384);
    faceMesh.receiveShadow = true;
    group.add(faceMesh);

    // Authentic Sculpted Brushed-Silver Top Crown Arch engraved with "D E C A D E"!
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0, 1.155, 0.19);
    const crownBody = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.17, 0.34), darkTrimMat);
    crownBody.castShadow = true;
    crownGroup.add(crownBody);

    const crownPlateMat = new THREE.MeshStandardMaterial({
      map: getDecadeTopArchTexture(),
      metalness: 0.76,
      roughness: 0.28
    });
    const crownFront = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.145), crownPlateMat);
    crownFront.position.set(0, 0.005, 0.172);
    crownGroup.add(crownFront);

    // Authentic recessed card-entry slit on the top crown so the 3D card slides straight through it!
    const topCardSlit = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 0.03, 0.07),
      new THREE.MeshBasicMaterial({ color: '#030306' })
    );
    topCardSlit.position.set(0, 0.088, 0.02);
    crownGroup.add(topCardSlit);

    // Subtle angled side shoulders on the top crown arch
    for (const sx of [-1, 1]) {
      const shoulder = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.31), silverMat);
      shoulder.position.set(sx * 0.84, -0.055, -0.01);
      shoulder.rotation.z = sx * -0.44;
      crownGroup.add(shoulder);
    }
    group.add(crownGroup);

    // Bottom sculpted metallic dark-chrome chin guard matching top arch silhouette
    const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.11, 0.3), darkTrimMat);
    chinGuard.position.set(0, -1.14, 0.18);
    group.add(chinGuard);

    // THE SIGNATURE EMERALD GREEN O-SIGNAL OVAL JEWEL AT 12 O'CLOCK (between Kuuga & Kiva!)
    const greenHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.098, 0.06, 24),
      silverMat
    );
    greenHousing.rotation.x = Math.PI / 2;
    greenHousing.scale.set(0.86, 1.18, 1);
    greenHousing.position.set(0, 0.905, 0.375);
    group.add(greenHousing);

    this.greenSignalMat = new THREE.MeshStandardMaterial({
      color: '#10b981',
      emissive: new THREE.Color('#22c55e'),
      emissiveIntensity: 1.45,
      roughness: 0.12,
      metalness: 0.1
    });
    const greenOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 20, 14),
      this.greenSignalMat
    );
    greenOrb.scale.set(0.84, 1.16, 0.62);
    greenOrb.position.set(0, 0.905, 0.402);
    group.add(greenOrb);

    this.root.add(group);
  }

  /**
   * 1:1 Authentic Left & Right Sliding Wing Handles:
   * - Sculpted White (Classic) / Magenta (Neo) upper & lower beveled armor rails
   * - Prominent THICK MATTE-BLACK HORIZONTAL CENTER BAND running across left & right wings!
   * - 3 recessed circular metallic indicator light pods embedded inside each black horizontal band!
   * - Contoured matte-black ergonomic outer hand-grips with chrome shoulder bolts!
   */
  private buildSlidingWingHandles() {
    const blackMat = new THREE.MeshStandardMaterial({
      color: '#101218',
      metalness: 0.32,
      roughness: 0.45
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: '#cfd7e3',
      metalness: 0.88,
      roughness: 0.2
    });

    // Authentic 3-color Decadriver side jewel buttons: Green, Red, Blue (inner -> outer, matching real prop!)
    const podColors = ['#22c55e', '#ef4444', '#3b82f6'];

    const buildSide = (side: -1 | 1) => {
      const group = side === -1 ? this.leftHandleGroup : this.rightHandleGroup;
      const sideLabel = side === -1 ? 'LEFT' : 'RIGHT';
      const hoverMat = side === -1 ? this.leftHoverGlowMat : this.rightHoverGlowMat;

      // 1. Sculpted Upper & Lower Colored Armor Wing Rails (hugging the central frame and tapering out)
      const wingShape = new THREE.Shape();
      wingShape.moveTo(0.84 * side, 0.88);
      wingShape.lineTo(1.66 * side, 0.78);
      wingShape.lineTo(1.88 * side, 0.56);
      wingShape.lineTo(1.88 * side, -0.56);
      wingShape.lineTo(1.66 * side, -0.78);
      wingShape.lineTo(0.84 * side, -0.88);
      wingShape.closePath();

      const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.3,
        bevelEnabled: true,
        bevelThickness: 0.045,
        bevelSize: 0.04,
        bevelSegments: 3
      });
      const wingMesh = new THREE.Mesh(wingGeo, this.armorShellMat);
      wingMesh.position.set(0, 0, 0.02);
      wingMesh.castShadow = true;
      wingMesh.receiveShadow = true;
      wingMesh.userData = { interactType: 'HANDLE', side: sideLabel };
      group.add(wingMesh);
      this.interactiveMeshes.push(wingMesh);

      // 2. SIGNATURE THICK MATTE-BLACK HORIZONTAL CENTER BAND ACROSS THE WING!
      const blackBand = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.56, 0.36), blackMat);
      blackBand.position.set(1.38 * side, 0, 0.215);
      blackBand.castShadow = true;
      blackBand.userData = { interactType: 'HANDLE', side: sideLabel };
      group.add(blackBand);
      this.interactiveMeshes.push(blackBand);

      // Crisp brushed-silver horizontal trim rails bordering the black band top & bottom
      for (const ty of [-0.305, 0.305]) {
        const trimRail = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.048, 0.09), silverMat);
        trimRail.position.set(1.38 * side, ty, 0.375);
        group.add(trimRail);
      }

      // 3. Three Iconic Recessed Circular Metallic Indicator Light Pods inside the black band!
      for (let i = 0; i < 3; i++) {
        const px = (1.14 + i * 0.24) * side;

        const bezel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.088, 0.095, 0.06, 20),
          silverMat
        );
        bezel.rotation.x = Math.PI / 2;
        bezel.position.set(px, 0, 0.395);
        group.add(bezel);

        const podMat = new THREE.MeshStandardMaterial({
          color: '#1e2028',
          emissive: new THREE.Color(podColors[i]),
          emissiveIntensity: 0.45,
          roughness: 0.18,
          metalness: 0.15
        });
        this.sidePodLeds.push(podMat);

        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.064, 16, 12), podMat);
        bulb.scale.set(1, 1, 0.55);
        bulb.position.set(px, 0, 0.42);
        group.add(bulb);
      }

      // Upper & lower barcode accent vent recesses on the colored flange
      for (const vy of [-0.58, 0.58]) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.1, 0.06), blackMat);
        vent.position.set(1.34 * side, vy, 0.375);
        group.add(vent);
      }

      // 4. Far-Outer Ergonomic Matte-Black Curved Pull Handle Grip (authentic DX/CSM grip!)
      const gripShape = new THREE.Shape();
      gripShape.moveTo(1.8 * side, 0.66);
      gripShape.lineTo(2.14 * side, 0.58);
      gripShape.lineTo(2.22 * side, 0.36);
      gripShape.lineTo(2.22 * side, -0.36);
      gripShape.lineTo(2.14 * side, -0.58);
      gripShape.lineTo(1.8 * side, -0.66);
      gripShape.closePath();

      const gripGeo = new THREE.ExtrudeGeometry(gripShape, {
        depth: 0.44,
        bevelEnabled: true,
        bevelThickness: 0.04,
        bevelSize: 0.04,
        bevelSegments: 3
      });
      const gripMesh = new THREE.Mesh(gripGeo, this.handleGripMat);
      gripMesh.position.set(0, 0, -0.05);
      gripMesh.castShadow = true;
      gripMesh.receiveShadow = true;
      gripMesh.userData = { interactType: 'HANDLE', side: sideLabel };
      group.add(gripMesh);
      this.interactiveMeshes.push(gripMesh);

      // Molded chrome shoulder caps & tactile finger ribs on outer grip
      for (const gy of [-0.46, 0.46]) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.46), silverMat);
        cap.position.set(2.0 * side, gy, 0.17);
        group.add(cap);
      }
      for (const ry of [-0.24, -0.08, 0.08, 0.24]) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.38), silverMat);
        rib.position.set(2.24 * side, ry, 0.17);
        group.add(rib);
      }

      // Subtle hover glow accent along outer edge when mouse hovers handle
      const hoverStrip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.88, 0.46), hoverMat);
      hoverStrip.position.set(2.27 * side, 0, 0.17);
      group.add(hoverStrip);

      this.root.add(group);
    };

    buildSide(-1);
    buildSide(1);
  }

  /**
   * 1:1 Authentic Central Rotating Turret (matching CSM Decadriver Ver.2 & final_formride_decadriver_png.webp!):
   * - Thick, wide machined brushed-silver/chrome circular camera-lens ring
   * - Clean recessed internal optical micro-LED ring (glows from inside the ruby dome!)
   * - CSM Ver.2 Suit-Prop Clear-Red ("クリアレッド") Convex Acrylic Dome Lens
   * - High-Res 1024x1024 Illuminated Official Bandai Rider Crest Display Chamber (extracted from real cards!)
   * - Precision Top Optical Barcode Card Reader Slot rotating 90° upright when open
   */
  private buildCentralTurret() {
    this.turretGroup.position.set(0, 0, 0.22);
    this.root.add(this.turretGroup);

    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#dce3ef',
      metalness: 0.92,
      roughness: 0.18
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#14161e',
      metalness: 0.6,
      roughness: 0.34
    });

    // 1. Main circular turret barrel (fits cleanly inside the 0.695 faceplate aperture)
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.685, 0.7, 0.36, 56),
      darkMetalMat
    );
    body.rotation.x = Math.PI / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    this.turretGroup.add(body);

    // 2. Machined Brushed-Silver Outer Bezel Step Ring
    const outerRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.672, 0.032, 18, 64),
      chromeMat
    );
    outerRim.position.set(0, 0, 0.186);
    this.turretGroup.add(outerRim);

    // 3. WIDE MACHINED BRUSHED-SILVER CAMERA LENS FACE RING (authentic 1:1 CSM silver ring!)
    const ringGeo = new THREE.RingGeometry(0.425, 0.675, 64);
    const posAttr = ringGeo.attributes.position;
    const uvAttr = ringGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      uvAttr.setXY(i, vx / 1.35 + 0.5, vy / 1.35 + 0.5);
    }
    const silverRingMesh = new THREE.Mesh(ringGeo, this.bezelEmblemMat);
    silverRingMesh.position.set(0, 0, 0.205);
    this.turretGroup.add(silverRingMesh);

    // Inner stepped machined chrome lens retainer bezel
    const innerRetainer = new THREE.Mesh(
      new THREE.TorusGeometry(0.432, 0.028, 16, 56),
      chromeMat
    );
    innerRetainer.position.set(0, 0, 0.212);
    this.turretGroup.add(innerRetainer);

    // 4. 12 Sleek Recessed Internal Optical LED Segments (tucked neatly inside the crystal rim — zero exterior pink blobs!)
    const ledCount = 12;
    const ledRingR = 0.41;
    for (let i = 0; i < ledCount; i++) {
      const angle = (i / ledCount) * Math.PI * 2 + Math.PI / 2;
      const lx = Math.cos(angle) * ledRingR;
      const ly = Math.sin(angle) * ledRingR;

      const ledMat = new THREE.MeshStandardMaterial({
        color: '#280612',
        emissive: new THREE.Color('#ff1f7a'),
        emissiveIntensity: 0.22,
        roughness: 0.12,
        metalness: 0.1
      });
      this.perimeterLeds.push(ledMat);

      const ledSeg = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.016, 0.016), ledMat);
      ledSeg.position.set(lx, ly, 0.202);
      ledSeg.rotation.z = angle + Math.PI / 2;
      this.turretGroup.add(ledSeg);
    }

    // 5. Internal Illuminated 1024x1024 Official Rider Crest Optical Chamber Disc
    this.lensCrestMat = new THREE.MeshBasicMaterial({
      map: getCrestLensTexture(null),
      color: new THREE.Color('#ffffff')
    });
    const crestDisc = new THREE.Mesh(new THREE.CircleGeometry(0.422, 48), this.lensCrestMat);
    crestDisc.position.set(0, 0, 0.194);
    this.turretGroup.add(crestDisc);

    // 6. Authentic CSM Ver.2 Suit-Prop Clear-Red ("クリアレッド") Convex Crystal Dome Lens!
    // Exact spherical cap: rim flush at r=0.434, z_local=0.200 inside chrome retainer, smooth convex apex at z_local=0.341!
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#d0123a'),
      metalness: 0.05,
      roughness: 0.03,
      transparent: true,
      opacity: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.025,
      depthWrite: false
    });
    const lensGeo = new THREE.SphereGeometry(0.738, 44, 24, 0, Math.PI * 2, 0, Math.PI * 0.2);
    const lensMesh = new THREE.Mesh(lensGeo, lensMat);
    lensMesh.rotation.x = Math.PI / 2;
    lensMesh.position.set(0, 0, -0.397);
    lensMesh.userData = { interactType: 'LENS' };
    this.turretGroup.add(lensMesh);
    this.interactiveMeshes.push(lensMesh);

    // Internal LED backlight casting warm ruby/Rider-colored optical glow
    this.lensCoreLight = new THREE.PointLight('#ff1f7a', 0.72, 3.8, 2.0);
    this.lensCoreLight.position.set(0, 0, 0.45);
    this.turretGroup.add(this.lensCoreLight);

    // 7. Top Machined Optical Card Slot (at +X in turret-local -> rotates straight UP to +Y when open!)
    const slotGroup = new THREE.Group();
    slotGroup.position.set(0.71, 0, -0.02);
    slotGroup.rotation.z = -Math.PI / 2;

    const slotHousing = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 0.24), chromeMat);
    slotHousing.userData = { interactType: 'SLOT' };
    slotGroup.add(slotHousing);
    this.interactiveMeshes.push(slotHousing);

    const slotAperture = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.15, 0.07),
      new THREE.MeshBasicMaterial({ color: '#030306' })
    );
    slotAperture.position.set(0, 0.01, 0);
    slotGroup.add(slotAperture);

    this.slotGuideGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#22d3ee'),
      transparent: true,
      opacity: 0
    });
    const slotGuide = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.024, 0.09), this.slotGuideGlowMat);
    slotGuide.position.set(0, 0.076, 0);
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

    // 8. Card Mount Group inside turret (rotates 90° smoothly WITH the drum!)
    this.cardMountGroup.rotation.z = -Math.PI / 2;
    this.cardMountGroup.position.set(0, 0, -0.01);
    this.turretGroup.add(this.cardMountGroup);
  }

  /**
   * Authentic CSM Underside Control Buttons: Magenta BGM Button, Silver Dialogue Button & Speaker Grille.
   */
  private buildUndersideCsmButtons() {
    const group = new THREE.Group();
    group.position.set(0, -1.06, 0.08);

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

    this.root.add(group);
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

    if (edition === 'CLASSIC') {
      // Crisp Bandai CSM Pearl White shell (tuned clearcoat so jet-black crests stay deep & razor-sharp!)
      this.armorShellMat.color.set('#dce1eb');
      this.armorShellMat.metalness = 0.1;
      this.armorShellMat.roughness = 0.34;
      this.faceplateMat.metalness = 0.08;
      this.faceplateMat.roughness = 0.36;
      this.faceplateMat.clearcoat = 0.28;
    } else {
      // Authentic Bandai Neo Decadriver Metallic Magenta!
      this.armorShellMat.color.set('#d40062');
      this.armorShellMat.metalness = 0.36;
      this.armorShellMat.roughness = 0.26;
      this.faceplateMat.metalness = 0.22;
      this.faceplateMat.roughness = 0.3;
      this.faceplateMat.clearcoat = 0.42;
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

    // Mechanical rack-and-pinion linkage: turret rotates 0° -> +90° as handles slide open!
    const rotT = THREE.MathUtils.smoothstep(this.openAmount, 0.08, 0.92);
    this.turretGroup.rotation.z = rotT * (Math.PI / 2);
  }

  public getOpenAmount(): number {
    return this.openAmount;
  }

  public setHoverSide(side: 'LEFT' | 'RIGHT' | 'SLOT' | null) {
    this.hoverSide = side;
  }

  public setCardVisual(card: RiderCard | null) {
    this.lensCrestMat.map = getCrestLensTexture(card);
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

  public update(dt: number, elapsed: number) {
    this.henshinTimer += dt;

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

    // 2. Top Emerald Green O-Signal subtle living pulse
    const greenBoost =
      this.ledMode === 'SCANNING' || this.ledMode === 'HENSHIN' || this.ledMode === 'FINAL_ATTACK'
        ? 2.4 + Math.sin(elapsed * 22) * 0.8
        : 1.3 + Math.sin(elapsed * 3) * 0.25;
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
        pod.emissiveIntensity = 0.4 + Math.sin(elapsed * 2.4 + i * 0.8) * 0.2;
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
          const wave = Math.sin(elapsed * 2.2 - i * 0.6) * 0.5 + 0.5;
          intensity = 0.25 + wave * 0.65;
          mat.emissive.copy(this.activeColor);
          coreIntensity = 0.5 + Math.sin(elapsed * 2.2) * 0.18;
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
    this.lensCoreLight.intensity = coreIntensity;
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
