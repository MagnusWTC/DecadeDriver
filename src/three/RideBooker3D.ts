import * as THREE from 'three';

export type RideBookerMode = 'HOLSTERED' | 'BOOK_OPEN' | 'SWORD' | 'GUN';

const HEISEI_ATLAS_URL = `${import.meta.env.BASE_URL}textures/heisei20_crests.png`;
const CARD_BACK_URL = `${import.meta.env.BASE_URL}cards/card_back.webp`;
const DECADE_CARD_URL = `${import.meta.env.BASE_URL}cards/kamenride_decade_png.webp`;

/**
 * 1:1 Collector-Grade Bandai CSM Ride Booker (ライドブッカー) 3D Model:
 * Faithfully modeled after the official CSM prop across all 3 iconic configurations:
 * - BOOK MODE (Holstered / Open): Satin Pearl-White sculpted outer cover framed in matte jet-black
 *   armor & brushed metallic silver trim, featuring the official Magenta Decade Crest medallion on
 *   the cover, right silver clasp latch, and internal dark card organizer holding real Rider Cards!
 * - GUN MODE (ガンモード): Horizontal white/black book receiver (with Decade Crest on side),
 *   folded ergonomic pistol grip with full curved silver-black knuckle guard & trigger, and
 *   chamfered silver-and-black sci-fi Booker Muzzle shroud + top Ride Marker sight rail!
 * - SWORD MODE (ソードモード): Full 71cm CSM prop-proportion asymmetric single-edged brushed silver
 *   blade with stepped matte-black spine reinforcement, fuller groove & mechanical vents, white/black
 *   Book guard/ricasso, and extended sword hilt with swept curved knuckle bow!
 *
 * Fully interactive: supports alternating cross-slash combos, rapid-fire gun recoil bursts, and
 * tactile card-draw pop animation from the open Book chamber.
 */
export class RideBooker3D {
  public readonly root = new THREE.Group();
  public readonly weaponRig = new THREE.Group();
  public readonly interactiveMeshes: THREE.Object3D[] = [];

  // Articulated sub-assemblies
  private readonly coverPivot = new THREE.Group();
  private readonly drawnCardMeshGroup = new THREE.Group();
  private readonly swordHiltGroup = new THREE.Group();
  private readonly swordBladeGroup = new THREE.Group();
  private readonly gunGripGroup = new THREE.Group();
  private readonly gunMuzzleGroup = new THREE.Group();

  // Calibrated CSM PBR Materials (Bloom-safe, 1:1 matched to DecadriverModel!)
  private pearlWhiteMat!: THREE.MeshPhysicalMaterial;
  private matteBlackMat!: THREE.MeshPhysicalMaterial;
  private silverMetalMat!: THREE.MeshStandardMaterial;
  private darkGunmetalMat!: THREE.MeshStandardMaterial;
  private magentaMat!: THREE.MeshPhysicalMaterial;
  private emeraldGemMat!: THREE.MeshPhysicalMaterial;
  private coverFaceMat!: THREE.MeshPhysicalMaterial;
  private plasmaEdgeMat!: THREE.MeshBasicMaterial;
  private muzzleGlowMat!: THREE.MeshBasicMaterial;

  // High-res 1:1 Cover Texture carrying the official Decade Crest from /textures/heisei20_crests.png
  private coverCanvas!: HTMLCanvasElement;
  private coverTex!: THREE.CanvasTexture;

  // Target & blended animation states
  private mode: RideBookerMode = 'HOLSTERED';
  private bookOpenT = 0;
  private swordT = 0;
  private gunT = 0;
  private showcaseT = 0;

  // Interactive combat & card-draw action states
  private actionType: 'NONE' | 'SLASH_COMBO' | 'SLASH_SWING' | 'BLAST_COMBO' | 'GUN_SHOT' | 'CARD_DRAW' = 'NONE';
  private actionAge = 0;
  private slashDir = 1; // alternates +1 / -1 on consecutive manual sword slashes!
  private returnAfterAction = false;

  // Left-hip waist holster resting transform (mounted cleanly on wearer's left hip, visible in 45° & Panorama!)
  private readonly holsterPos = new THREE.Vector3(-3.26, -0.18, -0.38);
  private readonly holsterRot = new THREE.Euler(0.05, -0.68, 0.04);
  private readonly holsterScale = 0.62;

  // Dimension Wall fade sync
  private dimensionFade = 1;
  private materialDefaults = new WeakMap<
    THREE.Material,
    { transparent: boolean; opacity: number; depthWrite: boolean }
  >();

  constructor() {
    this.initCoverTexture();
    this.buildMaterials();
    this.buildMainBookChassis();
    this.buildHingedFrontCover();
    this.buildCsmSwordParts();
    this.buildCsmGunParts();

    this.root.add(this.weaponRig);
    this.applyPoseImmediate();
  }

