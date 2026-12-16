import * as THREE from 'three';
import { DriverEdition, RiderCard } from '../types/rider';
import { getBezelEmblemRingTexture, getCrestLensTexture } from '../textures/cardTexture';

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

    // Secondary molded accent trim
    this.armorTrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#14161e'),
      metalness: 0.35,
      roughness: 0.45
    });

    // Embossed 9/20 Heisei Rider Emblem Ring texture material
    this.bezelEmblemMat = new THREE.MeshStandardMaterial({
      map: getBezelEmblemRingTexture('CLASSIC'),
      metalness: 0.55,
      roughness: 0.32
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
   * Iconic Central Camera-Body Square-Octagonal Frame surrounding the rotating drum:
   * - Top-center vivid EMERALD GREEN O-Signal circular indicator jewel
   * - Bold angled X-corner accents (Roman numeral X = 10)
   * - Recessed matte black inner circular shroud
   */
  private buildCenterCameraFrame() {
    const group = new THREE.Group();
    const blackMat = new THREE.MeshStandardMaterial({
      color: '#111218',
      metalness: 0.3,
      roughness: 0.45
    });
    const silverMat = new THREE.MeshStandardMaterial({
      color: '#c6cfdc',
      metalness: 0.88,
      roughness: 0.22
    });

    // Outer contoured octagonal white/magenta central frame (with circular aperture)
    const frameShape = new THREE.Shape();
    const s = 1.06;
    const c = 0.28;
    frameShape.moveTo(-s + c, -s);
    frameShape.lineTo(s - c, -s);
    frameShape.lineTo(s, -s + c);
    frameShape.lineTo(s, s - c);
    frameShape.lineTo(s - c, s);
    frameShape.lineTo(-s + c, s);
    frameShape.lineTo(-s, s - c);
    frameShape.lineTo(-s, -s + c);
    frameShape.closePath();

    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.91, 0, Math.PI * 2, true);
    frameShape.holes.push(hole);

    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 3
    });
    const frameMesh = new THREE.Mesh(frameGeo, this.armorShellMat);
    frameMesh.position.set(0, 0, 0.06);
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    group.add(frameMesh);

    // 4 Iconic Diagonal Black & Silver "X" Corner Clamps framing the 45-degree corners
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const corner = new THREE.Group();
        corner.position.set(sx * 0.78, sy * 0.78, 0.36);
        corner.rotation.z = sx * sy > 0 ? -Math.PI / 4 : Math.PI / 4;

        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.07), blackMat);
        corner.add(bar);

        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.085), silverMat);
        corner.add(trim);

        group.add(corner);
      }
    }

    // THE SIGNATURE EMERALD GREEN O-SIGNAL ORB AT TOP-CENTER (12 o'clock)!
    const greenHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.12, 0.1, 20),
      silverMat
    );
    greenHousing.rotation.x = Math.PI / 2;
    greenHousing.position.set(0, 0.99, 0.36);
    group.add(greenHousing);

    this.greenSignalMat = new THREE.MeshStandardMaterial({
      color: '#10b981',
      emissive: new THREE.Color('#22c55e'),
      emissiveIntensity: 1.5,
      roughness: 0.12,
      metalness: 0.1
    });
    const greenOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.082, 20, 14),
      this.greenSignalMat
    );
    greenOrb.scale.set(1, 1, 0.65);
    greenOrb.position.set(0, 0.99, 0.4);
    group.add(greenOrb);

    // Bottom central silver barcode emblem plate
    const bottomPlate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.08), blackMat);
    bottomPlate.position.set(0, -0.99, 0.36);
    group.add(bottomPlate);
    for (let i = -3; i <= 3; i++) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.09, 0.095), silverMat);
      tick.position.set(i * 0.068, -0.99, 0.365);
      group.add(tick);
    }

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

    const podColors = ['#ef4444', '#facc15', '#22d3ee'];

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
   * 1:1 Authentic Central Rotating Turret:
   * - Machined Brushed-Silver Camera Bezel Ring
   * - High-Res Embossed 9-Rider (Classic) / 20-Rider (Neo) Emblem Ring!
   * - Subtle Recessed Perimeter Micro-LEDs (glow cleanly without blowing out crests!)
   * - Iconic Decade Black/Silver Camera-Shutter Bar Mask + Smoked Acrylic Lens
   * - Clear Inner Rider Crest Display + Top Optical Barcode Card Reader Slot
   */
  private buildCentralTurret() {
    this.turretGroup.position.set(0, 0, 0.2);
    this.root.add(this.turretGroup);

    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#cfd7e4',
      metalness: 0.9,
      roughness: 0.2
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#111218',
      metalness: 0.55,
      roughness: 0.36
    });

    // 1. Main circular turret barrel
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.9, 0.36, 48),
      darkMetalMat
    );
    body.rotation.x = Math.PI / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    this.turretGroup.add(body);

    // 2. Machined Brushed-Silver Outer Bezel Rim
    const outerRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.86, 0.042, 16, 56),
      chromeMat
    );
    outerRim.position.set(0, 0, 0.185);
    this.turretGroup.add(outerRim);

    // 3. AUTHENTIC EMBOSSED 9-RIDER / 20-RIDER EMBLEM RING FACE!
    const ringGeo = new THREE.RingGeometry(0.55, 0.85, 64);
    // Fix RingGeometry UVs to map 0..1 radially across the square canvas texture!
    const posAttr = ringGeo.attributes.position;
    const uvAttr = ringGeo.attributes.uv;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      uvAttr.setXY(i, vx / 1.7 + 0.5, vy / 1.7 + 0.5);
    }
    const emblemRingMesh = new THREE.Mesh(ringGeo, this.bezelEmblemMat);
    emblemRingMesh.position.set(0, 0, 0.195);
    this.turretGroup.add(emblemRingMesh);

    // Inner silver lens retainer ring
    const innerRetainer = new THREE.Mesh(
      new THREE.TorusGeometry(0.555, 0.032, 14, 48),
      chromeMat
    );
    innerRetainer.position.set(0, 0, 0.205);
    this.turretGroup.add(innerRetainer);

    // 4. 10 Precision Recessed Perimeter Micro-LEDs (between outer rim & emblem ring)
    const ledCount = 10;
    const ledRingR = 0.84;
    for (let i = 0; i < ledCount; i++) {
      const angle = (i / ledCount) * Math.PI * 2 + Math.PI / 2;
      const lx = Math.cos(angle) * ledRingR;
      const ly = Math.sin(angle) * ledRingR;

      const ledMat = new THREE.MeshStandardMaterial({
        color: '#1b1d26',
        emissive: new THREE.Color('#ff1f7a'),
        emissiveIntensity: 0.35,
        roughness: 0.15,
        metalness: 0.1
      });
      this.perimeterLeds.push(ledMat);

      const ledBulb = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), ledMat);
      ledBulb.scale.set(1, 1, 0.6);
      ledBulb.position.set(lx, ly, 0.215);
      this.turretGroup.add(ledBulb);
    }

    // 5. Internal Illuminated Rider Crest Display Disc (visible clearly inside the crystal window!)
    this.lensCrestMat = new THREE.MeshBasicMaterial({
      map: getCrestLensTexture(null),
      color: new THREE.Color('#ffffff')
    });
    const crestDisc = new THREE.Mesh(new THREE.CircleGeometry(0.54, 44), this.lensCrestMat);
    crestDisc.position.set(0, 0, 0.19);
    this.turretGroup.add(crestDisc);

    // 6. Iconic Decade Camera-Lens Diagonal X-Crossbar & Vertical Shutter Slits on Crystal Face
    const shutterMat = new THREE.MeshStandardMaterial({
      color: '#0c0d12',
      metalness: 0.72,
      roughness: 0.24
    });
    // Subtle dark metallic diagonal X brackets at perimeter of lens (never blocking the center emblem!)
    for (const rot of [Math.PI / 4, -Math.PI / 4]) {
      for (const offset of [-0.44, 0.44]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.045, 0.025), shutterMat);
        arm.position.set(Math.cos(rot) * offset, Math.sin(rot) * offset, 0.208);
        arm.rotation.z = rot;
        this.turretGroup.add(arm);
      }
    }

    // 7. Crystal Clear Glossy Convex Acrylic Camera Dome Lens (zero transmission occlusion so inner Rider Crest shines clearly!)
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#181b26'),
      metalness: 0.12,
      roughness: 0.05,
      transparent: true,
      opacity: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      depthWrite: false
    });
    const lensGeo = new THREE.SphereGeometry(0.55, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.34);
    const lensMesh = new THREE.Mesh(lensGeo, lensMat);
    lensMesh.rotation.x = Math.PI / 2;
    lensMesh.position.set(0, 0, -0.2);
    lensMesh.userData = { interactType: 'LENS' };
    this.turretGroup.add(lensMesh);
    this.interactiveMeshes.push(lensMesh);

    // Internal LED backlight casting subtle Rider glow
    this.lensCoreLight = new THREE.PointLight('#ff1f7a', 0.65, 3.8, 2.0);
    this.lensCoreLight.position.set(0, 0, 0.45);
    this.turretGroup.add(this.lensCoreLight);

    // 8. Top Machined Optical Card Slot (at +X in turret-local -> rotates straight UP to +Y when open!)
    const slotGroup = new THREE.Group();
    slotGroup.position.set(0.89, 0, 0.0);
    slotGroup.rotation.z = -Math.PI / 2;

    const slotHousing = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.14, 0.24), chromeMat);
    slotHousing.userData = { interactType: 'SLOT' };
    slotGroup.add(slotHousing);
    this.interactiveMeshes.push(slotHousing);

    const slotAperture = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 0.15, 0.07),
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

    // 9. Card Mount Group inside turret (rotates 90° smoothly WITH the drum!)
    this.cardMountGroup.rotation.z = -Math.PI / 2;
    this.cardMountGroup.position.set(0, 0, 0.01);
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
    this.bezelEmblemMat.map = getBezelEmblemRingTexture(edition);
    this.bezelEmblemMat.needsUpdate = true;

    if (edition === 'CLASSIC') {
      // Crisp Bandai CSM Pearl White shell
      this.armorShellMat.color.set('#dfe3ec');
      this.armorShellMat.metalness = 0.14;
      this.armorShellMat.roughness = 0.3;
    } else {
      // Authentic Bandai Neo Decadriver Metallic Magenta!
      this.armorShellMat.color.set('#d40062');
      this.armorShellMat.metalness = 0.38;
      this.armorShellMat.roughness = 0.26;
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
          ? 0.82
          : 0.58;
    this.lensCrestMat.color.setScalar(brightness);
  }
}
