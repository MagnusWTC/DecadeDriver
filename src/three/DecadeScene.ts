import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { DecadriverModel } from './DecadriverModel';
import { KTouchModel } from './KTouchModel';
import { RideBooker3D, RideBookerMode } from './RideBooker3D';
import { HologramFX } from './HologramFX';
import { AuroraCurtainFX } from './shaders/AuroraCurtainShader';
import { CmyBarcodeGhostFX } from './shaders/CmyBarcodeGhostFX';
import { CinematicDirector } from './CinematicDirector';
import {
  CameraPreset,
  DeviceMode,
  DimensionStageId,
  DriverEdition,
  DriverPhase,
  RiderCard
} from '../types/rider';
import { RIDER_CARDS } from '../data/cards';
import { KTouchKeySpec } from '../data/ktouch';
import { getCardBackTexture, getCardFrontTexture } from '../textures/cardTexture';
import { soundEngine } from '../audio/soundEngine';
import { haptics } from '../utils/haptics';
import { adaptPointerEventForStage, clientToStagePoint } from '../utils/orientation';

export interface SceneCallbacks {
  onPhaseChange: (phase: DriverPhase) => void;
  onCardChange: (card: RiderCard | null) => void;
  onEditionChange: (edition: DriverEdition) => void;
  onDeviceModeChange?: (mode: DeviceMode) => void;
  onRideBookerModeChange?: (mode: RideBookerMode) => void;
  onKTouchStateChange?: (state: {
    litCount: number;
    totalRiders: number;
    transformed: boolean;
    autoRunning: boolean;
  }) => void;
  onStageChange?: (stage: DimensionStageId) => void;
  onEasterEggQuote?: (quoteIndex: number) => void;
  onCsmBgmClick: () => void;
  onCsmVoiceClick: () => void;
  onAnnouncement: (title: string, subtitle: string, color: string) => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  HERO: { pos: [1.55, 0.55, 6.15], target: [-0.22, -0.16, 0] },
  FRONT: { pos: [0, 0.05, 5.85], target: [-0.15, -0.16, 0] },
  SLOT: { pos: [0.35, 2.7, 3.6], target: [0, 0.55, 0] },
  SIDE: { pos: [4.6, 0.55, 2.75], target: [0, -0.1, -0.5] },
  WIDE: { pos: [2.8, 1.35, 8.2], target: [-0.15, 0.05, 1.5] }
};