  private createBeveledPlate(
    w: number,
    h: number,
    depth: number,
    radius = 0.05
  ): THREE.ExtrudeGeometry {
    const hw = w * 0.5;
    const hh = h * 0.5;
    const r = Math.min(radius, hw * 0.42, hh * 0.42);
    const s = new THREE.Shape();
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    s.closePath();

    return new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.016,
      bevelSegments: 3
    });
  }

  /**
   * Generates the authentic 1:1 CSM Ride Booker Pearl-White & Black Cover Faceplate Texture
   * stamped with the 100% official Bandai Magenta Decade Crest from `/textures/heisei20_crests.png`!
   */
  private initCoverTexture() {
    this.coverCanvas = document.createElement('canvas');
    this.coverCanvas.width = 512;
    this.coverCanvas.height = 768;
    this.coverTex = new THREE.CanvasTexture(this.coverCanvas);
    this.coverTex.colorSpace = THREE.SRGBColorSpace;
    this.coverTex.anisotropy = 8;

    const drawCover = (atlasImg: HTMLImageElement | null) => {
      const ctx = this.coverCanvas.getContext('2d')!;
      const W = 512;
      const H = 768;

      // 1. Satin Pearl-White Molded Cover Base (Bloom-safe exact match to Classic Decadriver!)
      const baseGrad = ctx.createLinearGradient(0, 0, W, H);
      baseGrad.addColorStop(0, '#cfd5df');
      baseGrad.addColorStop(0.5, '#c4cbd6');
      baseGrad.addColorStop(1, '#b6becb');
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, W, H);

      // 2. Sculpted Jet-Black Top & Bottom Angular Mechanical Armor Frames (signature CSM Ride Booker detail!)
      ctx.fillStyle = '#14161d';
      // Top-left & top angled black collar
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, 0);
      ctx.lineTo(W, 92);
      ctx.lineTo(W - 90, 92);
      ctx.lineTo(W - 140, 140);
      ctx.lineTo(72, 140);
      ctx.lineTo(0, 198);
      ctx.closePath();
      ctx.fill();

      // Bottom angled black collar
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(W, H);
      ctx.lineTo(W, H - 108);
      ctx.lineTo(W - 76, H - 156);
      ctx.lineTo(126, H - 156);
      ctx.lineTo(74, H - 104);
      ctx.lineTo(0, H - 104);
      ctx.closePath();
      ctx.fill();

      // Left spine matte-black vertical border with silver accent line
      ctx.fillStyle = '#181a22';
      ctx.fillRect(0, 0, 56, H);
      ctx.fillStyle = '#8b95a5';
      ctx.fillRect(54, 140, 6, H - 244);

      // Subtle molded mechanical panel-line recesses on the white shell
      ctx.strokeStyle = 'rgba(20, 22, 29, 0.24)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(86, 178);
      ctx.lineTo(W - 44, 178);
      ctx.lineTo(W - 44, H - 196);
      ctx.lineTo(86, H - 196);
      ctx.stroke();

      // Diagonal tech vents in top-right & bottom-right white shell
      ctx.fillStyle = '#1a1d26';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(W - 102 + i * 24, 196, 12, 34);
        ctx.fillRect(W - 102 + i * 24, H - 238, 12, 30);
      }

      // 3. Center Recessed Jet-Black & Brushed-Silver Octagonal Medallion housing the Official Decade Crest!
      const cx = W * 0.54;
      const cy = H * 0.49;
      const rx = 148;
      const ry = 162;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - rx + 34, cy - ry);
      ctx.lineTo(cx + rx - 34, cy - ry);
      ctx.lineTo(cx + rx, cy - ry + 34);
      ctx.lineTo(cx + rx, cy + ry - 34);
      ctx.lineTo(cx + rx - 34, cy + ry);
      ctx.lineTo(cx - rx + 34, cy + ry);
      ctx.lineTo(cx - rx, cy + ry - 34);
      ctx.lineTo(cx - rx, cy - ry + 34);
      ctx.closePath();
      ctx.fillStyle = '#101218';
      ctx.fill();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#9aa4b5';
      ctx.stroke();
      ctx.restore();

      // Official Magenta Kamen Rider Decade Crest (slot 9 in 5x4 heisei20_crests.png -> col 4, row 1)!
      if (atlasImg) {
        const cell = 256;
        const off = document.createElement('canvas');
        off.width = cell;
        off.height = cell;
        const octx = off.getContext('2d')!;
        octx.drawImage(atlasImg, 4 * cell, 1 * cell, cell, cell, 0, 0, cell, cell);
        octx.globalCompositeOperation = 'source-in';
        octx.fillStyle = '#d91668';
        octx.fillRect(0, 0, cell, cell);

        const drawSize = 236;
        ctx.drawImage(off, cx - drawSize / 2, cy - drawSize / 2, drawSize, drawSize);
      } else {
        // Fallback crisp magenta Decade vertical barcode emblem before atlas finishes loading
        ctx.fillStyle = '#d91668';
        for (let i = -3; i <= 3; i++) {
          ctx.fillRect(cx + i * 24 - 7, cy - 72, 14, 144);
        }
      }

      // Crisp metallic silver "RIDE BOOKER" micro-stamping in bottom black collar
      ctx.fillStyle = '#b4bece';
      ctx.font = '800 22px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('RIDE BOOKER', cx, H - 56);

      // Tiny authentic emerald-green indicator lens in top black collar
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.roundRect(cx - 28, 42, 56, 18, 9);
      ctx.fill();

      this.coverTex.needsUpdate = true;
    };

    drawCover(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => drawCover(img);
    img.src = HEISEI_ATLAS_URL;
  }

  private buildMaterials() {
    // Exact Classic Decadriver Pearl-White ABS calibration (Bloom-safe!)
    this.pearlWhiteMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#c4cbd7'),
      metalness: 0.1,
      roughness: 0.34,
      clearcoat: 0.58,
      clearcoatRoughness: 0.2
    });

    // Sculpted Matte/Satin Jet-Black Armor ABS
    this.matteBlackMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#14161d'),
      metalness: 0.18,
      roughness: 0.34,
      clearcoat: 0.62,
      clearcoatRoughness: 0.18
    });

    // Machined Brushed Metallic Silver (blades, gun shroud, hinge rails)
    this.silverMetalMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#bcc5d3'),
      metalness: 0.86,
      roughness: 0.22
    });

    // Gunmetal internal mechanical frame
    this.darkGunmetalMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#252a35'),
      metalness: 0.65,
      roughness: 0.36
    });

    // Rich Metallic CSM Decade Magenta Accent
    this.magentaMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#c81460'),
      metalness: 0.24,
      roughness: 0.28,
      clearcoat: 0.64,
      clearcoatRoughness: 0.18
    });

    // Deep Emerald O-Signal Accent Lens
    this.emeraldGemMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#0c9e5b'),
      emissive: new THREE.Color('#0fa860'),
      emissiveIntensity: 0.5,
      roughness: 0.14,
      clearcoat: 1.0
    });

    // Pearl-White + Decade Crest Front Cover Surface
    this.coverFaceMat = new THREE.MeshPhysicalMaterial({
      map: this.coverTex,
      metalness: 0.12,
      roughness: 0.3,
      clearcoat: 0.68,
      clearcoatRoughness: 0.18
    });

    // Blade slash energy edge (only lights up on swing / sword mode!)
    this.plasmaEdgeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff1f7a'),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    // Gun muzzle energy flash
    this.muzzleGlowMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ff4da6'),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
  }

  /**
   * 1:1 CSM Ride Booker Main Rear Case, Pearl-White Outer Trim, Brushed Silver Spine & Internal Card Deck!
   */
  private buildMainBookChassis() {
    // Matte-black main inner chassis body
    const bodyCore = new THREE.Mesh(this.createBeveledPlate(1.04, 1.54, 0.14, 0.07), this.matteBlackMat);
    bodyCore.position.set(0, 0, -0.15);
    bodyCore.castShadow = true;
    bodyCore.receiveShadow = true;
    bodyCore.userData = { interactType: 'RIDE_BOOKER' };
    this.weaponRig.add(bodyCore);
    this.interactiveMeshes.push(bodyCore);

    // Pearl-white sculpted rear back-cover panel (so back/sides look 1:1 authentic in Gun & Sword modes too!)
    const rearWhitePanel = new THREE.Mesh(
      this.createBeveledPlate(0.92, 1.24, 0.04, 0.06),
      this.pearlWhiteMat
    );
    rearWhitePanel.position.set(0.03, 0, -0.18);
    rearWhitePanel.castShadow = true;
    this.weaponRig.add(rearWhitePanel);

    // Rear brushed-silver hip mounting rail & black side bumper ribs
    const hipRail = new THREE.Mesh(this.createBeveledPlate(0.46, 0.72, 0.05, 0.04), this.darkGunmetalMat);
    hipRail.position.set(0, 0, -0.22);
    this.weaponRig.add(hipRail);

    // Left spine column (matte-black + brushed silver mechanical hinge knuckles!)
    const spineBar = new THREE.Mesh(this.createBeveledPlate(0.14, 1.5, 0.22, 0.04), this.matteBlackMat);
    spineBar.position.set(-0.5, 0, -0.12);
    this.weaponRig.add(spineBar);

    for (const sy of [-0.48, 0.0, 0.48]) {
      const knuckle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.088, 0.18, 16),
        this.silverMetalMat
      );
      knuckle.position.set(-0.54, sy, -0.01);
      knuckle.castShadow = true;
      this.weaponRig.add(knuckle);
    }

    // Internal dark card organizer tray + REAL seated Rider Card stack!
    const loader = new THREE.TextureLoader();
    const cardFrontTex = loader.load(DECADE_CARD_URL);
    cardFrontTex.colorSpace = THREE.SRGBColorSpace;
    const cardBackTex = loader.load(CARD_BACK_URL);
    cardBackTex.colorSpace = THREE.SRGBColorSpace;

    const edgeMat = new THREE.MeshStandardMaterial({ color: '#dce2ec', roughness: 0.36, metalness: 0.2 });
    const topCardMat = new THREE.MeshPhysicalMaterial({
      map: cardFrontTex,
      roughness: 0.24,
      metalness: 0.18,
      clearcoat: 0.85
    });
    const backCardMat = new THREE.MeshPhysicalMaterial({
      map: cardBackTex,
      roughness: 0.26,
      clearcoat: 0.78
    });

    // Seated inner deck (always visible inside opened book)
    const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.08, 0.055), [
      edgeMat,
      edgeMat,
      edgeMat,
      edgeMat,
      backCardMat,
      backCardMat
    ]);
    deckMesh.position.set(0.04, 0, -0.02);
    deckMesh.userData = { interactType: 'RIDE_BOOKER' };
    this.weaponRig.add(deckMesh);
    this.interactiveMeshes.push(deckMesh);

    // Interactive top drawable Rider Card sitting right on top of the deck!
    const topCard = new THREE.Mesh(new THREE.BoxGeometry(0.74, 1.08, 0.016), [
      edgeMat,
      edgeMat,
      edgeMat,
      edgeMat,
      topCardMat,
      backCardMat
    ]);
    topCard.userData = { interactType: 'RIDE_BOOKER' };
    this.drawnCardMeshGroup.add(topCard);
    this.interactiveMeshes.push(topCard);
    this.drawnCardMeshGroup.position.set(0.04, 0, 0.02);
    this.weaponRig.add(this.drawnCardMeshGroup);

    // Metallic silver internal card retaining brackets
    for (const cy of [-0.57, 0.57]) {
      const clip = new THREE.Mesh(this.createBeveledPlate(0.72, 0.06, 0.06, 0.02), this.silverMetalMat);
      clip.position.set(0.04, cy, -0.02);
      this.weaponRig.add(clip);
    }
  }

  /**
   * 1:1 Hinged Pearl-White & Black Front Book Cover with Official Magenta Decade Crest & Silver Clasp!
   */
  private buildHingedFrontCover() {
    this.coverPivot.position.set(-0.5, 0, 0.06);

    // Sculpted Pearl-White outer beveled cover shell
    const coverShell = new THREE.Mesh(this.createBeveledPlate(1.02, 1.52, 0.065, 0.07), this.pearlWhiteMat);
    coverShell.position.set(0.5, 0, 0);
    coverShell.castShadow = true;
    coverShell.receiveShadow = true;
    coverShell.userData = { interactType: 'RIDE_BOOKER' };
    this.coverPivot.add(coverShell);
    this.interactiveMeshes.push(coverShell);

    // Cleanly separated front cover graphic plate at z = +0.092 (ZERO Z-fighting!)
    const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.46), this.coverFaceMat);
    frontFace.position.set(0.5, 0, 0.092);
    frontFace.userData = { interactType: 'RIDE_BOOKER' };
    this.coverPivot.add(frontFace);
    this.interactiveMeshes.push(frontFace);

    // Sculpted brushed-silver right-edge mechanical clasp latch & black locking tab
    const silverClasp = new THREE.Mesh(this.createBeveledPlate(0.11, 0.44, 0.09, 0.025), this.silverMetalMat);
    silverClasp.position.set(1.01, 0, -0.02);
    this.coverPivot.add(silverClasp);

    const blackLatchBtn = new THREE.Mesh(this.createBeveledPlate(0.07, 0.2, 0.11, 0.015), this.matteBlackMat);
    blackLatchBtn.position.set(1.03, 0, -0.02);
    this.coverPivot.add(blackLatchBtn);

    // Inner cover dark mechanical card-guide ribs (visible when opened in BOOK_OPEN mode!)
    const innerPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.42), this.darkGunmetalMat);
    innerPlate.rotation.y = Math.PI;
    innerPlate.position.set(0.5, 0, -0.022);
    this.coverPivot.add(innerPlate);

    this.weaponRig.add(this.coverPivot);
  }

  /**
   * 1:1 CSM Prop-Scale Ride Booker SWORD MODE Parts (71cm ratio):
   * - Extended Black/Silver Ergonomic Sword Hilt with iconic curved silver knuckle bow guard!
   * - Long, sleek Asymmetric Single-Edged Brushed Silver Broadsword Blade with stepped Matte-Black
   *   spine reinforcement ridge, fuller groove, mechanical base vents, and magenta slash aura!
   */
  private buildCsmSwordParts() {
    // 1. Extended Sword Hilt + Swept Curved Knuckle Bow Guard (bottom of Book body)
    this.swordHiltGroup.position.set(-0.08, -0.76, -0.02);

    const hiltCore = new THREE.Mesh(this.createBeveledPlate(0.24, 0.96, 0.14, 0.04), this.matteBlackMat);
    hiltCore.position.set(0, -0.46, -0.07);
    hiltCore.castShadow = true;
    hiltCore.userData = { interactType: 'RIDE_BOOKER' };
    this.swordHiltGroup.add(hiltCore);
    this.interactiveMeshes.push(hiltCore);

    // Grip tactile silver accent bands & tapered pommel
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.Mesh(this.createBeveledPlate(0.27, 0.045, 0.15, 0.015), this.darkGunmetalMat);
      rib.position.set(0, -0.22 - i * 0.16, -0.075);
      this.swordHiltGroup.add(rib);
    }

    const pommel = new THREE.Mesh(this.createBeveledPlate(0.32, 0.14, 0.16, 0.03), this.silverMetalMat);
    pommel.position.set(0.02, -0.96, -0.08);
    this.swordHiltGroup.add(pommel);

    // Iconic CSM Ride Booker Swept Silver Knuckle Bow curving from Book guard down to pommel!
    const bowCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.46, 0.05, 0),
      new THREE.Vector3(0.54, -0.35, 0),
      new THREE.Vector3(0.44, -0.78, 0),
      new THREE.Vector3(0.14, -0.96, 0)
    ]);
    const bowMesh = new THREE.Mesh(
      new THREE.TubeGeometry(bowCurve, 20, 0.045, 10, false),
      this.silverMetalMat
    );
    bowMesh.castShadow = true;
    this.swordHiltGroup.add(bowMesh);

    // Subtle trigger button nestled inside the sword grip
    const swordTrigger = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.06), this.magentaMat);
    swordTrigger.position.set(0.16, -0.18, 0);
    this.swordHiltGroup.add(swordTrigger);

    this.weaponRig.add(this.swordHiltGroup);

    // 2. Full-Length Asymmetric Brushed-Silver CSM Blade (top of Book body)
    this.swordBladeGroup.position.set(0.02, 0.74, -0.02);

    // Sculpted silver collar adapter locking the blade into the top of the Ride Booker
    const collar = new THREE.Mesh(this.createBeveledPlate(0.56, 0.24, 0.18, 0.04), this.silverMetalMat);
    collar.position.set(0, 0.08, -0.09);
    collar.castShadow = true;
    this.swordBladeGroup.add(collar);

    // Asymmetric single-edged katana/broadsword metallic silver blade silhouette (sharp cutting edge on +X, straight back spine on -X)
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.18, 0.12);
    bladeShape.lineTo(0.24, 0.12);
    bladeShape.lineTo(0.21, 1.95);
    bladeShape.quadraticCurveTo(0.18, 2.65, -0.08, 3.12); // razor-sharp katana tip!
    bladeShape.lineTo(-0.16, 2.75);
    bladeShape.lineTo(-0.18, 0.12);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.014,
      bevelSize: 0.012,
      bevelSegments: 2
    });
    const bladeMesh = new THREE.Mesh(bladeGeo, this.silverMetalMat);
    bladeMesh.position.set(0, 0, -0.013);
    bladeMesh.castShadow = true;
    bladeMesh.userData = { interactType: 'RIDE_BOOKER' };
    this.swordBladeGroup.add(bladeMesh);
    this.interactiveMeshes.push(bladeMesh);

    // Authentic CSM Stepped Matte-Black Spine Reinforcement Ridge running along the back edge (-X)!
    const spineShape = new THREE.Shape();
    spineShape.moveTo(-0.2, 0.14);
    spineShape.lineTo(-0.04, 0.14);
    spineShape.lineTo(-0.04, 1.65);
    spineShape.lineTo(-0.14, 2.15);
    spineShape.lineTo(-0.2, 1.92);
    spineShape.closePath();

    const spineGeo = new THREE.ExtrudeGeometry(spineShape, {
      depth: 0.056,
      bevelEnabled: true,
      bevelThickness: 0.01,
      bevelSize: 0.008,
      bevelSegments: 2
    });
    const bladeSpine = new THREE.Mesh(spineGeo, this.matteBlackMat);
    bladeSpine.position.set(0, 0, -0.028);
    this.swordBladeGroup.add(bladeSpine);

    // Recessed mechanical fuller groove & subtle silver-magenta accent inlay near ricasso
    const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.75, 0.062), this.darkGunmetalMat);
    fuller.position.set(0.04, 1.15, 0);
    this.swordBladeGroup.add(fuller);

    for (let i = 0; i < 3; i++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.072), this.magentaMat);
      vent.position.set(-0.11, 0.36 + i * 0.16, 0);
      this.swordBladeGroup.add(vent);
    }

    // Glowing Magenta Plasma Cutting Edge Aura (ignites dynamically when slashing!)
    const auraShape = new THREE.Shape();
    auraShape.moveTo(0.18, 0.18);
    auraShape.lineTo(0.34, 0.18);
    auraShape.lineTo(0.32, 2.02);
    auraShape.quadraticCurveTo(0.26, 2.75, -0.08, 3.22);
    auraShape.lineTo(0.06, 2.55);
    auraShape.lineTo(0.16, 1.85);
    auraShape.closePath();
    const auraMesh = new THREE.Mesh(new THREE.ShapeGeometry(auraShape), this.plasmaEdgeMat);
    auraMesh.position.set(0, 0, 0.01);
    this.swordBladeGroup.add(auraMesh);

    this.weaponRig.add(this.swordBladeGroup);
  }

  /**
   * 1:1 CSM Prop-Scale Ride Booker GUN MODE Parts (ガンモード):
   * Built in local Book space so when the Book rotates -90° around Z into Horizontal Gun Orientation
   * (x_world = y_local, y_world = -x_local):
   * - Local +Y becomes FORWARD (+X muzzle direction)
   * - Local +X becomes DOWNWARD (-Y pistol grip & trigger direction)
   * - Local -X becomes UPWARD (+Y top Ride Marker sight rail direction)!
   */
  private buildCsmGunParts() {
    // 1. Chamfered Silver & Black Sci-Fi Booker Muzzle Shroud extending from local +Y (front of horizontal gun!)
    this.gunMuzzleGroup.position.set(0.0, 0.74, -0.02);

    // Sculpted silver outer barrel shroud
    const shroudShape = new THREE.Shape();
    shroudShape.moveTo(-0.34, 0);
    shroudShape.lineTo(0.34, 0);
    shroudShape.lineTo(0.32, 0.92);
    shroudShape.lineTo(0.22, 1.14);
    shroudShape.lineTo(-0.18, 1.14);
    shroudShape.lineTo(-0.28, 0.96);
    shroudShape.closePath();

    const shroudGeo = new THREE.ExtrudeGeometry(shroudShape, {
      depth: 0.2,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.018,
      bevelSegments: 3
    });
    const shroudMesh = new THREE.Mesh(shroudGeo, this.silverMetalMat);
    shroudMesh.position.set(0, 0, -0.1);
    shroudMesh.castShadow = true;
    shroudMesh.userData = { interactType: 'RIDE_BOOKER' };
    this.gunMuzzleGroup.add(shroudMesh);
    this.interactiveMeshes.push(shroudMesh);

    // Matte-black upper/lower barrel side cladding + cooling vent slots
    const barrelCore = new THREE.Mesh(this.createBeveledPlate(0.36, 1.06, 0.25, 0.03), this.matteBlackMat);
    barrelCore.position.set(0.04, 0.56, -0.125);
    this.gunMuzzleGroup.add(barrelCore);

    // Top Ride Marker Sight Rail (local -X edge = TOP +Y of horizontal gun!)
    const topSight = new THREE.Mesh(this.createBeveledPlate(0.14, 0.88, 0.14, 0.02), this.matteBlackMat);
    topSight.position.set(-0.34, 0.44, -0.07);
    this.gunMuzzleGroup.add(topSight);

    const sightGem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.08), this.emeraldGemMat);
    sightGem.position.set(-0.41, 0.74, 0);
    this.gunMuzzleGroup.add(sightGem);

    // Deep recessed circular chrome bore + magenta energy emitter inside muzzle tip!
    const muzzlePipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.14, 0.26, 20),
      this.darkGunmetalMat
    );
    muzzlePipe.position.set(0.02, 1.14, 0);
    this.gunMuzzleGroup.add(muzzlePipe);

    const muzzleRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.07, 20),
      this.silverMetalMat
    );
    muzzleRim.position.set(0.02, 1.24, 0);
    this.gunMuzzleGroup.add(muzzleRim);

    // Plasma blast muzzle flash star/ring (fires on trigger pull!)
    const flashRing = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.34, 24), this.muzzleGlowMat);
    flashRing.rotation.x = Math.PI / 2;
    flashRing.position.set(0.02, 1.32, 0);
    this.gunMuzzleGroup.add(flashRing);

    this.weaponRig.add(this.gunMuzzleGroup);

    // 2. Ergonomic Folded Pistol Grip + Full Curved Knuckle Guard extending from local +X (BOTTOM -Y of horizontal gun!)
    this.gunGripGroup.position.set(0.46, -0.32, -0.02);

    const pistolGrip = new THREE.Mesh(this.createBeveledPlate(0.92, 0.3, 0.16, 0.04), this.matteBlackMat);
    pistolGrip.position.set(0.46, -0.12, -0.08);
    pistolGrip.rotation.z = -0.26; // natural 75° backward-raked ergonomic pistol grip angle!
    pistolGrip.castShadow = true;
    pistolGrip.userData = { interactType: 'RIDE_BOOKER' };
    this.gunGripGroup.add(pistolGrip);
    this.interactiveMeshes.push(pistolGrip);

    // Silver grip butt cap & backstrap accent
    const gripButt = new THREE.Mesh(this.createBeveledPlate(0.12, 0.34, 0.18, 0.03), this.silverMetalMat);
    gripButt.position.set(0.92, -0.24, -0.09);
    gripButt.rotation.z = -0.26;
    this.gunGripGroup.add(gripButt);

    // Full Curved Silver Protective Trigger/Knuckle Guard Bow (curves forward under the receiver!)
    const gunBow = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.84, -0.08, 0),
      new THREE.Vector3(0.76, 0.36, 0),
      new THREE.Vector3(0.34, 0.56, 0),
      new THREE.Vector3(-0.02, 0.48, 0)
    ]);
    const gunBowMesh = new THREE.Mesh(
      new THREE.TubeGeometry(gunBow, 18, 0.042, 10, false),
      this.silverMetalMat
    );
    this.gunGripGroup.add(gunBowMesh);

    // Curved Magenta Gun Trigger tucked cleanly inside the guard
    const gunTrigger = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.06), this.magentaMat);
    gunTrigger.position.set(0.24, 0.16, 0);
    gunTrigger.rotation.z = 0.35;
    this.gunGripGroup.add(gunTrigger);

    this.weaponRig.add(this.gunGripGroup);
  }

  // ==================== PUBLIC API ====================

  public setMode(mode: RideBookerMode) {
    this.mode = mode;
    this.actionType = 'NONE';
    this.returnAfterAction = false;
  }

  public getMode(): RideBookerMode {
    return this.mode;
  }

  /**
   * Manual Interactive Sword Slash (Scheme A — triggered when clicking the 3D Sword or Attack button!).
   * Alternates slash direction on consecutive taps for fluid combo feel.
   */
  public triggerManualSlash() {
    this.mode = 'SWORD';
    this.slashDir *= -1;
    this.actionType = 'SLASH_SWING';
    this.actionAge = 0;
    this.returnAfterAction = false;
  }

  /**
   * Manual Interactive Gun Shot (Scheme A — supports rapid-fire clicking in Gun Mode!).
   */
  public triggerManualShot() {
    this.mode = 'GUN';
    this.actionType = 'GUN_SHOT';
    this.actionAge = 0;
    this.returnAfterAction = false;
  }

  /**
   * Manual Interactive Card Draw Pop (Scheme A — slides top card out of open Book!).
   */
  public triggerCardDrawAnim() {
    this.mode = 'BOOK_OPEN';
    this.actionType = 'CARD_DRAW';
    this.actionAge = 0;
    this.returnAfterAction = true;
  }

  /**
   * Automatic combat choreography triggered on ATTACK RIDE: SLASH card!
   */
  public triggerSlashAttack() {
    this.mode = 'SWORD';
    this.slashDir = 1;
    this.actionType = 'SLASH_COMBO';
    this.actionAge = 0;
    this.returnAfterAction = true;
  }

  /**
   * Automatic combat choreography triggered on ATTACK RIDE: BLAST card!
   */
  public triggerBlastAttack() {
    this.mode = 'GUN';
    this.actionType = 'BLAST_COMBO';
    this.actionAge = 0;
    this.returnAfterAction = true;
  }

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
        if (!mat || mat === this.plasmaEdgeMat || mat === this.muzzleGlowMat) continue;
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

  private applyPoseImmediate() {
    this.weaponRig.position.copy(this.holsterPos);
    this.weaponRig.rotation.copy(this.holsterRot);
    this.weaponRig.scale.setScalar(this.holsterScale);
    this.swordHiltGroup.visible = false;
    this.swordBladeGroup.visible = false;
    this.gunGripGroup.visible = false;
    this.gunMuzzleGroup.visible = false;
  }

  public update(dt: number, elapsed: number) {
    if (!this.root.visible) return;

    const targetShowcase = this.mode === 'HOLSTERED' ? 0 : 1;
    const targetBookOpen = this.mode === 'BOOK_OPEN' ? 1 : 0;
    const targetSword = this.mode === 'SWORD' ? 1 : 0;
    const targetGun = this.mode === 'GUN' ? 1 : 0;

    const damp = 1 - Math.exp(-10 * dt);
    this.showcaseT = THREE.MathUtils.lerp(this.showcaseT, targetShowcase, damp);
    this.bookOpenT = THREE.MathUtils.lerp(this.bookOpenT, targetBookOpen, damp);
    this.swordT = THREE.MathUtils.lerp(this.swordT, targetSword, damp);
    this.gunT = THREE.MathUtils.lerp(this.gunT, targetGun, damp);

    // 1. Hinged Pearl-White Front Cover opens cleanly to ~108° in BOOK_OPEN mode
    this.coverPivot.rotation.y = -this.bookOpenT * 1.88;

    // 2. CSM Sword Parts smooth unfold & telescope (71cm prop proportions!)
    const swVis = this.swordT > 0.03;
    this.swordHiltGroup.visible = swVis;
    this.swordBladeGroup.visible = swVis;
    if (swVis) {
      const sScale = THREE.MathUtils.clamp(this.swordT * 1.15, 0.001, 1);
      this.swordHiltGroup.scale.set(sScale, sScale, sScale);
      this.swordHiltGroup.position.y = THREE.MathUtils.lerp(-0.2, -0.76, this.swordT);
      this.swordBladeGroup.scale.set(sScale, THREE.MathUtils.clamp(this.swordT, 0.001, 1), sScale);
      this.swordBladeGroup.position.y = THREE.MathUtils.lerp(0.1, 0.74, this.swordT);
    }

    // 3. CSM Gun Parts smooth fold-out & muzzle extension
    const gnVis = this.gunT > 0.03;
    this.gunGripGroup.visible = gnVis;
    this.gunMuzzleGroup.visible = gnVis;
    if (gnVis) {
      const gScale = THREE.MathUtils.clamp(this.gunT * 1.15, 0.001, 1);
      this.gunGripGroup.scale.setScalar(gScale);
      this.gunMuzzleGroup.scale.set(gScale, THREE.MathUtils.clamp(this.gunT, 0.001, 1), gScale);
      this.gunMuzzleGroup.position.y = THREE.MathUtils.lerp(0.15, 0.74, this.gunT);
    }

    // Default resting card inside open book
    this.drawnCardMeshGroup.position.set(0.04, 0, 0.02);
    this.drawnCardMeshGroup.rotation.set(0, 0, 0);

    let plasmaAlpha = this.swordT > 0.7 ? (0.18 + Math.sin(elapsed * 8) * 0.08) * this.swordT : 0;
    let muzzleAlpha = 0;

    // 4. Base Showcase Poses (cleanly framed inside 45° / FRONT views!)
    const targetPos = new THREE.Vector3(0.24, 0.06, 1.65);
    const targetRot = new THREE.Euler(0, 0, 0);
    let targetScale = 0.92;

    if (this.mode === 'BOOK_OPEN') {
      targetPos.set(0.54, 0.16, 1.72);
      targetRot.set(0.06, 0.18 + Math.sin(elapsed * 1.4) * 0.12, 0);
      targetScale = 0.96;
    } else if (this.mode === 'SWORD') {
      // Heroic diagonal showcase angle keeping both 71cm CSM blade tip & knuckle bow hilt cleanly above bottom drawer!
      targetPos.set(0.52, -0.34, 1.38);
      targetRot.set(0.1, -0.22 + Math.sin(elapsed * 1.6) * 0.1, 0.72);
      targetScale = 0.53;
    } else if (this.mode === 'GUN') {
      // Rotate -90° around Z so local +Y muzzle points FORWARD (+X), local +X grip points DOWN (-Y), local -X sight points UP (+Y)!
      targetPos.set(-0.08, 0.38, 1.68);
      targetRot.set(0.06, -0.24 + Math.sin(elapsed * 1.6) * 0.08, -Math.PI / 2);
      targetScale = 0.78;
    }

    // 5. Interactive Combat & Action Animations!
    if (this.actionType === 'SLASH_SWING' || this.actionType === 'SLASH_COMBO') {
      this.actionAge += dt;
      const d = this.slashDir;
      const holdEnd = this.actionType === 'SLASH_COMBO' ? 2.15 : 0.92;

      if (this.actionAge < 0.24) {
        // Snappy wind-up!
        const u = this.actionAge / 0.24;
        targetPos.set(0.65 * d, 0.15, 1.55);
        targetRot.set(0.24, -0.45 * d, -0.65 * d - 0.55 * u * d);
        plasmaAlpha = 0.45 + u * 0.4;
      } else if (this.actionAge < 0.58) {
        // High-speed diagonal slash cut!
        const u = (this.actionAge - 0.24) / 0.34;
        const ease = 1 - Math.pow(1 - u, 3);
        targetPos.set(THREE.MathUtils.lerp(0.65 * d, -0.65 * d, ease), THREE.MathUtils.lerp(0.15, -0.65, ease), 1.75);
        targetRot.set(
          0.18,
          THREE.MathUtils.lerp(-0.45 * d, 0.65 * d, ease),
          THREE.MathUtils.lerp(-1.2 * d, 1.48 * d, ease)
        );
        plasmaAlpha = 0.95;
      } else if (this.actionAge < holdEnd) {
        // Follow-through pose smoothly recovering
        const u = Math.min(1, (this.actionAge - 0.58) / 0.34);
        targetPos.set(THREE.MathUtils.lerp(-0.65 * d, 0.52, u), THREE.MathUtils.lerp(-0.45, -0.34, u), 1.44);
        targetRot.set(0.1, THREE.MathUtils.lerp(0.65 * d, -0.22, u), THREE.MathUtils.lerp(1.48 * d, 0.72, u));
        plasmaAlpha = (1 - u * 0.65) * 0.65;
      } else {
        this.actionType = 'NONE';
        if (this.returnAfterAction) {
          this.mode = 'HOLSTERED';
          this.returnAfterAction = false;
        }
      }
    } else if (this.actionType === 'GUN_SHOT') {
      this.actionAge += dt;
      if (this.actionAge < 0.34) {
        const recoil = Math.exp(-this.actionAge * 14.0);
        targetPos.set(-0.08 - recoil * 0.24, 0.38 + recoil * 0.1, 1.7);
        targetRot.set(0.06, -0.24, -Math.PI / 2 + recoil * 0.24);
        muzzleAlpha = this.actionAge < 0.11 ? (1 - this.actionAge / 0.11) * 0.95 : 0;
      } else {
        this.actionType = 'NONE';
      }
    } else if (this.actionType === 'BLAST_COMBO') {
      this.actionAge += dt;
      if (this.actionAge < 1.95) {
        const shotCycle = (this.actionAge - 0.35) / 0.36;
        const inBurst = this.actionAge >= 0.35 && this.actionAge <= 1.48;
        const frac = shotCycle - Math.floor(shotCycle);
        const recoil = inBurst ? Math.exp(-frac * 9.5) : 0;
        targetPos.set(-0.08 - recoil * 0.24, 0.38 + recoil * 0.1, 1.68);
        targetRot.set(0.06, -0.24, -Math.PI / 2 + recoil * 0.24);
        muzzleAlpha = inBurst && frac < 0.24 ? (1 - frac / 0.24) * 0.95 : 0;
      } else {
        this.actionType = 'NONE';
        if (this.returnAfterAction) {
          this.mode = 'HOLSTERED';
          this.returnAfterAction = false;
        }
      }
    } else if (this.actionType === 'CARD_DRAW') {
      this.actionAge += dt;
      if (this.actionAge < 0.52) {
        const u = Math.min(1, this.actionAge / 0.42);
        const ease = 1 - Math.pow(1 - u, 3);
        this.drawnCardMeshGroup.position.set(0.04, ease * 1.15, 0.04 + ease * 0.32);
        this.drawnCardMeshGroup.rotation.x = -ease * 0.22;
      } else {
        this.actionType = 'NONE';
        if (this.returnAfterAction) {
          this.mode = 'HOLSTERED';
          this.returnAfterAction = false;
        }
      }
    }

    this.plasmaEdgeMat.opacity = plasmaAlpha;
    this.muzzleGlowMat.opacity = muzzleAlpha;

    // 6. Smoothly blend between Left-Hip Holster and Showcase/Combat pose
    const s = this.showcaseT;
    this.weaponRig.position.lerpVectors(this.holsterPos, targetPos, s);
    this.weaponRig.rotation.set(
      THREE.MathUtils.lerp(this.holsterRot.x, targetRot.x, s),
      THREE.MathUtils.lerp(this.holsterRot.y, targetRot.y, s),
      THREE.MathUtils.lerp(this.holsterRot.z, targetRot.z, s)
    );
    this.weaponRig.scale.setScalar(THREE.MathUtils.lerp(this.holsterScale, targetScale, s));
  }
}
