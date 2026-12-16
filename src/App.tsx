import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RIDER_CARDS } from './data/cards';
import { CameraPreset, DriverEdition, DriverPhase, RiderCard } from './types/rider';
import { DecadeScene } from './three/DecadeScene';
import { soundEngine } from './audio/soundEngine';
import { HudTopBar } from './components/HudTopBar';
import { ControlPanel } from './components/ControlPanel';
import { RideBooker } from './components/RideBooker';
import { CardInspectorModal } from './components/CardInspectorModal';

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

export const App: React.FC = () => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<DecadeScene | null>(null);

  const [edition, setEdition] = useState<DriverEdition>('CLASSIC');
  const [phase, setPhase] = useState<DriverPhase>('CLOSED');
  const [loadedCard, setLoadedCard] = useState<RiderCard | null>(null);
  const [selectedCard, setSelectedCard] = useState<RiderCard>(RIDER_CARDS[0]);
  const [inspectCard, setInspectCard] = useState<RiderCard | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('HERO');

  const [muted, setMuted] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [bgmPlaying, setBgmPlaying] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [bookerCollapsed, setBookerCollapsed] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  const [draggingCard, setDraggingCard] = useState<RiderCard | null>(null);
  const [dragHoveringViewport, setDragHoveringViewport] = useState(false);

  const [announcement, setAnnouncement] = useState<AnnouncementState | null>(null);
  const [quoteToast, setQuoteToast] = useState<QuoteToastState | null>(null);

  const announceTimerRef = useRef<number | null>(null);
  const quoteTimerRef = useRef<number | null>(null);

  const showAnnouncement = useCallback((title: string, subtitle: string, color: string) => {
    setAnnouncement({ title, subtitle, color, key: Date.now() });
    if (announceTimerRef.current) window.clearTimeout(announceTimerRef.current);
    announceTimerRef.current = window.setTimeout(() => {
      setAnnouncement(null);
    }, 3400);
  }, []);

  const handleToggleBgm = useCallback(() => {
    soundEngine.unlock();
    const playing = soundEngine.toggleBgm();
    setBgmPlaying(playing);
  }, []);

  const handlePlayQuote = useCallback(() => {
    soundEngine.unlock();
    const q = soundEngine.playTsukasaQuote();
    setQuoteToast({ jp: q.jp, cn: q.cn, index: q.index, total: q.total, key: Date.now() });
    if (quoteTimerRef.current) window.clearTimeout(quoteTimerRef.current);
    quoteTimerRef.current = window.setTimeout(() => {
      setQuoteToast(null);
    }, Math.max(3800, q.durationMs + 1400));
  }, []);

  // Initialize Three.js DecadeScene once
  useEffect(() => {
    if (!viewportRef.current) return;

    const scene = new DecadeScene(viewportRef.current, {
      onPhaseChange: (p) => setPhase(p),
      onCardChange: (c) => setLoadedCard(c),
      onEditionChange: (ed) => setEdition(ed),
      onCsmBgmClick: () => handleToggleBgm(),
      onCsmVoiceClick: () => handlePlayQuote(),
      onAnnouncement: (title, subtitle, color) => showAnnouncement(title, subtitle, color)
    });
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
      soundEngine.stopStandbyLoop();
      soundEngine.stopBgm();
    };
  }, [handlePlayQuote, handleToggleBgm, showAnnouncement]);

  // Actions
  const handleEditionChange = useCallback((ed: DriverEdition) => {
    soundEngine.unlock();
    sceneRef.current?.setEdition(ed);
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
    sceneRef.current?.insertCard(card, false);
  }, []);

  const handleAutoHenshin = useCallback((card?: RiderCard) => {
    soundEngine.unlock();
    const target = card ?? selectedCard;
    setSelectedCard(target);
    sceneRef.current?.insertCard(target, true);
  }, [selectedCard]);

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

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
        handleToggleBgm();
      } else if (e.key === 'v' || e.key === 'V') {
        handlePlayQuote();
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
  }, [phase, handleOpenDriver, handleCloseDriver, handleEjectCard, handleToggleBgm, handlePlayQuote]);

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
    <div style={{ position: 'relative', width: '100vw', height: '100dvh', overflow: 'hidden' }}>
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
        edition={edition}
        onEditionChange={handleEditionChange}
        cameraPreset={cameraPreset}
        onCameraPreset={handleCameraPreset}
        muted={muted}
        onToggleMute={handleToggleMute}
        voiceEnabled={voiceEnabled}
        onToggleVoice={handleToggleVoice}
        bgmPlaying={bgmPlaying}
        onToggleBgm={handleToggleBgm}
        onPlayQuote={handlePlayQuote}
        hudHidden={hudHidden}
        onToggleHud={() => setHudHidden((h) => !h)}
      />

      {/* Dramatic Tokusatsu Henshin / Attack Announcement Banner */}
      {announcement && (
        <div
          key={announcement.key}
          className="animate-announce"
          style={{
            position: 'fixed',
            top: isMobile ? 96 : 84,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 40,
            pointerEvents: 'none',
            textAlign: 'center',
            padding: isMobile ? '7px 14px' : '10px 30px',
            maxWidth: '92vw',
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
            top: announcement ? (isMobile ? 158 : 168) : (isMobile ? 98 : 88),
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 38,
            pointerEvents: 'none',
            padding: isMobile ? '7px 14px' : '10px 22px',
            borderRadius: 12,
            borderColor: 'rgba(255, 31, 122, 0.55)',
            textAlign: 'center',
            maxWidth: '92vw'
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
            bookerCollapsed={bookerCollapsed}
            phase={phase}
            loadedCard={loadedCard}
            selectedCard={selectedCard}
            onOpenDriver={handleOpenDriver}
            onCloseDriver={handleCloseDriver}
            onEjectCard={handleEjectCard}
            onAutoHenshin={() => handleAutoHenshin()}
          />

          <RideBooker
            isMobile={isMobile}
            collapsed={bookerCollapsed}
            onToggleCollapsed={() => setBookerCollapsed((c) => !c)}
            cards={RIDER_CARDS}
            selectedCard={selectedCard}
            loadedCardId={loadedCard?.id ?? null}
            onSelectCard={setSelectedCard}
            onInsertCard={handleInsertCard}
            onAutoHenshinCard={(c) => handleAutoHenshin(c)}
            onInspectCard={setInspectCard}
            onDragStartCard={setDraggingCard}
            onDragEndCard={() => {
              setDraggingCard(null);
              setDragHoveringViewport(false);
            }}
          />
        </>
      )}

      {/* 3D Card Inspector Modal */}
      <CardInspectorModal
        card={inspectCard}
        onClose={() => setInspectCard(null)}
        onInsert={handleInsertCard}
        onAutoHenshin={(c) => handleAutoHenshin(c)}
      />
    </div>
  );
};

export default App;