export class DecadeScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private composer!: EffectComposer;

  private driver!: DecadriverModel;
  private kTouch!: KTouchModel;
  private rideBooker3D!: RideBooker3D;
  private fx!: HologramFX;
  private cmyGhost!: CmyBarcodeGhostFX;
  private auroraCurtain!: AuroraCurtainFX;
  private cinematic = new CinematicDirector();
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private backRimLight!: THREE.DirectionalLight;
  private accentRimLight!: THREE.PointLight;
  private floorMat!: THREE.MeshStandardMaterial;
  private bloomPass!: UnrealBloomPass;
  private smoothedAudio = { bass: 0, mid: 0, high: 0, total: 0 };
  private baseAccentIntensity = 0.85;
  private currentStage: DimensionStageId = 'STUDIO';
  private deviceMode: DeviceMode = 'CLASSIC';
  private pendingDeviceMode: DeviceMode | null = null;
  private rigDimensionFade = 1;
  private kTouchAutoTimer: number | null = null;
  private kTouchAutoToken = 0;
  private kTouchAutoRunning = false;
  private driverZOffset = 0;
  private cloakTimer: number | null = null;
  private farImpactTimer: number | null = null;

  // 3D Physical Card Mesh currently loaded/inserting
  private activeCardMesh: THREE.Mesh | null = null;
  private activeCard: RiderCard | null = null;

  // Animation states
  private phase: DriverPhase = 'CLOSED';
  private targetOpen = 0;
  private currentOpen = 0;

  // Card slide animation inside cardMountGroup
  private cardAnimProgress = 0;
  private cardAnimMode: 'NONE' | 'INSERT' | 'EJECT' = 'NONE';
  private pendingTransformTimer: number | null = null;
  private insertionToken = 0;
  private prefixPlayedForCardId: string | null = null;

  // Camera transition
  private camLerpActive = false;
  private camTargetPos = new THREE.Vector3();
  private camTargetLook = new THREE.Vector3();
  private currentPreset: CameraPreset = 'HERO';
  private hasLeftSidebar = false;
  private forcedLandscape = false;
  private lastResizeWidth = 0;
  private shakeIntensity = 0;

  // Pointer & Direct 3D Handle Dragging
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private draggingHandle: 'LEFT' | 'RIGHT' | null = null;
  private dragStartX = 0;
  private dragStartOpen = 0;
  private dragMoved = false;

  private rafId = 0;
  private clock = new THREE.Clock();
  private disposed = false;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.initRenderer();
    this.initScene();
    this.initPostProcessing();
    this.initEvents();
    this.animate();
  }

  private initRenderer() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.lastResizeWidth = w;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);
  }

  private initScene() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#07070d');
    this.scene.fog = new THREE.FogExp2('#07070d', 0.042);

    // Studio metallic environment map for photorealistic chrome & pearl-white clearcoat!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 0.72;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
    const initialCam = this.computeResponsiveCamera('HERO', w, h);
    this.camera.position.copy(initialCam.pos);

    const orbitDom = this.createOrbitDomProxy(this.renderer.domElement);
    this.controls = new OrbitControls(this.camera, orbitDom);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.minDistance = 2.4;
    this.controls.maxDistance = 28;
    this.controls.maxPolarAngle = Math.PI * 0.85;
    this.controls.target.copy(initialCam.target);
    this.controls.addEventListener('start', () => {
      this.camLerpActive = false;
      this.cinematic.cancel();
    });

    // Three-point collector studio lights
    const hemi = new THREE.HemisphereLight('#d8e2ff', '#1a0a18', 0.55);
    this.hemiLight = hemi;
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#ffffff', 2.2);
    keyLight.position.set(3.5, 5.2, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    this.keyLight = keyLight;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight('#93c5fd', 0.85);
    fillLight.position.set(-4.5, 2.0, 3.0);
    this.fillLight = fillLight;
    this.scene.add(fillLight);

    const backRim = new THREE.DirectionalLight('#ff1f7a', 1.45);
    backRim.position.set(0, 3.2, -5.0);
    this.backRimLight = backRim;
    this.scene.add(backRim);

    this.accentRimLight = new THREE.PointLight('#cbd5e1', 0.85, 10, 1.6);
    this.accentRimLight.position.set(0, -1.2, 2.2);
    this.scene.add(this.accentRimLight);

    // Subtle dark reflective studio pedestal floor
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#090912',
      metalness: 0.6,
      roughness: 0.35
    });
    this.floorMat = floorMat;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -1.68, 0);
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Build 1:1 Decadriver, 1:1 K-Touch, 1:1 Articulated RideBooker3D, CMY Ghost FX, Hologram FX & GLSL Aurora Curtain
    this.driver = new DecadriverModel();
    this.scene.add(this.driver.root);

    this.kTouch = new KTouchModel();
    this.kTouch.setMounted(false);
    this.scene.add(this.kTouch.root);

    this.rideBooker3D = new RideBooker3D();
    this.scene.add(this.rideBooker3D.root);

    this.fx = new HologramFX();
    this.scene.add(this.fx.root);

    this.cmyGhost = new CmyBarcodeGhostFX();
    this.scene.add(this.cmyGhost.root);

    this.auroraCurtain = new AuroraCurtainFX();
    this.scene.add(this.auroraCurtain.root);

    // Pre-compile all custom GLSL shaders & models at full opacity so first activation has 0ms stall!
    this.auroraCurtain.root.visible = true;
    this.cmyGhost.root.visible = true;
    this.kTouch.root.visible = true;
    this.renderer.compile(this.scene, this.camera);
    this.auroraCurtain.root.visible = false;
    this.cmyGhost.root.visible = false;
    this.kTouch.setMounted(false);
  }

  private initPostProcessing() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.28, 0.88);
    this.bloomPass = bloom;
    this.composer.addPass(bloom);
    this.composer.addPass(new OutputPass());
  }

  private initEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('resize', this.onResize);
  }

  /**
   * Transparent DOM proxy for OrbitControls so pointer coordinates automatically transform
   * into stage-local coordinates whenever CSS forced-landscape mode is active.
   */
  private createOrbitDomProxy(dom: HTMLCanvasElement): HTMLElement {
    const listenerMap = new WeakMap<EventListenerOrEventListenerObject, EventListener>();
    const getForced = () => this.forcedLandscape;

    return new Proxy(dom, {
      get(target, prop) {
        if (prop === 'addEventListener') {
          return (
            type: string,
            listener: EventListenerOrEventListenerObject | null,
            options?: boolean | AddEventListenerOptions
          ) => {
            if (!listener) return;
            if (
              type === 'pointerdown' ||
              type === 'pointermove' ||
              type === 'pointerup' ||
              type === 'pointercancel'
            ) {
              const wrapped: EventListener = (evt) => {
                const adapted = getForced()
                  ? adaptPointerEventForStage(evt as PointerEvent, true)
                  : evt;
                if (typeof listener === 'function') {
                  listener.call(target, adapted);
                } else {
                  listener.handleEvent(adapted);
                }
              };
              listenerMap.set(listener, wrapped);
              target.addEventListener(type, wrapped, options);
              return;
            }
            target.addEventListener(type, listener, options);
          };
        }
        if (prop === 'removeEventListener') {
          return (
            type: string,
            listener: EventListenerOrEventListenerObject | null,
            options?: boolean | EventListenerOptions
          ) => {
            if (!listener) return;
            const wrapped = listenerMap.get(listener);
            target.removeEventListener(type, wrapped ?? listener, options);
          };
        }
        const val = Reflect.get(target, prop, target);
        return typeof val === 'function' ? val.bind(target) : val;
      }
    });
  }

  public setForcedLandscape(forced: boolean) {
    if (this.forcedLandscape === forced) return;
    this.forcedLandscape = forced;
    this.resizeRenderer(true);
  }

  private updatePointerNDC(e: PointerEvent) {
    if (this.forcedLandscape) {
      const pt = clientToStagePoint(e.clientX, e.clientY, true);
      const w = this.container.clientWidth || pt.stageWidth;
      const h = this.container.clientHeight || pt.stageHeight;
      this.pointer.x = (pt.x / Math.max(1, w)) * 2 - 1;
      this.pointer.y = -(pt.y / Math.max(1, h)) * 2 + 1;
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private isKTouchMode(): boolean {
    return this.deviceMode === 'KTOUCH' || this.deviceMode === 'KTOUCH_21';
  }

  private getHitTargets(): THREE.Object3D[] {
    if (this.isKTouchMode()) {
      return [...this.kTouch.interactiveMeshes, ...this.rideBooker3D.interactiveMeshes];
    }
    const list = [...this.driver.interactiveMeshes, ...this.rideBooker3D.interactiveMeshes];
    if (this.activeCardMesh) {
      list.push(this.activeCardMesh);
    }
    return list;
  }

  private onPointerMove = (e: PointerEvent) => {
    this.updatePointerNDC(e);

    // Handle active direct 3D handle drag!
    if (this.draggingHandle) {
      const stagePt = clientToStagePoint(e.clientX, e.clientY, this.forcedLandscape);
      const dxPx = stagePt.x - this.dragStartX;
      if (Math.abs(dxPx) > 4) this.dragMoved = true;

      // Pulling LEFT handle leftward (-dx) opens; pulling RIGHT handle rightward (+dx) opens!
      const sign = this.draggingHandle === 'RIGHT' ? 1 : -1;
      const isNarrow = (this.container.clientWidth || window.innerWidth) <= 768;
      const deltaOpen = (dxPx * sign) / (isNarrow ? 82 : 145);
      const nextOpen = THREE.MathUtils.clamp(this.dragStartOpen + deltaOpen, 0, 1);

      this.currentOpen = nextOpen;
      this.targetOpen = nextOpen;
      this.driver.setOpenAmount(nextOpen);
      return;
    }

    // Hover raycast feedback
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.getHitTargets(), false);

    if (hits.length > 0) {
      const type = hits[0].object.userData.interactType;
      if (type === 'KTOUCH_SCREEN') {
        const key = hits[0].uv ? this.kTouch.hitTestUV(hits[0].uv) : null;
        this.kTouch.setHoveredKey(key?.id ?? null);
        this.renderer.domElement.style.cursor = key ? 'pointer' : 'default';
        return;
      }
      if (type === 'HANDLE') {
        const side = hits[0].object.userData.side as 'LEFT' | 'RIGHT';
        this.driver.setHoverSide(side);
        this.renderer.domElement.style.cursor = 'grab';
        return;
      }
      if (type === 'CARD' && this.currentOpen > 0.7) {
        this.driver.setHoverSide(null);
        this.renderer.domElement.style.cursor = 'pointer';
        return;
      }
      if (type === 'SLOT' || type === 'CSM_BGM' || type === 'CSM_VOICE' || type === 'LENS' || type === 'RIDE_BOOKER') {
        this.driver.setHoverSide(type === 'SLOT' ? 'SLOT' : null);
        this.renderer.domElement.style.cursor = 'pointer';
        return;
      }
    }

    this.kTouch.setHoveredKey(null);
    this.driver.setHoverSide(null);
    this.renderer.domElement.style.cursor = 'default';
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    soundEngine.unlock();
    this.updatePointerNDC(e);

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.getHitTargets(), false);
    if (hits.length === 0) return;

    const hit = hits[0].object;
    const type = hit.userData.interactType;

    if (type === 'KTOUCH_SCREEN' && hits[0].uv) {
      const key = this.kTouch.hitTestUV(hits[0].uv);
      if (key) {
        this.stopKTouchAuto();
        this.pressKTouchKey(key);
      }
      return;
    }

    if (type === 'RIDE_BOOKER') {
      const curMode = this.rideBooker3D.getMode();
      if (curMode === 'HOLSTERED') {
        this.setRideBookerMode('BOOK_OPEN');
      } else {
        this.triggerRideBookerAction();
      }
      return;
    }

    if (type === 'HANDLE') {
      const side = hit.userData.side as 'LEFT' | 'RIGHT';
      const stagePt = clientToStagePoint(e.clientX, e.clientY, this.forcedLandscape);
      this.draggingHandle = side;
      this.dragStartX = stagePt.x;
      this.dragStartOpen = this.currentOpen;
      this.dragMoved = false;
      this.controls.enabled = false;
      this.renderer.domElement.style.cursor = 'grabbing';
      return;
    }

    if (type === 'CARD' && this.currentOpen > 0.7 && this.cardAnimMode === 'NONE') {
      this.ejectCard();
      return;
    }

    if (type === 'CSM_BGM') {
      this.callbacks.onCsmBgmClick();
      return;
    }

    if (type === 'CSM_VOICE') {
      this.callbacks.onCsmVoiceClick();
      return;
    }

    if (type === 'LENS' && this.phase === 'TRANSFORMED' && this.activeCard) {
      // Replay full Rider transformation cry & shockwave!
      this.triggerHenshinBlast(this.activeCard, false);
    }
  };

  private onPointerUp = () => {
    if (!this.draggingHandle) return;
    this.controls.enabled = true;
    this.renderer.domElement.style.cursor = 'default';

    const wasClick = !this.dragMoved;
    this.draggingHandle = null;

    if (wasClick) {
      // Quick click toggles Open <-> Close!
      if (this.currentOpen < 0.5) {
        this.openDriver();
      } else {
        this.closeDriver();
      }
      return;
    }

    // Drag release detent threshold
    const threshold = this.dragStartOpen < 0.5 ? 0.35 : 0.65;
    if (this.currentOpen >= threshold) {
      this.openDriver(true);
    } else {
      this.closeDriver(true);
    }
  };

  public setHasLeftSidebar(hasSidebar: boolean) {
    if (this.hasLeftSidebar === hasSidebar) return;
    this.hasLeftSidebar = hasSidebar;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const next = this.computeResponsiveCamera(this.currentPreset, w, h);
    this.camTargetPos.copy(next.pos);
    this.camTargetLook.copy(next.target);
    this.camLerpActive = true;
  }

  private computeResponsiveCamera(
    preset: CameraPreset,
    w: number,
    h: number,
    openAmount = this.targetOpen
  ) {
    const cfg = CAMERA_PRESETS[preset];
    const basePos = new THREE.Vector3(...cfg.pos);
    const baseTarget = new THREE.Vector3(...cfg.target);
    const aspect = w / Math.max(1, h);

    // Exact horizontal FOV framing for closed vs fully-opened Decadriver (Classic White & Neo Magenta)
    const vFovRad = THREE.MathUtils.degToRad(this.camera?.fov ?? 40);
    const tanHalfH = Math.tan(vFovRad * 0.5) * Math.max(aspect, 0.35);
    const openFactor = this.isKTouchMode() ? 0 : THREE.MathUtils.clamp(openAmount, 0, 1);
    const desiredHalfWidth = THREE.MathUtils.lerp(2.42, 3.38, openFactor);
    const requiredFitDist = desiredHalfWidth / tanHalfH;

    if (aspect < 1.0) {
      // Portrait mobile & portrait tablet: dynamically pull back & square up when belt opens so both handles stay fully visible!
      const baseScale = THREE.MathUtils.clamp(1.22 / Math.max(aspect, 0.38), 1.18, 2.55);
      baseTarget.x = 0;
      baseTarget.y = preset === 'SLOT' ? 0.25 : THREE.MathUtils.lerp(-0.16, -0.05, openFactor);

      const offset = basePos.clone().sub(new THREE.Vector3(...cfg.target));
      // Slightly square the angle when wide-open on narrow phones for crisp symmetrical full-belt framing
      offset.x *= THREE.MathUtils.lerp(0.55, 0.24, openFactor);
      offset.multiplyScalar(baseScale);

      if (preset !== 'SIDE' && offset.length() < requiredFitDist) {
        offset.setLength(requiredFitDist);
      }

      return {
        pos: baseTarget.clone().add(offset),
        target: baseTarget
      };
    }

    if (!this.hasLeftSidebar) {
      // Landscape tablet / touch compact layout (no left sidebar): center cleanly and ensure 4:3 / 3:2 tablets never clip wide handles
      const scale = THREE.MathUtils.clamp(1.58 / Math.max(aspect, 1.0), 1.0, 1.42);
      baseTarget.x = 0;
      baseTarget.y = preset === 'SLOT' ? 0.35 : -0.12;
      const offset = basePos.clone().sub(new THREE.Vector3(...cfg.target));
      offset.multiplyScalar(scale);
      if (preset !== 'SIDE' && openFactor > 0.05 && offset.length() < requiredFitDist) {
        offset.setLength(requiredFitDist);
      }
      return {
        pos: baseTarget.clone().add(offset),
        target: baseTarget
      };
    }

    return { pos: basePos, target: baseTarget };
  }

  private reframeForBeltOpen(openAmount: number) {
    if (this.isKTouchMode()) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    if (aspect >= 1.35) return;

    this.cinematic.cancel();
    const next = this.computeResponsiveCamera(this.currentPreset, w, h, openAmount);
    this.camTargetPos.copy(next.pos);
    this.camTargetLook.copy(next.target);
    this.camLerpActive = true;
  }

  private onResize = () => {
    this.resizeRenderer(false);
  };

  private resizeRenderer(force: boolean) {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    // Ignore pure height-only resize caused by mobile virtual keyboard opening while typing in search!
    const activeTag = document.activeElement?.tagName;
    const isTypingInInput = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
    if (!force && isTypingInInput && Math.abs(w - this.lastResizeWidth) < 2) {
      return;
    }
    this.lastResizeWidth = w;

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);

    // Re-frame camera cleanly when rotating device or resizing between mobile & desktop
    const next = this.computeResponsiveCamera(this.currentPreset, w, h);
    this.camTargetPos.copy(next.pos);
    this.camTargetLook.copy(next.target);
    this.camLerpActive = true;
  }

  // ==================== PUBLIC DRIVER ACTIONS ====================

  public setEdition(edition: DriverEdition) {
    this.setDeviceMode(edition);
  }

  private applyRigDimensionFade(alpha: number) {
    this.rigDimensionFade = THREE.MathUtils.clamp(alpha, 0, 1);
    this.driver.setDimensionFade(this.rigDimensionFade);
    this.kTouch.setDimensionFade(this.rigDimensionFade);
    this.rideBooker3D.setDimensionFade(this.rigDimensionFade);
  }

  public setRideBookerMode(mode: RideBookerMode) {
    haptics.handleOpen();
    soundEngine.playRideBookerMorph();
    this.rideBooker3D.setMode(mode);
    this.callbacks.onRideBookerModeChange?.(mode);
  }

  /**
   * Scheme A Interactive Weapon Play:
   * - BOOK_OPEN: Draws a random authentic Rider Card from the open Ride Booker & inserts it into the Decadriver!
   * - SWORD: Executes an alternating 3D diagonal cross-slash swing with glowing plasma arcs & slash SFX!
   * - GUN: Pulls the trigger for an instant recoil blast with plasma bolts, muzzle flash & blast SFX!
   */
  public triggerRideBookerAction() {
    const mode = this.rideBooker3D.getMode();
    if (mode === 'HOLSTERED') {
      this.setRideBookerMode('BOOK_OPEN');
      return;
    }

    if (mode === 'SWORD') {
      haptics.henshinSlam();
      soundEngine.playRideBookerSlash();
      this.rideBooker3D.triggerManualSlash();
      this.fx.triggerManualSlashFX('#ff1f7a');
      this.shakeIntensity = 0.12;
      this.callbacks.onAnnouncement('ATTACK RIDE!', 'DECADE SLASH!  (卡盒剑斩击)', '#ff1f7a');
      return;
    }

    if (mode === 'GUN') {
      haptics.cardLock();
      soundEngine.playRideBookerBlast();
      this.rideBooker3D.triggerManualShot();
      this.fx.triggerManualGunShotFX('#ff1f7a');
      this.shakeIntensity = 0.095;
      this.callbacks.onAnnouncement('ATTACK RIDE!', 'DECADE BLAST!  (卡盒枪射击)', '#38bdf8');
      return;
    }

    if (mode === 'BOOK_OPEN') {
      const pool = RIDER_CARDS.filter(
        (c) => c.hasOriginalVoice && c.category === 'KAMEN_RIDE' && c.id !== this.activeCard?.id
      );
      const chosen =
        pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : RIDER_CARDS[0];

      haptics.cardLock();
      soundEngine.playCardDraw();
      this.rideBooker3D.triggerCardDrawAnim();
      this.callbacks.onAnnouncement(
        'RIDE BOOKER DRAW!',
        `随机抽取: ${chosen.nameCn} (${chosen.nameEn})`,
        chosen.glowColor
      );

      window.setTimeout(() => {
        if (this.disposed) return;
        this.callbacks.onRideBookerModeChange?.('HOLSTERED');
        this.insertCard(chosen, false);
      }, 420);
    }
  }

  /**
   * Switches seamlessly between CLASSIC (2009 White), NEO (2019 Magenta), KTOUCH (Complete Form),
   * and KTOUCH_21 (Complete 21) using ONE unified 4-stage silver-grey Aurora Curtain transition!
   */
  public setDeviceMode(mode: DeviceMode, options?: { autoActivateComplete?: boolean }) {
    const currentEffective = this.pendingDeviceMode ?? this.deviceMode;
    if (currentEffective === mode && !options?.autoActivateComplete) return;

    this.stopKTouchAuto();
    const startFade = this.rigDimensionFade;
    const startZ = this.driverZOffset;

    this.pendingDeviceMode = mode;
    this.callbacks.onDeviceModeChange?.(mode);
    if (mode === 'CLASSIC' || mode === 'NEO') {
      this.callbacks.onEditionChange(mode);
    } else {
      this.callbacks.onEditionChange(mode === 'KTOUCH_21' ? 'NEO' : 'CLASSIC');
    }

    // Prefetch K-Touch audio immediately if transitioning into K-Touch mode
    if (mode === 'KTOUCH' || mode === 'KTOUCH_21') {
      const files: string[] = ['effect_touch.mp3', 'effect_cancel.mp3'];
      const keys = this.kTouch.getVariant() === mode ? this.kTouch.getKeys() : [];
      keys.forEach((k) => {
        files.push(...k.tapClips);
        if (k.finalFormClips) files.push(...k.finalFormClips);
      });
      soundEngine.prefetchKTouchAudio(files);
    }

    haptics.tap();
    soundEngine.playEditionSwitch();

    this.auroraCurtain.trigger({
      duration: 2.85,
      onProgress: (p) => {
        if (p < 0.34) {
          // Phase 1 (0.08 -> 0.34): Old belt smoothly vanishes into the descending silver-grey curtain!
          const vanishT = THREE.MathUtils.smoothstep(p, 0.08, 0.34);
          this.applyRigDimensionFade(startFade * (1 - vanishT));
          this.driverZOffset = THREE.MathUtils.lerp(startZ, -0.38, vanishT);
        } else if (p < 0.72) {
          // Phase 2 (0.34 -> 0.72): Entire rig stays 100% HIDDEN inside the curtain while mode swaps silently!
          this.applyRigDimensionFade(0);
          this.driverZOffset = -0.38;
        } else if (p < 0.86) {
          // Phase 3 (0.72 -> 0.86): Curtain dissolves final wisps; new rig begins soft misty reveal (0 -> 0.38)
          const hintT = THREE.MathUtils.smoothstep(p, 0.72, 0.86);
          this.applyRigDimensionFade(hintT * 0.38);
          this.driverZOffset = THREE.MathUtils.lerp(-0.38, -0.18, hintT);
        } else {
          // Phase 4 (0.86 -> 1.00): Curtain is 100% GONE! New rig completes smooth solid reveal (0.38 -> 1.00)!
          const finalT = THREE.MathUtils.smoothstep(p, 0.86, 1.0);
          this.applyRigDimensionFade(THREE.MathUtils.lerp(0.38, 1.0, finalT));
          this.driverZOffset = THREE.MathUtils.lerp(-0.18, 0, finalT);
        }
      },
      onMidpoint: () => {
        const target = this.pendingDeviceMode ?? mode;
        this.deviceMode = target;
        this.fx.clearHoloCards();

        if (target === 'KTOUCH' || target === 'KTOUCH_21') {
          const matchingEd: DriverEdition = target === 'KTOUCH_21' ? 'NEO' : 'CLASSIC';
          this.driver.setEdition(matchingEd);
          this.driver.setBuckleHolstered(true);
          this.kTouch.setVariant(target);
          if (options?.autoActivateComplete) {
            this.kTouch.setCompleteActive();
          }
          // Mounted stays completely hidden (visible=false) because rigDimensionFade === 0!
          this.kTouch.setMounted(true);

          const files: string[] = [];
          this.kTouch.getKeys().forEach((k) => {
            files.push(...k.tapClips);
            if (k.finalFormClips) files.push(...k.finalFormClips);
          });
          soundEngine.prefetchKTouchAudio(files);

          this.baseAccentIntensity = target === 'KTOUCH_21' ? 1.55 : 1.15;
          this.accentRimLight.color.set(target === 'KTOUCH_21' ? '#facc15' : '#ff1f7a');
          this.backRimLight.color.set('#ff1f7a');
          this.setCameraPreset('FRONT');
          this.emitKTouchState();
        } else {
          this.driver.setBuckleHolstered(false);
          this.driver.setEdition(target);
          this.kTouch.setMounted(false);
          this.kTouch.resetSelection();
          this.baseAccentIntensity = target === 'NEO' ? 1.45 : 0.85;
          if (!this.activeCard) {
            this.accentRimLight.color.set(target === 'NEO' ? '#ff1f7a' : '#cbd5e1');
            this.accentRimLight.intensity = this.baseAccentIntensity;
          }
        }
        // Re-assert unified 0 opacity immediately after swap
        this.applyRigDimensionFade(0);
      },
      onComplete: () => {
        this.pendingDeviceMode = null;
        this.applyRigDimensionFade(1);
        if (this.isKTouchMode() && options?.autoActivateComplete) {
          this.spawnCompleteCardFan();
        }
        this.driverZOffset = 0;
      }
    });
  }

  private spawnCompleteCardFan() {
    const riderKeys = this.kTouch
      .getKeys()
      .filter((k) => k.kind === 'RIDER' && k.finalFormCardId)
      .sort((a, b) => (a.sequenceOrder ?? 99) - (b.sequenceOrder ?? 99));
    const fanCards: RiderCard[] = [];
    const seenIds = new Set<string>();
    for (const rk of riderKeys) {
      if (!rk.finalFormCardId || seenIds.has(rk.finalFormCardId)) continue;
      seenIds.add(rk.finalFormCardId);
      const found = RIDER_CARDS.find((c) => c.id === rk.finalFormCardId);
      if (found) fanCards.push(found);
    }
    const accent = this.kTouch.getVariant() === 'KTOUCH_21' ? '#facc15' : '#ff1f7a';
    this.fx.triggerCompleteFanFX(fanCards, accent);
  }

  private emitKTouchState() {
    const riderKeys = this.kTouch.getKeys().filter((k) => k.kind === 'RIDER');
    this.callbacks.onKTouchStateChange?.({
      litCount: Math.min(riderKeys.length, this.kTouch.getLitCount()),
      totalRiders: riderKeys.length,
      transformed: this.kTouch.isTransformed(),
      autoRunning: this.kTouchAutoRunning
    });
  }

  private pressKTouchKey(key: KTouchKeySpec) {
    const wasTransformed = this.kTouch.isTransformed();
    this.kTouch.markKeyPressed(key);

    if (key.kind === 'CANCEL') {
      haptics.tap();
      soundEngine.playKTouchClips(key.tapClips);
      this.fx.clearHoloCards();
      this.emitKTouchState();
      return;
    }

    if (key.kind === 'FINAL') {
      haptics.henshinSlam();
      soundEngine.playKTouchClips(key.tapClips);
      this.shakeIntensity = 0.16;

      this.spawnCompleteCardFan();
      const accent = this.kTouch.getVariant() === 'KTOUCH_21' ? '#facc15' : '#ff1f7a';

      if (this.cinematic.isEnabled()) {
        this.camLerpActive = false;
        this.cinematic.play('HENSHIN', this.camera.position, this.controls.target);
      }

      this.callbacks.onAnnouncement(
        'FINAL KAMEN RIDE!',
        this.kTouch.getVariant() === 'KTOUCH_21'
          ? 'DECADE COMPLETE 21!  (帝骑·神主牌21)'
          : 'DECADE COMPLETE!  (帝骑·神主牌)',
        accent
      );
      this.emitKTouchState();
      return;
    }

    if (wasTransformed) {
      // Already in Complete Form -> Summon this Rider's Final Form!
      haptics.cardLock();
      soundEngine.playKTouchClips(key.finalFormClips ?? key.tapClips);
      this.shakeIntensity = 0.08;
      const finalCard = key.finalFormCardId
        ? RIDER_CARDS.find((c) => c.id === key.finalFormCardId)
        : undefined;
      if (finalCard) {
        this.fx.triggerFinalFormSummonFX(finalCard);
      } else {
        this.fx.spawnShockwave(key.color, 2);
      }
      this.callbacks.onAnnouncement(
        'FINAL KAMEN RIDE!',
        `${key.finalFormNameEn ?? key.labelEn}!  (${key.finalFormNameCn ?? key.labelCn})`,
        key.color
      );
      this.emitKTouchState();
      return;
    }

    // Standard pre-transformation Rider crest touch
    haptics.tap();
    soundEngine.playKTouchClips(key.tapClips);
    this.fx.spawnShockwave(key.color, 1);
    this.accentRimLight.color.set(key.color);
    this.emitKTouchState();
  }

  /**
   * Choreographs the iconic TV-show sequential K-Touch tapping routine automatically!
   */
  public autoCompleteKTouch() {
    if (!this.isKTouchMode()) return;
    this.stopKTouchAuto();
    this.kTouch.resetSelection();
    this.kTouchAutoRunning = true;
    const myToken = ++this.kTouchAutoToken;
    this.emitKTouchState();

    const keys = this.kTouch.getKeys();
    const riderKeys = keys
      .filter((k) => k.kind === 'RIDER')
      .sort((a, b) => (a.sequenceOrder ?? 99) - (b.sequenceOrder ?? 99));
    const finalKey = keys.find((k) => k.kind === 'FINAL');
    const stepDelay = this.kTouch.getVariant() === 'KTOUCH_21' ? 380 : 420;

    const run = (idx: number) => {
      if (myToken !== this.kTouchAutoToken || !this.isKTouchMode()) return;
      if (idx < riderKeys.length) {
        this.pressKTouchKey(riderKeys[idx]);
        this.kTouchAutoTimer = window.setTimeout(() => run(idx + 1), stepDelay);
      } else if (finalKey) {
        this.kTouchAutoRunning = false;
        this.pressKTouchKey(finalKey);
      } else {
        this.kTouchAutoRunning = false;
        this.emitKTouchState();
      }
    };

    run(0);
  }

  public triggerKTouchFinalNow() {
    if (!this.isKTouchMode()) return;
    this.stopKTouchAuto();
    const finalKey = this.kTouch.getKeys().find((k) => k.kind === 'FINAL');
    if (finalKey) this.pressKTouchKey(finalKey);
  }

  public resetKTouch() {
    if (!this.isKTouchMode()) return;
    this.stopKTouchAuto();
    const cancelKey = this.kTouch.getKeys().find((k) => k.kind === 'CANCEL');
    if (cancelKey) this.pressKTouchKey(cancelKey);
  }

  public stopKTouchAuto() {
    this.kTouchAutoToken++;
    if (this.kTouchAutoTimer) {
      window.clearTimeout(this.kTouchAutoTimer);
      this.kTouchAutoTimer = null;
    }
    if (this.kTouchAutoRunning) {
      this.kTouchAutoRunning = false;
      this.emitKTouchState();
    }
  }

  private applyStageAtmosphere(stage: DimensionStageId) {
    this.currentStage = stage;
    this.fx.setStage(stage);

    if (stage === 'DIMENSION_RIFT') {
      this.scene.background = new THREE.Color('#0c0416');
      this.scene.fog = new THREE.FogExp2('#150526', 0.036);
      this.hemiLight.color.set('#f0abfc');
      this.hemiLight.groundColor.set('#1e082b');
      this.hemiLight.intensity = 0.68;
      this.keyLight.color.set('#fdf4ff');
      this.keyLight.intensity = 2.1;
      this.fillLight.color.set('#22d3ee');
      this.fillLight.intensity = 1.15;
      this.floorMat.color.set('#140721');
      this.floorMat.roughness = 0.24;
      this.floorMat.metalness = 0.78;
    } else if (stage === 'HIKARI_STUDIO') {
      this.scene.background = new THREE.Color('#16100d');
      this.scene.fog = new THREE.FogExp2('#16100d', 0.038);
      this.hemiLight.color.set('#ffe4c4');
      this.hemiLight.groundColor.set('#261710');
      this.hemiLight.intensity = 0.65;
      this.keyLight.color.set('#ffd9a8');
      this.keyLight.intensity = 2.45;
      this.fillLight.color.set('#f59e0b');
      this.fillLight.intensity = 0.72;
      this.floorMat.color.set('#1c1411');
      this.floorMat.roughness = 0.44;
      this.floorMat.metalness = 0.42;
    } else {
      this.scene.background = new THREE.Color('#07070d');
      this.scene.fog = new THREE.FogExp2('#07070d', 0.042);
      this.hemiLight.color.set('#d8e2ff');
      this.hemiLight.groundColor.set('#1a0a18');
      this.hemiLight.intensity = 0.55;
      this.keyLight.color.set('#ffffff');
      this.keyLight.intensity = 2.2;
      this.fillLight.color.set('#93c5fd');
      this.fillLight.intensity = 0.85;
      this.floorMat.color.set('#090912');
      this.floorMat.roughness = 0.35;
      this.floorMat.metalness = 0.6;
    }
  }

  /**
   * Switches between Parallel World 3D stages behind the iconic TV Aurora Curtain!
   */
  public setStage(stage: DimensionStageId) {
    if (this.currentStage === stage) return;
    haptics.tap();
    soundEngine.playEditionSwitch();

    this.auroraCurtain.trigger({
      duration: 2.75,
      onMidpoint: () => {
        this.applyStageAtmosphere(stage);
        this.callbacks.onStageChange?.(stage);
      }
    });
  }

  /**
   * Manually summons Kamen Rider Decade's iconic TV Dimensional Wall ("Aurora Curtain")!
   */
  public summonAuroraCurtain() {
    haptics.handleOpen();
    soundEngine.playEditionSwitch();
    this.auroraCurtain.trigger({
      duration: 2.8
    });
  }

  public setCinematicEnabled(enabled: boolean) {
    this.cinematic.setEnabled(enabled);
  }

  /**
   * Synchronously renders the current post-processed 3D frame and returns the WebGL canvas
   * for Tsukasa's Twin-Lens Camera photo capture.
   */
  public captureFrameCanvas(): HTMLCanvasElement | null {
    if (this.disposed) return null;
    this.composer.render();
    return this.renderer.domElement;
  }

  public setCameraPreset(preset: CameraPreset) {
    this.cinematic.cancel();
    this.currentPreset = preset;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const next = this.computeResponsiveCamera(preset, w, h);
    this.camTargetPos.copy(next.pos);
    this.camTargetLook.copy(next.target);
    this.camLerpActive = true;
  }

  /**
   * Projects the exact 3D world position above the open Decadriver card slot (where the 3D card begins sliding in)
   * into 2D screen coordinates + pixel card width, so mobile swipe-up animations hand off seamlessly to the 3D mesh!
   */
  public getCardSlotEntryScreenPos(): { x: number; y: number; cardWidthPx: number } {
    this.driver.root.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);

    // Center of the card at start of 3D slide-in (y = 2.68 above turret center in driver upright space)
    const entryWorld = new THREE.Vector3(0, 2.68, 0.08).applyMatrix4(this.driver.root.matrixWorld);
    const rightEdgeWorld = new THREE.Vector3(0.38, 2.68, 0.08).applyMatrix4(this.driver.root.matrixWorld);

    const ndcCenter = entryWorld.clone().project(this.camera);
    const ndcRight = rightEdgeWorld.clone().project(this.camera);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const rect = this.forcedLandscape
      ? { left: 0, top: 0, width: w, height: h }
      : this.renderer.domElement.getBoundingClientRect();

    const x = rect.left + ((ndcCenter.x + 1) * 0.5) * rect.width;
    const y = rect.top + ((-ndcCenter.y + 1) * 0.5) * rect.height;
    const rightX = rect.left + ((ndcRight.x + 1) * 0.5) * rect.width;
    const cardWidthPx = THREE.MathUtils.clamp(Math.abs(rightX - x) * 2, 52, 130);

    return { x, y, cardWidthPx };
  }

  /**
   * Immediately opens the belt (if closed) while a mobile swiped card is flying up toward the slot.
   */
  public prepareOpenForSwipe() {
    if (this.targetOpen < 0.8) {
      this.openDriver();
    }
  }

  public openDriver(fromDrag = false) {
    if (this.isKTouchMode()) return;
    if (this.cardAnimMode !== 'NONE') return;
    const alreadyOpen = this.targetOpen > 0.9 && this.phase !== 'CLOSED' && this.phase !== 'TRANSFORMED';
    if (alreadyOpen && !fromDrag) return;

    this.targetOpen = 1;
    this.prefixPlayedForCardId = null;
    haptics.handleOpen();
    soundEngine.playHandleOpen();
    this.reframeForBeltOpen(1);

    // TV-accurate: NO ding-ding standby loop when opening the belt!
    if (this.activeCard) {
      this.setPhase('CARD_LOADED');
      this.driver.setLedMode('STANDBY');
    } else {
      this.setPhase('OPEN');
      this.driver.setLedMode('OPEN_READY');
    }
  }

  public closeDriver(fromDrag = false) {
    if (this.cardAnimMode === 'INSERT') return;
    const alreadyClosed = this.targetOpen < 0.1 && (this.phase === 'CLOSED' || this.phase === 'TRANSFORMED');
    if (alreadyClosed && !fromDrag) return;

    this.targetOpen = 0;
    haptics.henshinSlam();
    soundEngine.playHandleClose();
    this.shakeIntensity = 0.085;
    this.reframeForBeltOpen(0);

    if (this.activeCard) {
      this.setPhase('CLOSING');
      const card = this.activeCard;
      const skipPrefix = this.prefixPlayedForCardId === card.id;
      this.prefixPlayedForCardId = null;

      if (this.pendingTransformTimer) window.clearTimeout(this.pendingTransformTimer);
      this.pendingTransformTimer = window.setTimeout(() => {
        this.setPhase('TRANSFORMED');
        this.triggerHenshinBlast(card, skipPrefix);
      }, 155);
    } else {
      this.setPhase('CLOSED');
      this.driver.setLedMode('IDLE');
      this.driver.setCardVisual(null);
      this.fx.setThemeColor('#ff1f7a');
    }
  }

  private triggerHenshinBlast(card: RiderCard, skipPrefix = false) {
    const isFinalAttack = card.category === 'FINAL_ATTACK_RIDE';
    const isFinalForm = card.category === 'FINAL_FORM_RIDE';
    const idLower = card.id.toLowerCase();
    const isViolent = idLower.includes('violent_emotion');
    const isClockUp =
      card.sfxProfile === 'ATTACK_CLOCKUP' || idLower.includes('clockup') || idLower.includes('clock_up');
    const isInvisible =
      card.sfxProfile === 'ATTACK_INVISIBLE' || idLower.includes('invisible');
    const isSlash =
      card.sfxProfile === 'ATTACK_SLASH' || idLower.includes('slash') || idLower.includes('daizantou');
    const isBlast =
      card.sfxProfile === 'ATTACK_BLAST' || idLower.includes('blast');

    if (this.cloakTimer) {
      window.clearTimeout(this.cloakTimer);
      this.cloakTimer = null;
    }
    if (this.farImpactTimer) {
      window.clearTimeout(this.farImpactTimer);
      this.farImpactTimer = null;
    }

    // Optical camouflage cloak for ATTACK RIDE: INVISIBLE
    this.driver.setInvisibleMode(isInvisible);
    if (isInvisible) {
      this.cloakTimer = window.setTimeout(() => {
        this.driver.setInvisibleMode(false);
        this.cloakTimer = null;
      }, 4200);
    }

    this.driver.setCardVisual(card);
    this.driver.setLedMode(isFinalAttack ? 'FINAL_ATTACK' : 'HENSHIN');
    this.accentRimLight.color.set(isViolent ? '#c026d3' : isClockUp ? '#22d3ee' : card.glowColor);
    this.backRimLight.color.set(isViolent ? '#9333ea' : isClockUp ? '#38bdf8' : card.glowColor);
    this.shakeIntensity = isFinalAttack ? 0.16 : isViolent ? 0.15 : 0.11;
    if (isFinalAttack) {
      haptics.finalAttack();
    }

    // Detect Complete Form / Complete 21 cards -> auto-transform belt into 1:1 K-Touch / K-Touch 21 once audio finishes!
    const targetKTouchMode: DeviceMode | null =
      card.id === 'decade_complete_21_card_png'
        ? 'KTOUCH_21'
        : card.id === 'decade_complete_card_png' || card.id === 'kamenride_decade_complete_form_png'
          ? 'KTOUCH'
          : null;

    const myInsertionToken = this.insertionToken;
    soundEngine.playTransformation(
      card,
      skipPrefix,
      targetKTouchMode
        ? () => {
            if (
              !this.disposed &&
              myInsertionToken === this.insertionToken &&
              this.phase === 'TRANSFORMED' &&
              this.activeCard?.id === card.id
            ) {
              this.setDeviceMode(targetKTouchMode, { autoActivateComplete: true });
            }
          }
        : undefined
    );
    this.fx.triggerCardFX(card);

    // Module A1: Iconic CMY (Cyan / Magenta / Yellow) 3-Ghost Barcode Convergence on Rider/Form Henshin!
    if (
      card.category === 'KAMEN_RIDE' ||
      card.category === 'FORM_RIDE' ||
      card.category === 'FINAL_FORM_RIDE'
    ) {
      this.cmyGhost.trigger(card, () => {
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
        this.fx.spawnShockwave(card.glowColor, 2);
      });
    }

    // Module A2: Automatic 1:1 3D Ride Booker Sword / Gun Combat Morph on SLASH & BLAST cards!
    if (isSlash) {
      this.rideBooker3D.triggerSlashAttack();
      this.callbacks.onRideBookerModeChange?.('HOLSTERED');
    } else if (isBlast) {
      this.rideBooker3D.triggerBlastAttack();
      this.callbacks.onRideBookerModeChange?.('HOLSTERED');
    }

    // Trigger signature Tokusatsu Cinematic Camera choreography!
    if (this.cinematic.isEnabled()) {
      this.camLerpActive = false;
      if (isFinalAttack) {
        this.cinematic.play('FINAL_ATTACK', this.camera.position, this.controls.target);
        // Rider Kick tunnel climax impact shake right when the POV dives through all 10 cards!
        this.farImpactTimer = window.setTimeout(() => {
          this.shakeIntensity = 0.2;
          this.fx.spawnShockwave(card.glowColor, 2);
          haptics.finalAttack();
        }, 2650);
      } else if (isViolent) {
        this.cinematic.play('VIOLENT_EMOTION', this.camera.position, this.controls.target);
      } else if (isClockUp) {
        this.cinematic.play('CLOCK_UP', this.camera.position, this.controls.target);
      } else {
        this.cinematic.play('HENSHIN', this.camera.position, this.controls.target);
      }
    } else if (isFinalAttack) {
      this.setCameraPreset('WIDE');
    }

    // Final Form Ride iconic Easter egg quote ("可能会有点痒哦")
    if (isFinalForm) {
      window.setTimeout(() => {
        if (this.phase === 'TRANSFORMED' && this.activeCard?.id === card.id) {
          this.callbacks.onEasterEggQuote?.(2);
        }
      }, 950);
    }

    this.callbacks.onAnnouncement(
      `${card.voicePrefix}!`,
      `${card.voiceName}!  (${card.nameCn})`,
      card.glowColor
    );

    // Transition from energetic henshin strobe to steady heroic transformed glow after 2.6s
    window.setTimeout(() => {
      if (this.phase === 'TRANSFORMED' && this.activeCard?.id === card.id) {
        this.driver.setLedMode('TRANSFORMED');
      }
    }, 2600);
  }

  /**
   * Insert a Rider Card into the Decadriver.
   * If driver is currently closed, automatically opens it first (or replaces existing card cleanly)!
   */
  public insertCard(card: RiderCard, autoCloseAfter = false) {
    soundEngine.unlock();
    // If user inserts a RideBooker card while in K-Touch mode, cleanly dock Decadriver back to center first!
    if (this.isKTouchMode()) {
      this.stopKTouchAuto();
      const targetEd: DriverEdition = this.deviceMode === 'KTOUCH_21' ? 'NEO' : 'CLASSIC';
      this.deviceMode = targetEd;
      this.pendingDeviceMode = null;
      this.driver.setBuckleHolstered(false);
      this.driver.setEdition(targetEd);
      this.kTouch.setMounted(false);
      this.kTouch.resetSelection();
      this.applyRigDimensionFade(1);
      this.callbacks.onDeviceModeChange?.(targetEd);
      this.callbacks.onEditionChange(targetEd);
    }
    const myToken = ++this.insertionToken;

    // If driver is closed, open first then slide card in
    if (this.targetOpen < 0.8) {
      this.openDriver();
      window.setTimeout(() => {
        if (myToken !== this.insertionToken) return;
        this.performCardInsertion(card, autoCloseAfter, false, myToken);
      }, 380);
      return;
    }

    this.performCardInsertion(card, autoCloseAfter, false, myToken);
  }

  /**
   * Called at the exact handoff moment after a mobile swipe-up card finishes arcing to the slot entry.
   */
  public insertCardFromSwipe(card: RiderCard, autoCloseAfter = false) {
    soundEngine.unlock();
    const myToken = ++this.insertionToken;
    if (this.targetOpen < 0.8) {
      this.targetOpen = 1;
      this.driver.setOpenAmount(1);
      this.reframeForBeltOpen(1);
    }
    this.performCardInsertion(card, autoCloseAfter, true, myToken);
  }

  private performCardInsertion(
    card: RiderCard,
    autoCloseAfter: boolean,
    skipDrawSfx: boolean,
    myToken: number
  ) {
    this.removeActiveCardMesh();
    this.driver.setInvisibleMode(false);
    this.activeCard = card;
    this.prefixPlayedForCardId = null;
    this.callbacks.onCardChange(card);

    if (this.cinematic.isEnabled()) {
      this.camLerpActive = false;
      this.cinematic.play('CARD_INSERT', this.camera.position, this.controls.target);
    }

    // Create crisp double-sided 1:1 Bandai CSM 3D Rider Card Mesh (59mm x 86mm ratio)
    const frontTex = getCardFrontTexture(card);
    const backTex = getCardBackTexture(card);
    const edgeMat = new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      metalness: 0.35,
      roughness: 0.3
    });
    const frontMat = new THREE.MeshPhysicalMaterial({
      map: frontTex,
      metalness: 0.22,
      roughness: 0.24,
      clearcoat: 0.88,
      clearcoatRoughness: 0.12
    });
    const backMat = new THREE.MeshPhysicalMaterial({
      map: backTex,
      metalness: 0.25,
      roughness: 0.26,
      clearcoat: 0.82
    });

    const cardGeo = new THREE.BoxGeometry(0.76, 1.11, 0.016);
    // BoxGeometry face order: +X, -X, +Y, -Y, +Z (front), -Z (back)
    const mesh = new THREE.Mesh(cardGeo, [
      edgeMat,
      edgeMat,
      edgeMat,
      edgeMat,
      frontMat,
      backMat
    ]);
    mesh.castShadow = true;
    mesh.userData = { interactType: 'CARD' };

    // Start positioned fully outside & above the top card slot for a complete visible slide-in!
    mesh.position.set(0, 2.68, 0.08);
    mesh.rotation.x = -0.14;
    this.driver.cardMountGroup.add(mesh);
    this.activeCardMesh = mesh;

    this.setPhase('INSERTING');
    this.driver.setCardVisual(card);
    this.driver.setLedMode('SCANNING');
    this.driver.triggerScanFlash();
    this.accentRimLight.color.set(card.glowColor);
    this.fx.setThemeColor(card.glowColor);

    if (!skipDrawSfx) {
      soundEngine.playCardDraw();
    }

    // Card engages slot rails & optical barcode reader midway through slide
    window.setTimeout(() => {
      if (myToken !== this.insertionToken) return;
      haptics.cardLock();
      soundEngine.playCardInsert(card.barcode);
      this.driver.triggerScanFlash();
    }, 220);

    this.cardAnimMode = 'INSERT';
    this.cardAnimProgress = 0;

    // When full slide-in finishes: lock card, announce TV-accurate prefix ("KAMEN RIDE!" etc.),
    // and stay dramatically SILENT (ZERO ding-ding standby loop!) waiting to slam closed!
    window.setTimeout(() => {
      if (myToken !== this.insertionToken || this.activeCard?.id !== card.id) return;
      this.cardAnimMode = 'NONE';
      this.setPhase('CARD_LOADED');
      this.driver.setLedMode('STANDBY');
      this.driver.triggerScanFlash();

      const didAnnouncePrefix = soundEngine.playCardPrefix(card);
      if (didAnnouncePrefix) {
        this.prefixPlayedForCardId = card.id;
        this.callbacks.onAnnouncement(
          `${card.voicePrefix}!`,
          `${card.nameCn} · 合拢腰带触发变身`,
          card.glowColor
        );
      }

      if (autoCloseAfter) {
        window.setTimeout(() => {
          if (myToken !== this.insertionToken) return;
          if (this.activeCard?.id === card.id && this.phase === 'CARD_LOADED') {
            this.closeDriver();
          }
        }, didAnnouncePrefix ? 1020 : 620);
      }
    }, 680);
  }

  public ejectCard() {
    if (!this.activeCard || !this.activeCardMesh) return;

    // If closed, open first so the card can slide out cleanly
    if (this.targetOpen < 0.8) {
      this.openDriver();
      window.setTimeout(() => this.ejectCard(), 380);
      return;
    }

    this.insertionToken++;
    this.prefixPlayedForCardId = null;
    soundEngine.playCardEject();
    this.cardAnimMode = 'EJECT';
    this.cardAnimProgress = 0;

    window.setTimeout(() => {
      this.removeActiveCardMesh();
      this.activeCard = null;
      this.cardAnimMode = 'NONE';
      this.callbacks.onCardChange(null);
      this.driver.setCardVisual(null);
      this.driver.setLedMode(this.targetOpen > 0.5 ? 'OPEN_READY' : 'IDLE');
      this.setPhase(this.targetOpen > 0.5 ? 'OPEN' : 'CLOSED');
    }, 420);
  }

  private removeActiveCardMesh() {
    if (this.activeCardMesh) {
      this.driver.cardMountGroup.remove(this.activeCardMesh);
      this.activeCardMesh.geometry.dispose();
      this.activeCardMesh = null;
    }
  }

  private setPhase(next: DriverPhase) {
    if (this.phase === next) return;
    this.phase = next;
    this.callbacks.onPhaseChange(next);
  }

  // ==================== MAIN ANIMATION LOOP ====================

  private animate = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    // 1. Smooth spring-like articulation for driver handles when not being manually dragged
    if (!this.draggingHandle) {
      const speed = this.targetOpen < this.currentOpen ? 16 : 11; // Closing snaps harder & faster!
      this.currentOpen = THREE.MathUtils.lerp(this.currentOpen, this.targetOpen, 1 - Math.exp(-speed * dt));
      if (Math.abs(this.currentOpen - this.targetOpen) < 0.002) {
        this.currentOpen = this.targetOpen;
      }
      this.driver.setOpenAmount(this.currentOpen);
    }

    // 2. Physical 3D Card Insert / Eject Slide inside the turret
    if (this.activeCardMesh) {
      if (this.cardAnimMode === 'INSERT') {
        this.cardAnimProgress = Math.min(1, this.cardAnimProgress + dt / 0.64);
        // Smooth physical slide-in from y=2.68 down through the slot rails into seated y=0.58 with subtle latch detent!
        const t = this.cardAnimProgress;
        const ease = 1 - Math.pow(1 - t, 3);
        const latchBump = t > 0.82 ? Math.sin(((t - 0.82) / 0.18) * Math.PI) * -0.045 : 0;
        this.activeCardMesh.position.y = THREE.MathUtils.lerp(2.68, 0.58, ease) + latchBump;
        this.activeCardMesh.position.z = THREE.MathUtils.lerp(0.08, 0, Math.min(1, t * 1.45));
        this.activeCardMesh.rotation.x = THREE.MathUtils.lerp(-0.14, 0, Math.min(1, t * 1.55));
      } else if (this.cardAnimMode === 'EJECT') {
        this.cardAnimProgress = Math.min(1, this.cardAnimProgress + dt / 0.38);
        const ease = this.cardAnimProgress * this.cardAnimProgress;
        this.activeCardMesh.position.y = THREE.MathUtils.lerp(0.58, 2.75, ease);
        this.activeCardMesh.position.z = THREE.MathUtils.lerp(0, 0.06, ease);
        this.activeCardMesh.rotation.x = THREE.MathUtils.lerp(0, -0.1, ease);
      } else {
        // Seated inside turret: slightly deeper when closed so it hides neatly inside the drum
        const seatedY = THREE.MathUtils.lerp(0.28, 0.58, this.currentOpen);
        this.activeCardMesh.position.y = THREE.MathUtils.lerp(
          this.activeCardMesh.position.y,
          seatedY,
          dt * 14
        );
        this.activeCardMesh.position.z = THREE.MathUtils.lerp(this.activeCardMesh.position.z, 0, dt * 14);
        this.activeCardMesh.rotation.x = THREE.MathUtils.lerp(this.activeCardMesh.rotation.x, 0, dt * 14);
      }
    }

    // 3. Subtle heroic idle hover micro-float of the entire belt + K-Touch + RideBooker3D synced!
    const hoverY = Math.sin(elapsed * 1.4) * 0.032;
    this.driver.root.position.y = hoverY;
    this.driver.root.position.z = this.driverZOffset;
    this.kTouch.root.position.y = hoverY;
    this.kTouch.root.position.z = this.driverZOffset + 0.18;
    this.rideBooker3D.root.position.y = hoverY;
    this.rideBooker3D.root.position.z = this.driverZOffset;

    // 4. Tokusatsu Cinematic Director OR Camera preset lerp + live mobile open-belt framing + impact shake
    const aspect = (this.container.clientWidth || window.innerWidth) / Math.max(1, this.container.clientHeight || window.innerHeight);
    const cinematicDriving = this.cinematic.update(dt, aspect, this.camera, this.controls.target);

    if (!cinematicDriving && this.draggingHandle && !this.isKTouchMode() && aspect < 1.35) {
      // Real-time zoom-out while user drags 3D belt handles open on mobile so handles never leave screen
      const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
      const tanHalfH = Math.tan(vFovRad * 0.5) * Math.max(aspect, 0.35);
      const liveHalfW = THREE.MathUtils.lerp(2.42, 3.38, this.currentOpen);
      const liveRequiredDist = liveHalfW / tanHalfH;
      const viewVec = this.camera.position.clone().sub(this.controls.target);
      const currentDist = viewVec.length();
      if (currentDist > 0.01 && currentDist < liveRequiredDist) {
        const nextDist = THREE.MathUtils.lerp(currentDist, liveRequiredDist, 1 - Math.exp(-8 * dt));
        viewVec.setLength(nextDist);
        this.camera.position.copy(this.controls.target).add(viewVec);
      }
    }

    if (!cinematicDriving && this.camLerpActive) {
      this.camera.position.lerp(this.camTargetPos, 1 - Math.exp(-6.2 * dt));
      this.controls.target.lerp(this.camTargetLook, 1 - Math.exp(-6.2 * dt));
      if (this.camera.position.distanceTo(this.camTargetPos) < 0.03) {
        this.camLerpActive = false;
      }
    }

    this.controls.update();

    if (this.shakeIntensity > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.exp(-8 * dt);
    }

    // 5. Real-time audio-reactive lighting, bloom & FX
    const rawEnergy = soundEngine.getAudioEnergy();
    const smoothRate = 1 - Math.exp(-14 * dt);
    this.smoothedAudio.bass = THREE.MathUtils.lerp(this.smoothedAudio.bass, rawEnergy.bass, smoothRate);
    this.smoothedAudio.mid = THREE.MathUtils.lerp(this.smoothedAudio.mid, rawEnergy.mid, smoothRate);
    this.smoothedAudio.high = THREE.MathUtils.lerp(this.smoothedAudio.high, rawEnergy.high, smoothRate);
    this.smoothedAudio.total = THREE.MathUtils.lerp(this.smoothedAudio.total, rawEnergy.total, smoothRate);

    this.backRimLight.intensity = 1.45 + this.smoothedAudio.bass * 1.35 + this.smoothedAudio.mid * 0.4;
    this.accentRimLight.intensity = this.baseAccentIntensity + this.smoothedAudio.total * 1.15;
    this.bloomPass.strength = 0.24 + this.smoothedAudio.bass * 0.13 + this.smoothedAudio.high * 0.05;

    // 6. Update Decadriver LEDs, K-Touch Touchscreen, RideBooker3D, CMY Ghost FX, Hologram FX & Aurora Curtain
    this.driver.update(dt, elapsed);
    this.kTouch.update(dt, elapsed);
    this.rideBooker3D.update(dt, elapsed);
    this.cmyGhost.update(dt, elapsed);
    this.fx.update(dt, elapsed, this.smoothedAudio);
    this.auroraCurtain.update(dt, elapsed, this.camera);

    this.composer.render();
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    if (this.pendingTransformTimer) window.clearTimeout(this.pendingTransformTimer);
    if (this.cloakTimer) window.clearTimeout(this.cloakTimer);
    if (this.farImpactTimer) window.clearTimeout(this.farImpactTimer);
    this.stopKTouchAuto();
    this.cmyGhost.dispose();
    this.auroraCurtain.dispose();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('resize', this.onResize);

    this.controls.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
