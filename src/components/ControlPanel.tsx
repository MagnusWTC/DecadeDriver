import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  ChevronUp,
  Crosshair,
  LogOut,
  RotateCcw,
  Sword,
  Zap,
  Sparkles,
  Hand,
  Layers
} from 'lucide-react';
import { DeviceMode, DriverPhase, RiderCard } from '../types/rider';
import { RideBookerMode } from '../three/RideBooker3D';
import { soundEngine } from '../audio/soundEngine';
import { haptics } from '../utils/haptics';
import { clientToStagePoint } from '../utils/orientation';

export interface KTouchUiState {
  litCount: number;
  totalRiders: number;
  transformed: boolean;
  autoRunning: boolean;
}

interface ControlPanelProps {
  isMobile: boolean;
  isMobileLandscape?: boolean;
  forcedLandscape?: boolean;
  bookerCollapsed: boolean;
  onToggleBooker?: () => void;
  deviceMode: DeviceMode;
  rideBookerMode: RideBookerMode;
  kTouchState: KTouchUiState;
  phase: DriverPhase;
  loadedCard: RiderCard | null;
  selectedCard: RiderCard;
  onOpenDriver: () => void;
  onCloseDriver: () => void;
  onEjectCard: () => void;
  onAutoHenshin: () => void;
  onRideBookerModeChange: (mode: RideBookerMode) => void;
  onTriggerRideBookerAction: () => void;
  onAutoCompleteKTouch: () => void;
  onTriggerKTouchFinal: () => void;
  onResetKTouch: () => void;
}

const PHASE_BADGES: Record<DriverPhase, { label: string; short: string; color: string }> = {
  CLOSED: { label: '待机闭合 · STANDBY', short: '待机闭合', color: '#94a3b8' },
  OPENING: { label: '拉手展开中...', short: '展开中', color: '#38bdf8' },
  OPEN: { label: '卡槽就绪 · INSERT CARD', short: '卡槽就绪', color: '#22d3ee' },
  INSERTING: { label: '条码光学扫描中...', short: '扫描中', color: '#facc15' },
  CARD_LOADED: { label: '卡片已插入 · 请合拢变身!', short: '已插卡 · 点击合拢!', color: '#ff1f7a' },
  CLOSING: { label: '核心锁定中...', short: '锁定中', color: '#ff1f7a' },
  TRANSFORMED: { label: '变身激活 · HENSHIN ACTIVE', short: '变身激活', color: '#4ade80' }
};

