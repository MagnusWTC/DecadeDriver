import React, { useState } from 'react';
import { RotateCw, X, ArrowDownToLine, Sparkles } from 'lucide-react';
import { RiderCard } from '../types/rider';
import { getCardBackDataUrl, getCardFrontDataUrl } from '../textures/cardTexture';

interface CardInspectorModalProps {
  card: RiderCard | null;
  onClose: () => void;
  onInsert: (card: RiderCard) => void;
  onAutoHenshin: (card: RiderCard) => void;
}

export const CardInspectorModal: React.FC<CardInspectorModalProps> = ({
  card,
  onClose,
  onInsert,
  onAutoHenshin
}) => {
  const [flipped, setFlipped] = useState(false);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  if (!card) return null;

  const frontUrl = getCardFrontDataUrl(card);
  const backUrl = getCardBackDataUrl(card);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -ny * 26, ry: nx * 26 });
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(5, 6, 12, 0.78)',
        backdropFilter: 'blur(10px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hud-glass"
        style={{
          width: '100%',
          maxWidth: 680,
          maxHeight: '88dvh',
          overflowY: 'auto',
          borderRadius: 18,
          padding: 20,
          display: 'flex',
          gap: 20,
          alignItems: 'center',
          flexWrap: 'wrap',
          justifyContent: 'center',
          border: `1px solid ${card.glowColor}66`,
          boxShadow: `0 24px 64px rgba(0,0,0,0.75), 0 0 42px ${card.glowColor}33`
        }}
      >
        {/* Interactive 3D Tilting & Flipping Rider Card */}
        <div
          className="flip-scene"
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setTilt({ rx: 0, ry: 0 })}
          onClick={() => setFlipped((f) => !f)}
          style={{
            width: 'min(220px, 52vw)',
            aspectRatio: '59 / 86',
            cursor: 'pointer',
            flexShrink: 0
          }}
        >
          <div
            style={{
              width: '100%',
              height: '100%',
              transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
              transition: 'transform 0.12s ease-out',
              transformStyle: 'preserve-3d'
            }}
          >
            <div className={`flip-card-inner ${flipped ? 'is-flipped' : ''}`}>
              <div
                className="flip-face"
                style={{
                  boxShadow: `0 16px 40px rgba(0,0,0,0.65), 0 0 24px ${card.glowColor}55`
                }}
              >
                <img
                  src={frontUrl}
                  alt={card.nameEn}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
              <div
                className="flip-face flip-face-back"
                style={{
                  boxShadow: '0 16px 40px rgba(0,0,0,0.65)'
                }}
              >
                <img
                  src={backUrl}
                  alt="Decade Card Back"
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Card Lore & Controls */}
        <div style={{ flex: 1, minWidth: 250, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div
                className="font-display"
                style={{
                  fontSize: 11,
                  letterSpacing: '0.16em',
                  color: card.glowColor,
                  fontWeight: 800
                }}
              >
                {card.voicePrefix} // {card.code}
              </div>
              <h2
                className="font-display"
                style={{ fontSize: 24, fontWeight: 900, color: '#ffffff', marginTop: 2 }}
              >
                {card.nameEn}
              </h2>
              <div style={{ fontSize: 14, color: '#cbd5e1', fontWeight: 600 }}>
                {card.nameCn} · {card.nameJp}
              </div>
            </div>

            <button
              className="btn-tactile"
              onClick={onClose}
              style={{ padding: 6 }}
              title="关闭"
            >
              <X size={16} />
            </button>
          </div>

          <p style={{ fontSize: 13, lineHeight: 1.6, color: '#cbd5e1' }}>
            {card.description}
          </p>

          {/* Optical Barcode Telemetry */}
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 8,
              background: 'rgba(0,0,0,0.45)',
              border: '1px solid rgba(255,255,255,0.08)'
            }}
          >
            <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.1em' }}>
              CSM OPTICAL BARCODE PATTERN
            </div>
            <div
              className="font-display"
              style={{
                fontSize: 12,
                color: card.glowColor,
                letterSpacing: '0.18em',
                marginTop: 4
              }}
            >
              {card.barcode}
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
              语音播报：{card.voiceJp}
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
            <button
              className="btn-tactile"
              onClick={() => setFlipped((f) => !f)}
              style={{ padding: '8px 12px', fontSize: 12 }}
            >
              <RotateCw size={14} />
              <span>翻转正/背面</span>
            </button>

            <button
              className="btn-tactile btn-cyan"
              onClick={() => {
                onInsert(card);
                onClose();
              }}
              style={{ padding: '8px 14px', fontSize: 12 }}
            >
              <ArrowDownToLine size={14} />
              <span>插入腰带</span>
            </button>

            <button
              className="btn-tactile btn-magenta"
              onClick={() => {
                onAutoHenshin(card);
                onClose();
              }}
              style={{ padding: '8px 14px', fontSize: 12 }}
            >
              <Sparkles size={14} />
              <span>一键变身</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
