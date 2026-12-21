import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Square } from 'lucide-react';
import { RIDER_CARDS } from './data/cards';
import { ComboScript } from './data/combos';
import { CameraPreset, DeviceMode, DriverEdition, DriverPhase, RiderCard } from './types/rider';
import { DecadeScene } from './three/DecadeScene';
import { RideBookerMode } from './three/RideBooker3D';
import { BgmTrackId, soundEngine } from './audio/soundEngine';
import { prefetchCardTexture } from './textures/cardTexture';
import { HudTopBar } from './components/HudTopBar';
import { ControlPanel, KTouchUiState } from './components/ControlPanel';
import { MobileSwipeCommit, MobileSwipePreview, RideBooker } from './components/RideBooker';
import { CardInspectorModal } from './components/CardInspectorModal';
import { CameraPhotoModal } from './components/CameraPhotoModal';
import { BootLoader } from './components/BootLoader';
import { haptics } from './utils/haptics';
import {
  OrientationPreference,
  tryLockNativeOrientation,
  tryUnlockNativeOrientation
} from './utils/orientation';

const STORAGE_FAV_KEY = 'decade_fav_cards_v1';
const STORAGE_RECENT_KEY = 'decade_recent_cards_v1';
const DEFAULT_FAVORITES = [
  'kamenride_decade_png',
  'decade_complete_21_card_png',
  'attackride_decade_slash_png',
  'final_attackride_decade_png'
];

function loadStoredCardIds(key: string, fallback: string[]): string[] {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : fallback;
  } catch {
    return fallback;
  }
}

interface AnnouncementState {
  title: string;
  subtitle: string;
  color: string;
  key: number;
}

interface QuoteToastState {
  jp: string;
  cn: string;
  index: number;
  total: number;
  key: number;
}

interface BgmToastState {
  title: string;
  subtitle: string;
  playing: boolean;
  key: number;
}

interface FlyingCardState {
  card: RiderCard;
  imgUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
  tiltX: number;
  scale: number;
  opacity: number;
  glowStrength: number;
}

function detectCompactTouchLayout(): boolean {
  if (typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) return true;
  if (window.innerWidth <= 1180) return true;
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true;
  return false;
}