export const ControlPanel: React.FC<ControlPanelProps> = ({
  isMobile,
  isMobileLandscape = false,
  forcedLandscape = false,
  bookerCollapsed,
  onToggleBooker,
  deviceMode,
  rideBookerMode,
  kTouchState,
  phase,
  loadedCard,
  selectedCard,
  onOpenDriver,
  onCloseDriver,
  onEjectCard,
  onAutoHenshin,
  onRideBookerModeChange,
  onTriggerRideBookerAction,
  onAutoCompleteKTouch,
  onTriggerKTouchFinal,
  onResetKTouch
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [dockSwipeY, setDockSwipeY] = useState(0);
  const dockSwipeRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    active: boolean;
    triggered: boolean;
  } | null>(null);
  const suppressClickUntilRef = useRef(0);
  const isKTouch = deviceMode === 'KTOUCH' || deviceMode === 'KTOUCH_21';
  const isOpen = phase === 'OPEN' || phase === 'CARD_LOADED' || phase === 'INSERTING';
  const badge = isKTouch
    ? kTouchState.transformed
      ? {
          label: deviceMode === 'KTOUCH_21' ? '神主牌 21 · COMPLETE ACTIVE' : '神主牌 · COMPLETE ACTIVE',
          short: '神主激活 · 点骑士召唤最终!',
          color: '#4ade80'
        }
      : {
          label: `K-TOUCH 触屏就绪 (${kTouchState.litCount}/${kTouchState.totalRiders})`,
          short: `点按3D屏幕 (${kTouchState.litCount}/${kTouchState.totalRiders})`,
          color: deviceMode === 'KTOUCH_21' ? '#facc15' : '#ff1f7a'
        }
    : PHASE_BADGES[phase];

  // Real-time Web Audio Spectrum Visualizer
  useEffect(() => {
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const data = soundEngine.getFrequencyData();
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const bars = isMobile ? 16 : 24;
      const barW = w / bars - 2;
      const accent = loadedCard?.glowColor || '#ff1f7a';

      for (let i = 0; i < bars; i++) {
        const val = data[i * 2] || 0;
        const barH = Math.max(2, (val / 255) * (h - 2));
        const x = i * (barW + 2);
        const y = h - barH;

        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : accent;
        ctx.globalAlpha = 0.35 + (val / 255) * 0.65;
        ctx.fillRect(x, y, barW, barH);
      }
      ctx.globalAlpha = 1;
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [loadedCard, isMobile]);

  // Mobile Layout: Single ultra-compact bottom dock (ZERO 3D belt obstruction!)
  if (isMobile) {
    // When RideBooker card drawer is open in belt mode, hide this dock so the drawer never stacks & covers the belt
    if (!bookerCollapsed && !isKTouch) {
      return null;
    }

    const canSwipeOpenBooker = !isKTouch && Boolean(onToggleBooker);

    const handleDockSwipeStart = (clientX: number, clientY: number) => {
      if (!canSwipeOpenBooker) return;
      const pt = clientToStagePoint(clientX, clientY, forcedLandscape);
      dockSwipeRef.current = {
        startX: pt.x,
        startY: pt.y,
        startTime: performance.now(),
        active: false,
        triggered: false
      };
    };

    const handleDockSwipeMove = (clientX: number, clientY: number) => {
      const s = dockSwipeRef.current;
      if (!s || s.triggered || !canSwipeOpenBooker) return;
      const pt = clientToStagePoint(clientX, clientY, forcedLandscape);
      const dx = pt.x - s.startX;
      const dy = pt.y - s.startY;
      // Only activate on deliberate upward drag (dy < 0)
      if (!s.active) {
        if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy)) {
          dockSwipeRef.current = null;
          setDockSwipeY(0);
          return;
        }
        if (dy < -10 && Math.abs(dy) > Math.abs(dx) * 1.15) {
          s.active = true;
        } else {
          return;
        }
      }
      const clamped = Math.max(-52, Math.min(0, dy));
      setDockSwipeY(clamped);

      // Smooth instant open once user pulls up >= 42px
      if (dy <= -42) {
        s.triggered = true;
        suppressClickUntilRef.current = performance.now() + 450;
        dockSwipeRef.current = null;
        setDockSwipeY(0);
        haptics.tap();
        onToggleBooker?.();
      }
    };

    const handleDockSwipeEnd = (clientX?: number, clientY?: number) => {
      const s = dockSwipeRef.current;
      dockSwipeRef.current = null;
      if (!s || s.triggered || !canSwipeOpenBooker) {
        setDockSwipeY(0);
        return;
      }
      const dy =
        typeof clientX === 'number' && typeof clientY === 'number'
          ? clientToStagePoint(clientX, clientY, forcedLandscape).y - s.startY
          : dockSwipeY;
      const elapsed = Math.max(1, performance.now() - s.startTime);
      const velocity = -dy / elapsed; // px/ms upward
      const shouldOpen = s.active && (dy <= -24 || (dy <= -16 && velocity >= 0.25));
      if (s.active) {
        suppressClickUntilRef.current = performance.now() + 400;
      }
      setDockSwipeY(0);
      if (shouldOpen) {
        haptics.tap();
        onToggleBooker?.();
      }
    };

    return (
      <div
        onClickCapture={(e) => {
          if (performance.now() < suppressClickUntilRef.current) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onTouchStart={(e) => {
          if (e.touches.length === 1) {
            handleDockSwipeStart(e.touches[0].clientX, e.touches[0].clientY);
          }
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 1) {
            handleDockSwipeMove(e.touches[0].clientX, e.touches[0].clientY);
          }
        }}
        onTouchEnd={(e) => {
          const t = e.changedTouches[0];
          handleDockSwipeEnd(t ? t.clientX : undefined, t ? t.clientY : undefined);
        }}
        onTouchCancel={() => handleDockSwipeEnd()}
        style={{
          position: 'fixed',
          left: isMobileLandscape ? 'var(--safe-x)' : 8,
          right: isMobileLandscape ? 'var(--safe-x)' : 8,
          bottom: isMobileLandscape ? 'max(6px, var(--safe-bottom))' : 'max(10px, var(--safe-bottom))',
          zIndex: 26,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isMobileLandscape ? 4 : 6,
          pointerEvents: 'none',
          transform: dockSwipeY !== 0 ? `translateY(${dockSwipeY}px)` : undefined,
          transition: dockSwipeY !== 0 ? 'none' : 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)'
        }}
      >
        {/* Slim Status + Live Mini Audio Spectrum Pill */}
        <div
          style={{
            pointerEvents: canSwipeOpenBooker ? 'auto' : 'none',
            touchAction: canSwipeOpenBooker ? 'none' : undefined,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '4px 10px',
            borderRadius: 999,
            background: 'rgba(10, 11, 18, 0.72)',
            backdropFilter: 'blur(10px)',
            border: `1px solid ${badge.color}55`,
            alignSelf: 'center',
            maxWidth: '94vw'
          }}
        >
          <span
            style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: badge.color,
              boxShadow: `0 0 8px ${badge.color}`,
              flexShrink: 0
            }}
          />
          <span
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: '#f8fafc',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            {badge.short}
            {loadedCard ? ` · ${loadedCard.nameCn}` : ''}
          </span>
          <canvas
            ref={canvasRef}
            width={56}
            height={14}
            style={{ width: 56, height: 14, flexShrink: 0 }}
          />
        </div>

        {/* Single Clean Thumb Action Dock (Swipe up anywhere on dock to open RideBooker card drawer!) */}
        <div
          className="hud-glass"
          style={{
            pointerEvents: 'auto',
            touchAction: canSwipeOpenBooker ? 'none' : undefined,
            display: 'flex',
            flexDirection: 'column',
            gap: canSwipeOpenBooker ? 5 : 0,
            padding: canSwipeOpenBooker ? '5px 6px 6px' : 6,
            borderRadius: 14,
            width: '100%',
            maxWidth: isMobileLandscape ? 520 : 560,
            margin: '0 auto',
            borderColor:
              dockSwipeY < -10 ? 'rgba(255, 31, 122, 0.65)' : undefined
          }}
        >
          {canSwipeOpenBooker && (
            <div
              role="button"
              tabIndex={0}
              aria-label="上滑打开卡片选择页面"
              onClick={onToggleBooker}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse') {
                  (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                  handleDockSwipeStart(e.clientX, e.clientY);
                }
              }}
              onPointerMove={(e) => {
                if (e.pointerType === 'mouse' && dockSwipeRef.current) {
                  handleDockSwipeMove(e.clientX, e.clientY);
                }
              }}
              onPointerUp={(e) => {
                if (e.pointerType === 'mouse' && dockSwipeRef.current) {
                  handleDockSwipeEnd(e.clientX, e.clientY);
                }
              }}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 3,
                padding: '2px 0 3px',
                cursor: 'pointer',
                touchAction: 'none'
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 3.5,
                  borderRadius: 999,
                  background:
                    dockSwipeY < -10
                      ? 'linear-gradient(90deg, #ff1f7a, #22d3ee)'
                      : 'rgba(255, 255, 255, 0.34)',
                  boxShadow: dockSwipeY < -10 ? '0 0 10px rgba(255, 31, 122, 0.7)' : 'none',
                  transition: 'background 0.16s ease'
                }}
              />
              <div
                className="swipe-hint-pill"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  fontSize: 10,
                  fontWeight: 700,
                  color: dockSwipeY < -10 ? '#ff6ba9' : '#94a3b8',
                  letterSpacing: '0.04em'
                }}
              >
                <ChevronUp size={12} style={{ color: '#ff4da6' }} />
                <span>{dockSwipeY < -18 ? '松手展开卡盒' : '上滑调出卡片选择'}</span>
              </div>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              gap: 6,
              justifyContent: 'center',
              width: '100%'
            }}
          >
          {isKTouch ? (
            <>
              <button
                className="btn-tactile btn-magenta"
                onClick={onAutoCompleteKTouch}
                disabled={kTouchState.autoRunning}
                style={{ flex: 1.35, padding: '9px 10px', fontSize: 12 }}
              >
                <Sparkles size={13} />
                <span>{kTouchState.autoRunning ? '自动连按中...' : '一键神主变身!'}</span>
              </button>
              <button
                className="btn-tactile btn-cyan"
                onClick={onTriggerKTouchFinal}
                style={{ flex: 0.9, padding: '9px 10px', fontSize: 12 }}
              >
                <Zap size={13} />
                <span>按 F</span>
              </button>
              <button
                className="btn-tactile"
                onClick={onResetKTouch}
                aria-label="重置触屏"
                style={{ padding: '9px 11px', background: 'rgba(15, 16, 26, 0.84)' }}
              >
                <RotateCcw size={14} />
              </button>
            </>
          ) : (
            <>
              {!isOpen ? (
                <button
                  className="btn-tactile btn-cyan"
                  onClick={onOpenDriver}
                  style={{ flex: 1, padding: '9px 8px', fontSize: 12, whiteSpace: 'nowrap' }}
                >
                  <ArrowLeftRight size={14} />
                  <span>拉开腰带</span>
                </button>
              ) : (
                <button
                  className={`btn-tactile btn-magenta ${phase === 'CARD_LOADED' ? 'pulse-magenta' : ''}`}
                  onClick={onCloseDriver}
                  disabled={phase === 'INSERTING'}
                  style={{ flex: 1, padding: '9px 8px', fontSize: 12, whiteSpace: 'nowrap' }}
                >
                  <Zap size={14} />
                  <span>{loadedCard ? '合拢变身!' : '合拢腰带'}</span>
                </button>
              )}

              <button
                className="btn-tactile"
                onClick={onAutoHenshin}
                style={{
                  flex: 1.15,
                  padding: '9px 8px',
                  fontSize: 12,
                  borderColor: 'rgba(255, 31, 122, 0.5)',
                  background: 'rgba(230, 0, 100, 0.16)',
                  color: '#ffd1e5',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis'
                }}
              >
                <Sparkles size={13} style={{ color: '#ff4da6', flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {selectedCard.nameCn}
                </span>
              </button>

              {loadedCard && (
                <button
                  className="btn-tactile"
                  onClick={onEjectCard}
                  aria-label="退卡"
                  style={{
                    padding: '9px 10px',
                    fontSize: 12,
                    background: 'rgba(15, 16, 26, 0.84)',
                    flexShrink: 0
                  }}
                >
                  <LogOut size={14} />
                </button>
              )}

              {onToggleBooker && (
                <button
                  className="btn-tactile"
                  onClick={onToggleBooker}
                  aria-label="打开卡盒选卡"
                  style={{
                    padding: '9px 10px',
                    fontSize: 12,
                    whiteSpace: 'nowrap',
                    borderColor: 'rgba(255, 255, 255, 0.22)',
                    background: 'rgba(255, 255, 255, 0.08)',
                    color: '#ffffff',
                    flexShrink: 0
                  }}
                >
                  <Layers size={13} style={{ color: '#ff4da6' }} />
                  <span>选卡</span>
                </button>
              )}
            </>
          )}
          </div>
        </div>
      </div>
    );
  }

  // Desktop Layout
  return (
    <aside
      className="hud-glass"
      style={{
        position: 'fixed',
        left: 16,
        top: 86,
        width: 248,
        zIndex: 25,
        borderRadius: 14,
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }}
    >
      {/* Status Indicator */}
      <div>
        <div
          style={{
            fontSize: 10,
            letterSpacing: '0.14em',
            color: '#94a3b8',
            marginBottom: 4
          }}
          className="font-display"
        >
          DRIVER TELEMETRY
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '7px 10px',
            borderRadius: 8,
            background: 'rgba(0,0,0,0.45)',
            border: `1px solid ${badge.color}55`
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: badge.color,
              boxShadow: `0 0 10px ${badge.color}`,
              flexShrink: 0
            }}
          />
          <span style={{ fontSize: 12, fontWeight: 700, color: '#f8fafc' }}>
            {badge.label}
          </span>
        </div>
      </div>

      {/* Currently Loaded Card Readout */}
      <div
        style={{
          padding: '8px 10px',
          borderRadius: 8,
          background: 'rgba(255,255,255,0.03)',
          border: '1px solid rgba(255,255,255,0.08)'
        }}
      >
        <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.08em' }}>
          当前卡槽识别 / SLOT READER
        </div>
        {loadedCard ? (
          <div style={{ marginTop: 4 }}>
            <div
              className="font-display"
              style={{
                fontSize: 13,
                fontWeight: 800,
                color: loadedCard.glowColor
              }}
            >
              {loadedCard.voicePrefix} · {loadedCard.nameEn}
            </div>
            <div style={{ fontSize: 11, color: '#cbd5e1', marginTop: 2 }}>
              {loadedCard.nameCn} ({loadedCard.nameJp})
            </div>
          </div>
        ) : (
          <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
            空槽 — 请选择或拖入骑士卡片
          </div>
        )}
      </div>

      {/* Primary Mechanical Controls (Decadriver vs 3D K-Touch Mode) */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {isKTouch ? (
          <>
            <button
              className={`btn-tactile btn-magenta ${!kTouchState.transformed && !kTouchState.autoRunning ? 'pulse-magenta' : ''}`}
              onClick={onAutoCompleteKTouch}
              disabled={kTouchState.autoRunning}
              style={{ padding: '10px 12px', fontSize: 13 }}
            >
              <Sparkles size={15} />
              <span>
                {kTouchState.autoRunning
                  ? '剧版连按演播中...'
                  : deviceMode === 'KTOUCH_21'
                    ? '一键连按 · 神主21变身!'
                    : '一键连按 · 神主牌变身!'}
              </span>
            </button>

            <button
              className="btn-tactile btn-cyan"
              onClick={onTriggerKTouchFinal}
              style={{ padding: '8px 12px', fontSize: 12 }}
            >
              <Zap size={14} />
              <span>直接按下 [F] 最终变身</span>
            </button>

            <button
              className="btn-tactile"
              onClick={onResetKTouch}
              style={{ padding: '7px 12px', fontSize: 12 }}
            >
              <RotateCcw size={14} />
              <span>重置 K-Touch 触屏 (C)</span>
            </button>
          </>
        ) : (
          <>
            {!isOpen ? (
              <button
                className="btn-tactile btn-cyan"
                onClick={onOpenDriver}
                style={{ padding: '10px 12px', fontSize: 13 }}
              >
                <ArrowLeftRight size={16} />
                <span>拉开驱动器 (Space)</span>
              </button>
            ) : (
              <button
                className={`btn-tactile btn-magenta ${phase === 'CARD_LOADED' ? 'pulse-magenta' : ''}`}
                onClick={onCloseDriver}
                disabled={phase === 'INSERTING'}
                style={{ padding: '10px 12px', fontSize: 13 }}
              >
                <Zap size={16} />
                <span>
                  {loadedCard ? '合拢腰带 · 变身! (Space)' : '合拢驱动器 (Space)'}
                </span>
              </button>
            )}

            <button
              className="btn-tactile"
              onClick={onAutoHenshin}
              style={{
                padding: '9px 12px',
                fontSize: 12,
                borderColor: 'rgba(255, 31, 122, 0.45)',
                background: 'rgba(230, 0, 100, 0.14)',
                color: '#ffd1e5'
              }}
            >
              <Sparkles size={14} style={{ color: '#ff4da6' }} />
              <span>一键变身: {selectedCard.nameCn}</span>
            </button>

            {loadedCard && (
              <button
                className="btn-tactile"
                onClick={onEjectCard}
                style={{ padding: '7px 12px', fontSize: 12 }}
              >
                <LogOut size={14} />
                <span>退出当前卡片 (E)</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* 1:1 3D Ride Booker Weapon Morph Bar (Book / Sword / Gun) */}
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 10,
            color: '#94a3b8',
            marginBottom: 4
          }}
          className="font-display"
        >
          <span>RIDE BOOKER 3D</span>
          <span style={{ color: rideBookerMode === 'HOLSTERED' ? '#64748b' : '#ff6ba9' }}>
            {rideBookerMode === 'HOLSTERED'
              ? '左腰挂扣'
              : rideBookerMode === 'BOOK_OPEN'
                ? '书盒展开'
                : rideBookerMode === 'SWORD'
                  ? '剑形态'
                  : '枪形态'}
          </span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 4
          }}
        >
          {(
            [
              { id: 'HOLSTERED', label: '腰挂', icon: null },
              { id: 'BOOK_OPEN', label: '书', icon: <BookOpen size={11} /> },
              { id: 'SWORD', label: '剑', icon: <Sword size={11} /> },
              { id: 'GUN', label: '枪', icon: <Crosshair size={11} /> }
            ] as const
          ).map((item) => {
            const active = rideBookerMode === item.id;
            return (
              <button
                key={item.id}
                className="btn-tactile"
                onClick={() => onRideBookerModeChange(item.id)}
                style={{
                  padding: '5px 4px',
                  fontSize: 11,
                  gap: 3,
                  borderColor: active ? 'rgba(255, 31, 122, 0.7)' : 'rgba(255,255,255,0.1)',
                  background: active ? 'rgba(230, 0, 100, 0.28)' : 'rgba(255,255,255,0.04)',
                  color: active ? '#ffffff' : '#cbd5e1'
                }}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
        {rideBookerMode !== 'HOLSTERED' && (
          <button
            className="btn-tactile btn-magenta"
            onClick={onTriggerRideBookerAction}
            style={{
              width: '100%',
              marginTop: 6,
              padding: '7px 10px',
              fontSize: 11.5
            }}
          >
            {rideBookerMode === 'SWORD' ? (
              <>
                <Sword size={13} />
                <span>挥剑斩击 · SLASH! (F / 点击武器)</span>
              </>
            ) : rideBookerMode === 'GUN' ? (
              <>
                <Crosshair size={13} />
                <span>扣扳机射击 · BLAST! (F / 点击武器)</span>
              </>
            ) : (
              <>
                <BookOpen size={13} />
                <span>随机抽卡插入腰带 (F / 点击卡叠)</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Live Audio Visualizer */}
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 10,
            color: '#94a3b8',
            marginBottom: 4
          }}
          className="font-display"
        >
          <span>SOUND OUTPUT</span>
          <span>TV / DX AUDIO</span>
        </div>
        <canvas
          ref={canvasRef}
          width={218}
          height={34}
          style={{
            width: '100%',
            height: 34,
            borderRadius: 6,
            background: 'rgba(0,0,0,0.45)',
            border: '1px solid rgba(255,255,255,0.06)'
          }}
        />
      </div>

      {/* Tactile 3D Interaction Tip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: 7,
          fontSize: 11,
          lineHeight: 1.45,
          color: '#94a3b8',
          paddingTop: 4,
          borderTop: '1px solid rgba(255,255,255,0.08)'
        }}
      >
        <Hand size={14} style={{ color: '#ff4da6', flexShrink: 0, marginTop: 2 }} />
        <span>
          {isKTouch ? (
            <>
              直接点击 <strong style={{ color: '#f1f5f9' }}>3D K-Touch 屏幕上的骑士纹章</strong> 依次点亮并按下 [F] 变身！变身后点击任意主骑即可<strong style={{ color: '#fde047' }}>召唤最终形态</strong>，拖动旋转视角还可看到侧挂在右腰的 1:1 帝骑驱动器！
            </>
          ) : (
            <>
              可直接用鼠标<strong style={{ color: '#f1f5f9' }}>拖拽3D腰带左右拉手</strong>拉开/合拢，或将下方卡片<strong style={{ color: '#f1f5f9' }}>直接拖到腰带上</strong>插卡！点击底部按键可触发 CSM 台词/BGM。
            </>
          )}
        </span>
      </div>
    </aside>
  );
};
