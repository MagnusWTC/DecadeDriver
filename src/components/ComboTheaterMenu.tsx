import React from 'react';
import { Clapperboard, Play, Square } from 'lucide-react';
import { COMBO_SCRIPTS, ComboScript } from '../data/combos';

interface ComboTheaterMenuProps {
  isMobile: boolean;
  isMobileLandscape?: boolean;
  open: boolean;
  activeComboId: string | null;
  onClose: () => void;
  onStartCombo: (script: ComboScript) => void;
  onStopCombo: () => void;
}

export const ComboTheaterMenu: React.FC<ComboTheaterMenuProps> = ({
  isMobile,
  isMobileLandscape = false,
  open,
  activeComboId,
  onClose,
  onStartCombo,
  onStopCombo
}) => {
  if (!open) return null;

  return (
    <>
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 58,
          pointerEvents: 'auto'
        }}
      />
      <div
        className="hud-glass"
        style={{
          position: 'fixed',
          top: isMobile
            ? isMobileLandscape
              ? 'calc(max(6px, var(--safe-top)) + 44px)'
              : 'calc(max(8px, var(--safe-top)) + 48px)'
            : 64,
          ...(isMobileLandscape
            ? { left: '50%', transform: 'translateX(-50%)' }
            : { right: isMobile ? 8 : 16 }),
          width: isMobile ? 'min(340px, calc(var(--stage-w) - 20px))' : 332,
          maxHeight: isMobileLandscape ? 'calc(var(--stage-h) - 62px)' : undefined,
          overflowY: isMobileLandscape ? 'auto' : undefined,
          borderRadius: 14,
          padding: 8,
          zIndex: 60,
          pointerEvents: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          background: 'rgba(10, 11, 19, 0.96)',
          borderColor: 'rgba(255, 31, 122, 0.45)',
          boxShadow: '0 18px 46px rgba(0, 0, 0, 0.78)'
        }}
      >
        <div
          className="font-display"
          style={{
            fontSize: 10.5,
            color: '#ff6ba9',
            letterSpacing: '0.12em',
            padding: '4px 8px 4px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <Clapperboard size={12} />
            <span>剧版连招剧场 · COMBO THEATER</span>
          </span>
          {activeComboId && (
            <button
              onClick={() => {
                onStopCombo();
                onClose();
              }}
              style={{
                background: 'rgba(239, 68, 68, 0.2)',
                border: '1px solid rgba(239, 68, 68, 0.5)',
                color: '#fca5a5',
                borderRadius: 5,
                padding: '2px 7px',
                fontSize: 10,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3
              }}
            >
              <Square size={9} />
              <span>停止</span>
            </button>
          )}
        </div>

        {COMBO_SCRIPTS.map((script) => {
          const isRunning = activeComboId === script.id;
          return (
            <button
              key={script.id}
              className="btn-tactile"
              onClick={() => {
                onStartCombo(script);
                onClose();
              }}
              style={{
                width: '100%',
                justifyContent: 'space-between',
                padding: '8px 10px',
                textAlign: 'left',
                borderColor: isRunning ? script.accent : 'rgba(255, 255, 255, 0.09)',
                background: isRunning
                  ? `linear-gradient(135deg, ${script.accent}38, rgba(16, 17, 28, 0.8))`
                  : 'rgba(255, 255, 255, 0.035)'
              }}
            >
              <div style={{ minWidth: 0, flex: 1 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 800,
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    flexWrap: 'wrap'
                  }}
                >
                  <span>{script.title}</span>
                  <span
                    style={{
                      fontSize: 9,
                      padding: '1px 5px',
                      borderRadius: 4,
                      background: `${script.accent}28`,
                      color: script.accent,
                      border: `1px solid ${script.accent}66`
                    }}
                  >
                    {script.badge}
                  </span>
                </div>
                <div style={{ fontSize: 10.5, color: '#94a3b8', marginTop: 3, lineHeight: 1.35 }}>
                  {script.subtitle}
                </div>
              </div>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  fontSize: 10.5,
                  fontWeight: 800,
                  color: isRunning ? '#4ade80' : script.accent,
                  flexShrink: 0,
                  marginLeft: 8
                }}
              >
                <Play size={11} />
                <span>{isRunning ? '演播中' : '播放'}</span>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
};
