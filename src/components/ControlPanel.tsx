import React, { useEffect, useRef } from 'react';
import {
  ArrowLeftRight,
  LogOut,
  Zap,
  Sparkles,
  Hand
} from 'lucide-react';
import { DriverPhase, RiderCard } from '../types/rider';
import { soundEngine } from '../audio/soundEngine';

interface ControlPanelProps {
  isMobile: boolean;
  bookerCollapsed: boolean;
  phase: DriverPhase;
  loadedCard: RiderCard | null;
  selectedCard: RiderCard;
  onOpenDriver: () => void;
  onCloseDriver: () => void;
  onEjectCard: () => void;
  onAutoHenshin: () => void;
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
  bookerCollapsed,
  phase,
  loadedCard,
  selectedCard,
  onOpenDriver,
  onCloseDriver,
  onEjectCard,
  onAutoHenshin
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isOpen = phase === 'OPEN' || phase === 'CARD_LOADED' || phase === 'INSERTING';
  const badge = PHASE_BADGES[phase];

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

  // Mobile Layout: Compact Thumb-Friendly Floating Dock above Ride Booker (ZERO 3D overlap!)
  if (isMobile) {
    return (
      <div
        style={{
          position: 'fixed',
          left: 8,
          right: 8,
          bottom: bookerCollapsed ? 'calc(64px + env(safe-area-inset-bottom))' : 'calc(230px + env(safe-area-inset-bottom))',
          zIndex: 26,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          pointerEvents: 'none',
          transition: 'bottom 0.25s ease'
        }}
      >
        {/* Slim Status + Live Mini Audio Spectrum Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '4px 10px',
            borderRadius: 999,
            background: 'rgba(10, 11, 18, 0.78)',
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
            width={64}
            height={14}
            style={{ width: 64, height: 14, flexShrink: 0 }}
          />
        </div>

        {/* Thumb Action Row */}
        <div
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            gap: 6,
            justifyContent: 'center'
          }}
        >
          {!isOpen ? (
            <button
              className="btn-tactile btn-cyan"
              onClick={onOpenDriver}
              style={{ flex: 1, padding: '9px 10px', fontSize: 12 }}
            >
              <ArrowLeftRight size={14} />
              <span>拉开腰带</span>
            </button>
          ) : (
            <button
              className={`btn-tactile btn-magenta ${phase === 'CARD_LOADED' ? 'pulse-magenta' : ''}`}
              onClick={onCloseDriver}
              disabled={phase === 'INSERTING'}
              style={{ flex: 1, padding: '9px 10px', fontSize: 12 }}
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
              padding: '9px 10px',
              fontSize: 12,
              borderColor: 'rgba(255, 31, 122, 0.5)',
              background: 'rgba(18, 12, 22, 0.84)',
              color: '#ffd1e5',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            <Sparkles size={13} style={{ color: '#ff4da6', flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
              变身:{selectedCard.nameCn}
            </span>
          </button>

          {loadedCard && (
            <button
              className="btn-tactile"
              onClick={onEjectCard}
              aria-label="退卡"
              style={{
                padding: '9px 11px',
                fontSize: 12,
                background: 'rgba(15, 16, 26, 0.84)',
                flexShrink: 0
              }}
            >
              <LogOut size={14} />
            </button>
          )}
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

      {/* Primary Mechanical Controls */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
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
          可直接用鼠标<strong style={{ color: '#f1f5f9' }}>拖拽3D腰带左右拉手</strong>拉开/合拢，或将下方卡片<strong style={{ color: '#f1f5f9' }}>直接拖到腰带上</strong>插卡！点击底部按键可触发 CSM 台词/BGM。
        </span>
      </div>
    </aside>
  );
};
