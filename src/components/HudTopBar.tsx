import React from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Music,
  MessageSquareQuote,
  Volume2,
  VolumeX,
  Mic,
  MicOff
} from 'lucide-react';
import { CameraPreset, DriverEdition } from '../types/rider';

interface HudTopBarProps {
  edition: DriverEdition;
  onEditionChange: (ed: DriverEdition) => void;
  cameraPreset: CameraPreset;
  onCameraPreset: (preset: CameraPreset) => void;
  muted: boolean;
  onToggleMute: () => void;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  bgmPlaying: boolean;
  onToggleBgm: () => void;
  onPlayQuote: () => void;
  hudHidden: boolean;
  onToggleHud: () => void;
}

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'HERO', label: '45° 展示' },
  { id: 'FRONT', label: '正面' },
  { id: 'SLOT', label: '卡槽' },
  { id: 'SIDE', label: '侧面' },
  { id: 'WIDE', label: '全景' }
];

export const HudTopBar: React.FC<HudTopBarProps> = ({
  edition,
  onEditionChange,
  cameraPreset,
  onCameraPreset,
  muted,
  onToggleMute,
  voiceEnabled,
  onToggleVoice,
  bgmPlaying,
  onToggleBgm,
  onPlayQuote,
  hudHidden,
  onToggleHud
}) => {
  return (
    <header
      style={{
        position: 'fixed',
        top: 14,
        left: 16,
        right: 16,
        zIndex: 30,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        pointerEvents: 'none',
        flexWrap: 'wrap'
      }}
    >
      {/* Left Brand + Edition Switcher */}
      <div
        className="hud-glass"
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          padding: '8px 14px',
          borderRadius: 12
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            className="decade-barcode-bar"
            style={{ width: 26, height: 28, borderRadius: 4, flexShrink: 0 }}
          />
          <div>
            <div
              className="font-display"
              style={{
                fontSize: 15,
                fontWeight: 900,
                letterSpacing: '0.1em',
                color: '#ffffff',
                lineHeight: 1.1
              }}
            >
              DECADRIVER{' '}
              <span style={{ color: '#ff1f7a', fontSize: 12 }}>CSM 1:1</span>
            </div>
            <div style={{ fontSize: 11, color: '#94a3b8', letterSpacing: '0.06em' }}>
              假面骑士帝骑 · 3D仿真变身模拟器
            </div>
          </div>
        </div>

        <div
          style={{
            width: 1,
            height: 26,
            background: 'rgba(255,255,255,0.14)'
          }}
        />

        {/* Classic White vs Neo Magenta Switch */}
        <div
          style={{
            display: 'flex',
            background: 'rgba(0,0,0,0.45)',
            borderRadius: 8,
            padding: 3,
            gap: 3
          }}
        >
          <button
            className="btn-tactile"
            onClick={() => onEditionChange('CLASSIC')}
            style={{
              padding: '4px 10px',
              fontSize: 12,
              border: 'none',
              background:
                edition === 'CLASSIC' ? 'rgba(241, 245, 249, 0.92)' : 'transparent',
              color: edition === 'CLASSIC' ? '#0f172a' : '#94a3b8'
            }}
          >
            经典白 (2009)
          </button>
          <button
            className="btn-tactile"
            onClick={() => onEditionChange('NEO')}
            style={{
              padding: '4px 10px',
              fontSize: 12,
              border: 'none',
              background:
                edition === 'NEO'
                  ? 'linear-gradient(135deg, #e60064, #b8004f)'
                  : 'transparent',
              color: edition === 'NEO' ? '#ffffff' : '#94a3b8'
            }}
          >
            品红 NEO (2019)
          </button>
        </div>
      </div>

      {/* Center Camera Presets (hidden in Zen mode) */}
      {!hudHidden && (
        <div
          className="hud-glass"
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '6px 8px',
            borderRadius: 12
          }}
        >
          <Camera size={14} style={{ color: '#94a3b8', marginLeft: 4, marginRight: 4 }} />
          {CAMERA_OPTIONS.map((cam) => {
            const active = cameraPreset === cam.id;
            return (
              <button
                key={cam.id}
                className="btn-tactile"
                onClick={() => onCameraPreset(cam.id)}
                style={{
                  padding: '4px 9px',
                  fontSize: 12,
                  border: active
                    ? '1px solid rgba(255, 31, 122, 0.65)'
                    : '1px solid transparent',
                  background: active ? 'rgba(230, 0, 100, 0.25)' : 'transparent',
                  color: active ? '#ffffff' : '#94a3b8'
                }}
              >
                {cam.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Right CSM Sound, BGM, Quotes & Zen Toggle */}
      <div
        className="hud-glass"
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 10px',
          borderRadius: 12
        }}
      >
        <button
          className={`btn-tactile ${bgmPlaying ? 'btn-magenta' : ''}`}
          onClick={onToggleBgm}
          title="切换 CSM 变身 BGM (快捷键 B)"
          style={{ padding: '5px 10px', fontSize: 12 }}
        >
          <Music size={14} />
          <span>{bgmPlaying ? 'BGM ON' : 'BGM'}</span>
        </button>

        <button
          className="btn-tactile"
          onClick={onPlayQuote}
          title="播放门矢士经典台词 (快捷键 V)"
          style={{ padding: '5px 10px', fontSize: 12 }}
        >
          <MessageSquareQuote size={14} style={{ color: '#ff5ca1' }} />
          <span>台词</span>
        </button>

        <button
          className="btn-tactile"
          onClick={onToggleVoice}
          title={voiceEnabled ? '关闭腰带语音播报' : '开启腰带语音播报'}
          style={{
            padding: '5px 8px',
            color: voiceEnabled ? '#38bdf8' : '#64748b'
          }}
        >
          {voiceEnabled ? <Mic size={15} /> : <MicOff size={15} />}
        </button>

        <button
          className="btn-tactile"
          onClick={onToggleMute}
          title={muted ? '取消静音' : '静音'}
          style={{
            padding: '5px 8px',
            color: muted ? '#ef4444' : '#f8fafc'
          }}
        >
          {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>

        <button
          className="btn-tactile"
          onClick={onToggleHud}
          title={hudHidden ? '显示交互界面' : '纯净 3D 展示模式'}
          style={{ padding: '5px 8px' }}
        >
          {hudHidden ? <Eye size={15} /> : <EyeOff size={15} />}
        </button>
      </div>
    </header>
  );
};
