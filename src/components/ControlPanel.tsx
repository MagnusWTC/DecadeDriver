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
  phase: DriverPhase;
  loadedCard: RiderCard | null;
  selectedCard: RiderCard;
  onOpenDriver: () => void;
  onCloseDriver: () => void;
  onEjectCard: () => void;
  onAutoHenshin: () => void;
}

const PHASE_BADGES: Record<DriverPhase, { label: string; color: string }> = {
  CLOSED: { label: '待机闭合 · STANDBY', color: '#94a3b8' },
  OPENING: { label: '拉手展开中...', color: '#38bdf8' },
  OPEN: { label: '卡槽就绪 · INSERT CARD', color: '#22d3ee' },
  INSERTING: { label: '条码光学扫描中...', color: '#facc15' },
  CARD_LOADED: { label: '卡片已插入 · 请合拢变身!', color: '#ff1f7a' },
  CLOSING: { label: '核心锁定中...', color: '#ff1f7a' },
  TRANSFORMED: { label: '变身激活 · HENSHIN ACTIVE', color: '#4ade80' }
};

export const ControlPanel: React.FC<ControlPanelProps> = ({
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

      const bars = 24;
      const barW = w / bars - 2;
      const accent = loadedCard?.glowColor || '#ff1f7a';

      for (let i = 0; i < bars; i++) {
        const val = data[i * 2] || 0;
        const barH = Math.max(3, (val / 255) * (h - 4));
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
  }, [loadedCard]);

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