export const App: React.FC = () => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<DecadeScene | null>(null);

  const [edition, setEdition] = useState<DriverEdition>('CLASSIC');
  const [deviceMode, setDeviceMode] = useState<DeviceMode>('CLASSIC');
  const [rideBookerMode, setRideBookerMode] = useState<RideBookerMode>('HOLSTERED');
  const [kTouchState, setKTouchState] = useState<KTouchUiState>({
    litCount: 0,
    totalRiders: 9,
    transformed: false,
    autoRunning: false
  });
  const [cinematicEnabled, setCinematicEnabled] = useState(true);
  const [phase, setPhase] = useState<DriverPhase>('CLOSED');
  const [loadedCard, setLoadedCard] = useState<RiderCard | null>(null);
  const [selectedCard, setSelectedCard] = useState<RiderCard>(RIDER_CARDS[0]);
  const [inspectCard, setInspectCard] = useState<RiderCard | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('HERO');

  const [muted, setMuted] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [bgmPlaying, setBgmPlaying] = useState(false);
  const [bgmTrackId, setBgmTrackId] = useState<BgmTrackId>('parallel_world');
  const [appReady, setAppReady] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [isMobile, setIsMobile] = useState(() => detectCompactTouchLayout());
  const [bookerCollapsed, setBookerCollapsed] = useState(() => detectCompactTouchLayout());
  const [orientationPref, setOrientationPref] = useState<OrientationPreference>('AUTO');
  const [viewportSize, setViewportSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 390,
    h: typeof window !== 'undefined' ? window.innerHeight : 844
  }));

  const prevCompactRef = useRef<boolean>(detectCompactTouchLayout());

  const forcedLandscape =
    isMobile && orientationPref === 'LANDSCAPE' && viewportSize.w < viewportSize.h;
  const isMobileLandscape =
    isMobile && (forcedLandscape || viewportSize.w > viewportSize.h);

  useEffect(() => {
    const mqWidth = window.matchMedia('(max-width: 1180px)');
    const mqCoarse = window.matchMedia('(pointer: coarse)');
    const update = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      setViewportSize({ w, h });
      const compact = detectCompactTouchLayout();
      setIsMobile(compact);
      // Only auto-collapse RideBooker when transitioning from desktop -> mobile (NEVER on virtual keyboard resize!)
      if (compact && !prevCompactRef.current) {
        setBookerCollapsed(true);
      }
      prevCompactRef.current = compact;
      sceneRef.current?.setHasLeftSidebar(!compact);
    };
    update();
    mqWidth.addEventListener('change', update);
    mqCoarse.addEventListener('change', update);
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      mqWidth.removeEventListener('change', update);
      mqCoarse.removeEventListener('change', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      sceneRef.current?.setForcedLandscape(forcedLandscape);
    });
    return () => cancelAnimationFrame(raf);
  }, [forcedLandscape]);

  const handleToggleOrientation = useCallback(() => {
    haptics.tap();
    if (isMobileLandscape) {
      setOrientationPref('PORTRAIT');
      void tryLockNativeOrientation('PORTRAIT').then((locked) => {
        if (!locked) tryUnlockNativeOrientation();
      });
    } else {
      setOrientationPref('LANDSCAPE');
      void tryLockNativeOrientation('LANDSCAPE');
    }
  }, [isMobileLandscape]);

  const [draggingCard, setDraggingCard] = useState<RiderCard | null>(null);
  const [dragHoveringViewport, setDragHoveringViewport] = useState(false);
  const [mobileSwipePreview, setMobileSwipePreview] = useState<MobileSwipePreview | null>(null);
  const [flyingCard, setFlyingCard] = useState<FlyingCardState | null>(null);

  const [announcement, setAnnouncement] = useState<AnnouncementState | null>(null);
  const [quoteToast, setQuoteToast] = useState<QuoteToastState | null>(null);
  const [bgmToast, setBgmToast] = useState<BgmToastState | null>(null);

  // Module D: Favorites, Recent Deck, Combo Theater & Tsukasa Camera
  const [favoriteCardIds, setFavoriteCardIds] = useState<string[]>(() =>
    loadStoredCardIds(STORAGE_FAV_KEY, DEFAULT_FAVORITES)
  );
  const [recentCardIds, setRecentCardIds] = useState<string[]>(() =>
    loadStoredCardIds(STORAGE_RECENT_KEY, [])
  );
  const [activeCombo, setActiveCombo] = useState<{
    script: ComboScript;
    stepIndex: number;
    stepLabel: string;
  } | null>(null);
  const [cameraPhotoRaw, setCameraPhotoRaw] = useState<string | null>(null);
  const [cameraFlashKey, setCameraFlashKey] = useState<number | null>(null);

  const announceTimerRef = useRef<number | null>(null);
  const quoteTimerRef = useRef<number | null>(null);
  const bgmToastTimerRef = useRef<number | null>(null);
  const flyingRafRef = useRef<number | null>(null);
  const comboTimerRef = useRef<number | null>(null);
  const comboRunIdRef = useRef(0);

  const recordRecentCard = useCallback((cardId: string) => {
    setRecentCardIds((prev) => {
      const next = [cardId, ...prev.filter((id) => id !== cardId)].slice(0, 20);
      try {
        window.localStorage.setItem(STORAGE_RECENT_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }, []);

  const handleToggleFavorite = useCallback((cardId: string) => {
    setFavoriteCardIds((prev) => {
      const exists = prev.includes(cardId);
      const next = exists ? prev.filter((id) => id !== cardId) : [cardId, ...prev];
      try {
        window.localStorage.setItem(STORAGE_FAV_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  }, []);

  const showAnnouncement = useCallback((title: string, subtitle: string, color: string) => {
    setAnnouncement({ title, subtitle, color, key: Date.now() });
    if (announceTimerRef.current) window.clearTimeout(announceTimerRef.current);
    announceTimerRef.current = window.setTimeout(() => {
      setAnnouncement(null);
    }, 3400);
  }, []);

  const showBgmToast = useCallback((title: string, subtitle: string, playing: boolean) => {
    setBgmToast({ title, subtitle, playing, key: Date.now() });
    if (bgmToastTimerRef.current) window.clearTimeout(bgmToastTimerRef.current);
    bgmToastTimerRef.current = window.setTimeout(() => {
      setBgmToast(null);
    }, 2600);
  }, []);

  const handleSelectBgmTrack = useCallback((trackId: BgmTrackId) => {
    soundEngine.unlock();
    const res = soundEngine.selectBgmTrack(trackId);
    setBgmPlaying(res.playing);
    setBgmTrackId(res.track.id);
    showBgmToast(
      res.playing ? `♪ ${res.track.title}` : 'BGM 已停止',
      res.playing ? res.track.subtitle : '随时点击顶部 BGM 按钮再次播放',
      res.playing
    );
  }, [showBgmToast]);

  const handleStopBgm = useCallback(() => {
    soundEngine.stopBgm();
    setBgmPlaying(false);
    showBgmToast('BGM 已停止', '已关闭背景音乐', false);
  }, [showBgmToast]);

  const handleEnterApp = useCallback((autoPlayParallelWorld: boolean) => {
    setAppReady(true);
    // Start Stage 2 gentle background warmup for remaining BGM tracks & Rider audio clips!
    soundEngine.startBackgroundWarmup(RIDER_CARDS);
    if (autoPlayParallelWorld) {
      const res = soundEngine.selectBgmTrack('parallel_world');
      setBgmPlaying(res.playing);
      setBgmTrackId(res.track.id);
      showBgmToast(`♪ ${res.track.title}`, res.track.subtitle, res.playing);
    }
  }, [showBgmToast]);

  const handleSelectCard = useCallback((card: RiderCard) => {
    setSelectedCard(card);
    soundEngine.prefetchCard(card);
    prefetchCardTexture(card);
  }, []);

  const handleCycleBgm = useCallback(() => {
    soundEngine.unlock();
    const res = soundEngine.cycleBgmTrack();
    setBgmPlaying(res.playing);
    setBgmTrackId(res.track.id);
    showBgmToast(
      res.playing ? `♪ ${res.track.title}` : 'BGM 已停止',
      res.playing ? res.track.subtitle : '已关闭背景音乐',
      res.playing
    );
  }, [showBgmToast]);

  const showQuoteResult = useCallback(
    (q: { jp: string; cn: string; durationMs: number; index: number; total: number }) => {
      setQuoteToast({ jp: q.jp, cn: q.cn, index: q.index, total: q.total, key: Date.now() });
      if (quoteTimerRef.current) window.clearTimeout(quoteTimerRef.current);
      quoteTimerRef.current = window.setTimeout(() => {
        setQuoteToast(null);
      }, Math.max(3800, q.durationMs + 1400));
    },
    []
  );

  const handlePlayQuote = useCallback(() => {
    soundEngine.unlock();
    haptics.tap();
    const q = soundEngine.playTsukasaQuote();
    showQuoteResult(q);
  }, [showQuoteResult]);

  const handleStopCombo = useCallback(() => {
    comboRunIdRef.current++;
    if (comboTimerRef.current) {
      window.clearTimeout(comboTimerRef.current);
      comboTimerRef.current = null;
    }
    soundEngine.stopActiveSequence();
    soundEngine.stopTsukasaQuote();
    setActiveCombo(null);
  }, []);

  const handleStartCombo = useCallback(
    (script: ComboScript) => {
      soundEngine.unlock();
      haptics.tap();
      handleStopCombo();
      const myRunId = ++comboRunIdRef.current;

      const sleep = (ms: number) =>
        new Promise<void>((resolve) => {
          comboTimerRef.current = window.setTimeout(() => {
            comboTimerRef.current = null;
            resolve();
          }, ms);
        });

      const runStep = async (idx: number) => {
        if (myRunId !== comboRunIdRef.current) return;
        if (idx >= script.steps.length) {
          setActiveCombo(null);
          return;
        }
        const step = script.steps[idx];
        setActiveCombo({ script, stepIndex: idx, stepLabel: step.label });

        if (step.type === 'BGM') {
          const readyPromise = soundEngine.startBgm(step.trackId);
          const track = soundEngine.getCurrentBgmTrack();
          setBgmPlaying(true);
          setBgmTrackId(track.id);
          showBgmToast(`♪ ${track.title}`, track.subtitle, true);
          // Wait until the BGM track has actually decoded & started playing before next step
          await Promise.race([readyPromise, sleep(4000)]);
          if (myRunId !== comboRunIdRef.current) return;
          await sleep(Math.max(step.waitMs, 450));
        } else if (step.type === 'EDITION') {
          sceneRef.current?.setEdition(step.edition);
          // Wait for the full 2.85s Aurora Curtain edition transition before next step
          await sleep(Math.max(step.waitMs, 2950));
        } else if (step.type === 'CAMERA') {
          setCameraPreset(step.preset);
          sceneRef.current?.setCameraPreset(step.preset);
          await sleep(step.waitMs);
        } else if (step.type === 'QUOTE') {
          const q = soundEngine.playTsukasaQuoteByIndex(step.quoteIndex);
          showQuoteResult(q);
          // Wait for the voice quote clip to finish playing completely before advancing!
          await soundEngine.waitForQuoteFinished(12000);
          if (myRunId !== comboRunIdRef.current) return;
          await sleep(280);
        } else if (step.type === 'HENSHIN') {
          const targetCard = RIDER_CARDS.find((c) => c.id === step.cardId);
          if (targetCard) {
            setSelectedCard(targetCard);
            recordRecentCard(targetCard.id);
            sceneRef.current?.insertCard(targetCard, true);
            // Allow belt open + card slide-in + slam-close (~1.85s) so the henshin audio sequence has started
            await sleep(1850);
            if (myRunId !== comboRunIdRef.current) return;
            // Wait until the ENTIRE transformation / attack SFX sequence (and any follow-up quote) finishes!
            await soundEngine.waitForSequenceFinished(18000);
            if (myRunId !== comboRunIdRef.current) return;
            await soundEngine.waitForQuoteFinished(10000);
            if (myRunId !== comboRunIdRef.current) return;
            await sleep(360);
          } else {
            await sleep(step.waitMs);
          }
        }

        if (myRunId !== comboRunIdRef.current) return;
        void runStep(idx + 1);
      };

      void runStep(0);
    },
    [handleStopCombo, recordRecentCard, showBgmToast, showQuoteResult]
  );

  const handleCapturePhoto = useCallback(() => {
    soundEngine.unlock();
    const canvas = sceneRef.current?.captureFrameCanvas();
    if (!canvas) return;
    haptics.cameraShutter();
    soundEngine.playCameraShutter();
    setCameraFlashKey(Date.now());
    const raw = canvas.toDataURL('image/png');
    window.setTimeout(() => {
      setCameraPhotoRaw(raw);
    }, 110);
  }, []);

  // Initialize Three.js DecadeScene once
  useEffect(() => {
    if (!viewportRef.current) return;

    const scene = new DecadeScene(viewportRef.current, {
      onPhaseChange: (p) => setPhase(p),
      onCardChange: (c) => setLoadedCard(c),
      onEditionChange: (ed) => setEdition(ed),
      onDeviceModeChange: (m) => setDeviceMode(m),
      onRideBookerModeChange: (rm) => setRideBookerMode(rm),
      onKTouchStateChange: (st) => setKTouchState(st),
      onEasterEggQuote: (idx) => {
        const q = soundEngine.playTsukasaQuoteByIndex(idx);
        showQuoteResult(q);
      },
      onCsmBgmClick: () => handleCycleBgm(),
      onCsmVoiceClick: () => handlePlayQuote(),
      onAnnouncement: (title, subtitle, color) => showAnnouncement(title, subtitle, color)
    });
    scene.setHasLeftSidebar(!detectCompactTouchLayout());
    sceneRef.current = scene;

    return () => {
      if (flyingRafRef.current) cancelAnimationFrame(flyingRafRef.current);
      if (comboTimerRef.current) window.clearTimeout(comboTimerRef.current);
      scene.dispose();
      sceneRef.current = null;
      soundEngine.stopStandbyLoop();
      soundEngine.stopBgm();
    };
  }, [handlePlayQuote, handleCycleBgm, showAnnouncement, showQuoteResult]);

  // Actions
  const handleDeviceModeChange = useCallback((mode: DeviceMode) => {
    soundEngine.unlock();
    sceneRef.current?.setDeviceMode(mode);
  }, []);

  const handleRideBookerModeChange = useCallback((mode: RideBookerMode) => {
    soundEngine.unlock();
    sceneRef.current?.setRideBookerMode(mode);
  }, []);

  const handleTriggerRideBookerAction = useCallback(() => {
    soundEngine.unlock();
    sceneRef.current?.triggerRideBookerAction();
  }, []);

  const handleAutoCompleteKTouch = useCallback(() => {
    soundEngine.unlock();
    sceneRef.current?.autoCompleteKTouch();
  }, []);

  const handleTriggerKTouchFinal = useCallback(() => {
    soundEngine.unlock();
    sceneRef.current?.triggerKTouchFinalNow();
  }, []);

  const handleResetKTouch = useCallback(() => {
    soundEngine.unlock();
    sceneRef.current?.resetKTouch();
  }, []);

  const handleToggleCinematic = useCallback(() => {
    haptics.tap();
    setCinematicEnabled((prev) => {
      const next = !prev;
      sceneRef.current?.setCinematicEnabled(next);
      return next;
    });
  }, []);

  const handleCameraPreset = useCallback((preset: CameraPreset) => {
    setCameraPreset(preset);
    sceneRef.current?.setCameraPreset(preset);
  }, []);

  const handleOpenDriver = useCallback(() => {
    soundEngine.unlock();
    sceneRef.current?.openDriver();
  }, []);

  const handleCloseDriver = useCallback(() => {
    soundEngine.unlock();
    sceneRef.current?.closeDriver();
  }, []);

  const handleInsertCard = useCallback((card: RiderCard) => {
    soundEngine.unlock();
    setSelectedCard(card);
    recordRecentCard(card.id);
    if (isMobile) setBookerCollapsed(true);
    sceneRef.current?.insertCard(card, false);
  }, [recordRecentCard, isMobile]);

  /**
   * Mobile swipe-up card launch: opens belt immediately if closed, smoothly flies the card
   * from the user's thumb up to the exact projected 3D slot entry above the Decadriver,
   * and hands off seamlessly to the full 3D physical slide-in animation!
   */
  const handleMobileSwipeCommit = useCallback((commit: MobileSwipeCommit) => {
    soundEngine.unlock();
    soundEngine.playCardDraw();
    setSelectedCard(commit.card);
    recordRecentCard(commit.card.id);
    setMobileSwipePreview(null);
    if (isMobile) setBookerCollapsed(true);

    if (flyingRafRef.current) {
      cancelAnimationFrame(flyingRafRef.current);
      flyingRafRef.current = null;
    }

    const scene = sceneRef.current;
    if (!scene) return;

    // Begin opening the belt immediately so the slot is ready right when the card arrives!
    scene.prepareOpenForSwipe();

    const startTime = performance.now();
    const duration = 360;
    const startX = commit.x;
    const startY = commit.y;
    const startW = commit.width;
    const startH = commit.height;
    const aspect = startH / Math.max(1, startW);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Cubic ease-out with subtle heroic upward arc toward the top slot lip
      const ease = 1 - Math.pow(1 - t, 3);
      const arcBoost = Math.sin(t * Math.PI) * 26;

      // Live projection tracks the exact 3D slot entry even if user adjusts camera
      const target = scene.getCardSlotEntryScreenPos();
      const x = startX + (target.x - startX) * ease;
      const y = startY + (target.y - startY) * ease - arcBoost;
      const width = startW + (target.cardWidthPx - startW) * ease;
      const height = width * aspect;
      const tiltX = -14 * Math.sin(t * Math.PI * 0.85);

      if (t < 1) {
        setFlyingCard({
          card: commit.card,
          imgUrl: commit.imgUrl,
          x,
          y,
          width,
          height,
          tiltX,
          scale: 1 + Math.sin(t * Math.PI) * 0.12,
          opacity: 1,
          glowStrength: 0.65 + 0.35 * Math.sin(t * Math.PI)
        });
        flyingRafRef.current = requestAnimationFrame(step);
      } else {
        flyingRafRef.current = null;
        setFlyingCard(null);
        // Exact frame handoff to 3D card mesh at y=2.68 sliding all the way down into the slot!
        scene.insertCardFromSwipe(commit.card, false);
      }
    };

    flyingRafRef.current = requestAnimationFrame(step);
  }, [recordRecentCard, isMobile]);

  const handleAutoHenshin = useCallback((card?: RiderCard) => {
    soundEngine.unlock();
    const target = card ?? selectedCard;
    setSelectedCard(target);
    recordRecentCard(target.id);
    if (isMobile) setBookerCollapsed(true);
    sceneRef.current?.insertCard(target, true);
  }, [selectedCard, recordRecentCard, isMobile]);

  const handleEjectCard = useCallback(() => {
    soundEngine.unlock();
    sceneRef.current?.ejectCard();
  }, []);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleToggleVoice = useCallback(() => {
    setVoiceEnabled((prev) => {
      const next = !prev;
      soundEngine.setVoiceEnabled(next);
      return next;
    });
  }, []);

  // Keyboard shortcuts (locked until BootLoader finishes & user activates driver!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!appReady) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (phase === 'CLOSED' || phase === 'TRANSFORMED') {
          handleOpenDriver();
        } else {
          handleCloseDriver();
        }
      } else if (e.key === 'e' || e.key === 'E') {
        handleEjectCard();
      } else if (e.key === 'b' || e.key === 'B') {
        handleCycleBgm();
      } else if (e.key === 'v' || e.key === 'V') {
        handlePlayQuote();
      } else if (e.key === 'p' || e.key === 'P') {
        handleCapturePhoto();
      } else if ((e.key === 'f' || e.key === 'F') && rideBookerMode !== 'HOLSTERED') {
        handleTriggerRideBookerAction();
      } else if (e.key >= '1' && e.key <= '9') {
        const idx = parseInt(e.key, 10) - 1;
        if (RIDER_CARDS[idx]) {
          setSelectedCard(RIDER_CARDS[idx]);
          soundEngine.playCardHover();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appReady, phase, rideBookerMode, handleOpenDriver, handleCloseDriver, handleEjectCard, handleCycleBgm, handlePlayQuote, handleCapturePhoto, handleTriggerRideBookerAction]);

  // Drag & Drop Card directly onto 3D Decadriver Viewport!
  const handleViewportDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
    if (!dragHoveringViewport) setDragHoveringViewport(true);
  };

  const handleViewportDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragHoveringViewport(false);
    const cardId = e.dataTransfer.getData('text/plain');
    const card = RIDER_CARDS.find((c) => c.id === cardId) || draggingCard;
    setDraggingCard(null);
    if (card) {
      handleInsertCard(card);
    }
  };

  return (
    <div className={`app-stage${forcedLandscape ? ' forced-landscape' : ''}`}>
      {/* Full-Viewport Interactive 3D Three.js Canvas */}
      <div
        ref={viewportRef}
        className="viewport-3d"
        onDragOver={handleViewportDragOver}
        onDragLeave={() => setDragHoveringViewport(false)}
        onDrop={handleViewportDrop}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%'
        }}
      />

      {/* Drag & Drop Target Overlay when dragging a Rider Card over the 3D belt */}
      {draggingCard && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 22,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: dragHoveringViewport
              ? 'radial-gradient(circle at center, rgba(230,0,100,0.18) 0%, transparent 55%)'
              : 'transparent',
            transition: 'background 0.2s ease'
          }}
        >
          <div
            style={{
              width: 240,
              height: 240,
              borderRadius: '50%',
              border: `2px dashed ${draggingCard.glowColor}`,
              background: 'rgba(10, 10, 18, 0.35)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: `0 0 40px ${draggingCard.glowColor}55`,
              transform: dragHoveringViewport ? 'scale(1.06)' : 'scale(0.95)',
              transition: 'transform 0.18s ease'
            }}
          >
            <div
              className="font-display"
              style={{
                fontSize: 13,
                fontWeight: 900,
                color: draggingCard.glowColor,
                letterSpacing: '0.12em'
              }}
            >
              DROP TO INSERT
            </div>
            <div style={{ fontSize: 13, color: '#ffffff', marginTop: 4, fontWeight: 700 }}>
              松手插入：{draggingCard.nameCn}
            </div>
          </div>
        </div>
      )}

      {/* Top HUD Bar */}
      <HudTopBar
        isMobile={isMobile}
        isMobileLandscape={isMobileLandscape}
        onToggleOrientation={handleToggleOrientation}
        deviceMode={deviceMode}
        onDeviceModeChange={handleDeviceModeChange}
        rideBookerMode={rideBookerMode}
        onRideBookerModeChange={handleRideBookerModeChange}
        onTriggerRideBookerAction={handleTriggerRideBookerAction}
        cinematicEnabled={cinematicEnabled}
        onToggleCinematic={handleToggleCinematic}
        cameraPreset={cameraPreset}
        onCameraPreset={handleCameraPreset}
        muted={muted}
        onToggleMute={handleToggleMute}
        voiceEnabled={voiceEnabled}
        onToggleVoice={handleToggleVoice}
        bgmPlaying={bgmPlaying}
        bgmTrackId={bgmTrackId}
        onSelectBgmTrack={handleSelectBgmTrack}
        onStopBgm={handleStopBgm}
        onPlayQuote={handlePlayQuote}
        activeComboId={activeCombo?.script.id ?? null}
        onStartCombo={handleStartCombo}
        onStopCombo={handleStopCombo}
        onCapturePhoto={handleCapturePhoto}
        hudHidden={hudHidden}
        onToggleHud={() => setHudHidden((h) => !h)}
      />

      {/* Active Combo Theater Progress Pill */}
      {activeCombo && (
        <div
          className="hud-glass"
          style={{
            position: 'fixed',
            top: isMobile
              ? isMobileLandscape
                ? 'calc(max(6px, var(--safe-top)) + 44px)'
                : 'calc(max(8px, var(--safe-top)) + 52px)'
              : 74,
            ...(isMobileLandscape
              ? { left: '50%', transform: 'translateX(-50%)' }
              : { right: isMobile ? 8 : 16 }),
            zIndex: 42,
            borderRadius: 12,
            padding: '7px 10px',
            maxWidth: isMobile ? 'min(420px, calc(var(--stage-w) - 16px))' : 300,
            borderColor: `${activeCombo.script.accent}88`,
            boxShadow: `0 0 24px ${activeCombo.script.accent}44`,
            display: 'flex',
            alignItems: 'center',
            gap: 10
          }}
        >
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              className="font-display"
              style={{
                fontSize: 10,
                fontWeight: 800,
                color: activeCombo.script.accent,
                letterSpacing: '0.08em'
              }}
            >
              COMBO · {activeCombo.stepIndex + 1}/{activeCombo.script.steps.length}
            </div>
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 700,
                color: '#ffffff',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                marginTop: 1
              }}
            >
              {activeCombo.stepLabel}
            </div>
          </div>
          <button
            className="btn-tactile"
            onClick={handleStopCombo}
            style={{
              padding: '4px 8px',
              fontSize: 10.5,
              borderColor: 'rgba(239, 68, 68, 0.5)',
              background: 'rgba(239, 68, 68, 0.2)',
              color: '#fca5a5',
              flexShrink: 0
            }}
          >
            <Square size={10} />
            <span>停止</span>
          </button>
        </div>
      )}

      {/* Mobile Swipe-Up Live Drag Preview (unclipped full-screen overlay) */}
      {mobileSwipePreview && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 45,
            pointerEvents: 'none'
          }}
        >
          {/* Subtle vertical slot guidance glow when ready to insert */}
          {mobileSwipePreview.ready && (
            <div
              style={{
                position: 'fixed',
                inset: 0,
                background: `radial-gradient(circle at 50% 34%, ${mobileSwipePreview.card.glowColor}2c 0%, transparent 52%)`
              }}
            />
          )}
          <div
            style={{
              position: 'fixed',
              left: mobileSwipePreview.x,
              top: mobileSwipePreview.y,
              width: mobileSwipePreview.width,
              height: mobileSwipePreview.height,
              transform: `translate(-50%, -50%) perspective(700px) rotateX(${-10 * mobileSwipePreview.progress}deg) scale(${1.06 + mobileSwipePreview.progress * 0.14})`,
              borderRadius: 9,
              padding: 2.5,
              background: `linear-gradient(135deg, ${mobileSwipePreview.card.glowColor}, #ffffff)`,
              boxShadow: mobileSwipePreview.ready
                ? `0 14px 36px ${mobileSwipePreview.card.glowColor}cc, 0 0 26px ${mobileSwipePreview.card.glowColor}`
                : `0 10px 26px rgba(0,0,0,0.65), 0 0 18px ${mobileSwipePreview.card.glowColor}88`
            }}
          >
            <img
              src={mobileSwipePreview.imgUrl}
              alt={mobileSwipePreview.card.nameEn}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                borderRadius: 7,
                display: 'block'
              }}
            />
            <div
              className="font-display"
              style={{
                position: 'absolute',
                bottom: 'calc(100% + 10px)',
                left: '50%',
                transform: 'translateX(-50%)',
                whiteSpace: 'nowrap',
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 800,
                background: mobileSwipePreview.ready
                  ? 'rgba(230, 0, 100, 0.92)'
                  : 'rgba(10, 11, 20, 0.88)',
                color: '#ffffff',
                border: `1px solid ${mobileSwipePreview.ready ? '#ff85b8' : mobileSwipePreview.card.glowColor}`,
                boxShadow: `0 0 16px ${mobileSwipePreview.card.glowColor}88`
              }}
            >
              {mobileSwipePreview.ready
                ? `↑ 松手插入：${mobileSwipePreview.card.nameCn}`
                : '↑ 上滑自动插入腰带'}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Swipe-Up Arc-to-Slot Flying Card Overlay */}
      {flyingCard && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 46,
            pointerEvents: 'none'
          }}
        >
          <div
            style={{
              position: 'fixed',
              left: flyingCard.x,
              top: flyingCard.y,
              width: flyingCard.width,
              height: flyingCard.height,
              opacity: flyingCard.opacity,
              transform: `translate(-50%, -50%) perspective(800px) rotateX(${flyingCard.tiltX}deg) scale(${flyingCard.scale})`,
              borderRadius: 8,
              padding: 2,
              background: `linear-gradient(160deg, ${flyingCard.card.glowColor}, #ffffff)`,
              boxShadow: `0 18px 42px ${flyingCard.card.glowColor}bb, 0 0 ${Math.round(30 * flyingCard.glowStrength)}px ${flyingCard.card.glowColor}`
            }}
          >
            <img
              src={flyingCard.imgUrl}
              alt={flyingCard.card.nameEn}
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                borderRadius: 6,
                display: 'block'
              }}
            />
          </div>
        </div>
      )}

      {/* BGM / Execution Theme Toast */}
      {bgmToast && !announcement && (
        <div
          key={bgmToast.key}
          className="hud-glass animate-announce"
          style={{
            position: 'fixed',
            top: isMobile ? 'calc(max(8px, var(--safe-top)) + 52px)' : 84,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 37,
            pointerEvents: 'none',
            padding: isMobile ? '6px 14px' : '8px 20px',
            borderRadius: 999,
            borderColor: bgmToast.playing ? 'rgba(255, 31, 122, 0.65)' : 'rgba(148, 163, 184, 0.4)',
            textAlign: 'center',
            maxWidth: 'calc(var(--stage-w) * 0.9)'
          }}
        >
          <div style={{ fontSize: isMobile ? 12 : 13, fontWeight: 800, color: '#ffffff' }}>
            {bgmToast.title}
          </div>
          <div style={{ fontSize: isMobile ? 10 : 11, color: '#ff85b8', marginTop: 1 }}>
            {bgmToast.subtitle}
          </div>
        </div>
      )}

      {/* Dramatic Tokusatsu Henshin / Attack Announcement Banner */}
      {announcement && (
        <div
          key={announcement.key}
          className="animate-announce"
          style={{
            position: 'fixed',
            top: isMobile ? 'calc(max(8px, var(--safe-top)) + 52px)' : 84,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 40,
            pointerEvents: 'none',
            textAlign: 'center',
            padding: isMobile ? '7px 14px' : '10px 30px',
            maxWidth: 'calc(var(--stage-w) * 0.92)',
            borderRadius: 12,
            background: 'rgba(8, 9, 16, 0.86)',
            backdropFilter: 'blur(10px)',
            border: `1.5px solid ${announcement.color}`,
            boxShadow: `0 0 36px ${announcement.color}66`
          }}
        >
          <div
            className="font-display"
            style={{
              fontSize: isMobile ? 10 : 13,
              fontWeight: 800,
              color: announcement.color,
              letterSpacing: '0.16em'
            }}
          >
            {announcement.title}
          </div>
          <div
            className="font-display"
            style={{
              fontSize: isMobile ? 14 : 19,
              fontWeight: 900,
              color: '#ffffff',
              marginTop: 2,
              whiteSpace: isMobile ? 'normal' : 'nowrap',
              textShadow: `0 0 18px ${announcement.color}`
            }}
          >
            {announcement.subtitle}
          </div>
        </div>
      )}

      {/* Tsukasa Kadoya Voice Quote Subtitle Toast */}
      {quoteToast && (
        <div
          key={quoteToast.key}
          className="hud-glass animate-announce"
          style={{
            position: 'fixed',
            top: announcement
              ? (isMobile ? 'calc(max(8px, var(--safe-top)) + 114px)' : 168)
              : (isMobile ? 'calc(max(8px, var(--safe-top)) + 54px)' : 88),
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 38,
            pointerEvents: 'none',
            padding: isMobile ? '7px 14px' : '10px 22px',
            borderRadius: 12,
            borderColor: 'rgba(255, 31, 122, 0.55)',
            textAlign: 'center',
            maxWidth: 'calc(var(--stage-w) * 0.92)'
          }}
        >
          <div style={{ fontSize: isMobile ? 13 : 15, fontWeight: 800, color: '#ffffff' }}>
            「{quoteToast.cn}」
          </div>
          <div style={{ fontSize: isMobile ? 11 : 12, color: '#ff85b8', marginTop: 2 }}>
            {quoteToast.jp} — 门矢士（井上正大原声 · {quoteToast.index}/{quoteToast.total}）
          </div>
        </div>
      )}

      {/* Left Control Panel (Desktop) / Bottom Thumb Dock (Mobile) & Ride Booker */}
      {!hudHidden && (
        <>
          <ControlPanel
            isMobile={isMobile}
            isMobileLandscape={isMobileLandscape}
            forcedLandscape={forcedLandscape}
            bookerCollapsed={bookerCollapsed}
            onToggleBooker={() => setBookerCollapsed((c) => !c)}
            deviceMode={deviceMode}
            rideBookerMode={rideBookerMode}
            kTouchState={kTouchState}
            phase={phase}
            loadedCard={loadedCard}
            selectedCard={selectedCard}
            onOpenDriver={handleOpenDriver}
            onCloseDriver={handleCloseDriver}
            onEjectCard={handleEjectCard}
            onAutoHenshin={() => handleAutoHenshin()}
            onRideBookerModeChange={handleRideBookerModeChange}
            onTriggerRideBookerAction={handleTriggerRideBookerAction}
            onAutoCompleteKTouch={handleAutoCompleteKTouch}
            onTriggerKTouchFinal={handleTriggerKTouchFinal}
            onResetKTouch={handleResetKTouch}
          />

          <RideBooker
            isMobile={isMobile}
            isMobileLandscape={isMobileLandscape}
            forcedLandscape={forcedLandscape}
            collapsed={bookerCollapsed}
            onToggleCollapsed={() => setBookerCollapsed((c) => !c)}
            cards={RIDER_CARDS}
            selectedCard={selectedCard}
            loadedCardId={loadedCard?.id ?? null}
            favoriteCardIds={favoriteCardIds}
            recentCardIds={recentCardIds}
            onToggleFavorite={handleToggleFavorite}
            onSelectCard={handleSelectCard}
            onInsertCard={handleInsertCard}
            onAutoHenshinCard={(c) => handleAutoHenshin(c)}
            onInspectCard={setInspectCard}
            onDragStartCard={setDraggingCard}
            onDragEndCard={() => {
              setDraggingCard(null);
              setDragHoveringViewport(false);
            }}
            mobileSwipingCardId={mobileSwipePreview?.card.id ?? flyingCard?.card.id ?? null}
            onMobileSwipeMove={setMobileSwipePreview}
            onMobileSwipeCommit={handleMobileSwipeCommit}
          />
        </>
      )}

      {/* 3D Card Inspector Modal */}
      <CardInspectorModal
        card={inspectCard}
        isFavorite={inspectCard ? favoriteCardIds.includes(inspectCard.id) : false}
        onToggleFavorite={handleToggleFavorite}
        onClose={() => setInspectCard(null)}
        onInsert={handleInsertCard}
        onAutoHenshin={(c) => handleAutoHenshin(c)}
      />

      {/* Tsukasa Twin-Lens Camera Photo Modal */}
      <CameraPhotoModal
        rawDataUrl={cameraPhotoRaw}
        edition={edition}
        loadedCard={loadedCard}
        onClose={() => setCameraPhotoRaw(null)}
      />

      {/* Crisp Camera Shutter White Flash Overlay */}
      {cameraFlashKey && (
        <div
          key={cameraFlashKey}
          className="camera-shutter-flash"
          onAnimationEnd={() => setCameraFlashKey(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 80,
            background: '#ffffff',
            pointerEvents: 'none'
          }}
        />
      )}

      {/* Full-Screen Stage 1 Resource Preloader & Web Audio Unlock Gate */}
      {!appReady && <BootLoader onEnter={handleEnterApp} />}
    </div>
  );
};

export default App;
