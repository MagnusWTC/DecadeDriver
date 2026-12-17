import React, { useState } from 'react';
import {
  Camera,
  Eye,
  EyeOff,
  Music,
  MessageSquareQuote,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  ChevronDown,
  Square
} from 'lucide-react';
import { CameraPreset, DriverEdition } from '../types/rider';
import { BGM_TRACKS, BgmTrackId } from '../audio/soundEngine';

interface HudTopBarProps {
  isMobile: boolean;
  edition: DriverEdition;
  onEditionChange: (ed: DriverEdition) => void;
  cameraPreset: CameraPreset;
  onCameraPreset: (preset: CameraPreset) => void;
  muted: boolean;
  onToggleMute: () => void;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  bgmPlaying: boolean;
  bgmTrackId: BgmTrackId;
  onSelectBgmTrack: (trackId: BgmTrackId) => void;
  onStopBgm: () => void;
  onPlayQuote: () => void;
  hudHidden: boolean;
  onToggleHud: () => void;
}

const CAMERA_OPTIONS: { id: CameraPreset; label: string; short: string }[] = [
  { id: 'HERO', label: '45° 展示', short: '45°' },
  { id: 'FRONT', label: '正面', short: '正面' },
  { id: 'SLOT', label: '卡槽', short: '卡槽' },
  { id: 'SIDE', label: '侧面', short: '侧面' },
  { id: 'WIDE', label: '全景', short: '全景' }
];

export const HudTopBar: React.FC<HudTopBarProps> = ({
  isMobile,
  edition,
  onEditionChange,
  cameraPreset,
  onCameraPreset,
  muted,
  onToggleMute,
  voiceEnabled,
  onToggleVoice,
  bgmPlaying,
  bgmTrackId,
  onSelectBgmTrack,
  onStopBgm,
  onPlayQuote,
  hudHidden,
  onToggleHud
}) => {
  const [bgmMenuOpen, setBgmMenuOpen] = useState(false);
  const activeTrack = BGM_TRACKS.find((t) => t.id === bgmTrackId) ?? BGM_TRACKS[0];

  const renderBgmMenu = () => {
    if (!bgmMenuOpen) return null;
    return (
      <>
        <div
          onClick={() => setBgmMenuOpen(false)}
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
            top: isMobile ? 'calc(max(8px, env(safe-area-inset-top)) + 48px)' : 64,
            right: isMobile ? 8 : 16,
            width: isMobile ? 236 : 250,
            borderRadius: 12,
            padding: 6,
            zIndex: 60,
            pointerEvents: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            background: 'rgba(10, 11, 19, 0.96)',
            borderColor: 'rgba(255, 31, 122, 0.42)'
          }}
        >
          <div
            className="font-display"
            style={{
              fontSize: 10,
              color: '#ff6ba9',
              letterSpacing: '0.12em',
              padding: '3px 8px 4px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}
          >
            <span>CSM 战斗 &amp; 处刑曲</span>
            {bgmPlaying && (
              <button
                onClick={() => {
                  onStopBgm();
                  setBgmMenuOpen(false);
                }}
                style={{
                  background: 'rgba(239, 68, 68, 0.18)',
                  border: '1px solid rgba(239, 68, 68, 0.45)',
                  color: '#fca5a5',
                  borderRadius: 5,
                  padding: '2px 6px',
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
          {BGM_TRACKS.map((track) => {
            const isCurrent = bgmPlaying && bgmTrackId === track.id;
            const isExecution = track.id === 'ride_the_wind';
            return (
              <button
                key={track.id}
                className="btn-tactile"
                onClick={() => {
                  onSelectBgmTrack(track.id);
                  setBgmMenuOpen(false);
                }}
                style={{
                  width: '100%',
                  justifyContent: 'space-between',
                  padding: '7px 9px',
                  textAlign: 'left',
                  borderColor: isCurrent
                    ? '#ff1f7a'
                    : isExecution
                      ? 'rgba(255, 31, 122, 0.28)'
                      : 'rgba(255, 255, 255, 0.08)',
                  background: isCurrent
                    ? 'linear-gradient(135deg, rgba(230, 0, 100, 0.36), rgba(184, 0, 79, 0.22))'
                    : 'rgba(255, 255, 255, 0.03)'
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      color: isCurrent ? '#ffffff' : '#f1f5f9',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 5
                    }}
                  >
                    <span>{track.title}</span>
                    {track.id === 'parallel_world' && (
                      <span
                        style={{
                          fontSize: 9,
                          padding: '1px 5px',
                          borderRadius: 4,
                          background: 'rgba(34, 211, 238, 0.2)',
                          color: '#67e8f9',
                          border: '1px solid rgba(34, 211, 238, 0.45)'
                        }}
                      >
                        已预载
                      </span>
                    )}
                    {isExecution && (
                      <span
                        style={{
                          fontSize: 9,
                          padding: '1px 5px',
                          borderRadius: 4,
                          background: 'rgba(255, 31, 122, 0.28)',
                          color: '#ff94c2',
                          border: '1px solid rgba(255, 31, 122, 0.5)'
                        }}
                      >
                        处刑曲
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 1 }}>
                    {track.subtitle}
                  </div>
                </div>
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 800,
                    color: isCurrent ? '#4ade80' : '#64748b',
                    flexShrink: 0
                  }}
                >
                  {isCurrent ? '播放中' : '播放'}
                </span>
              </button>
            );
          })}
        </div>
      </>
    );
  };
  if (isMobile) {
    return (
      <header
        style={{
          position: 'fixed',
          top: 'max(8px, env(safe-area-inset-top))',
          left: 8,
          right: 8,
          zIndex: 30,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          pointerEvents: 'none'
        }}
      >
        {/* Row 1: Compact Brand + Edition Toggle + Sound Icons */}
        <div
          className="hud-glass"
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            padding: '6px 8px',
            borderRadius: 12
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <div
              className="decade-barcode-bar"
              style={{ width: 16, height: 20, borderRadius: 3, flexShrink: 0 }}
            />
            <span
              className="font-display"
              style={{
                fontSize: 12,
                fontWeight: 900,
                letterSpacing: '0.06em',
                color: '#ffffff',
                whiteSpace: 'nowrap'
              }}
            >
              DECADE
            </span>

            {/* White / Neo compact pill */}
            <div
              style={{
                display: 'flex',
                background: 'rgba(0,0,0,0.5)',
                borderRadius: 7,
                padding: 2,
                gap: 2
              }}
            >
              <button
                className="btn-tactile"
                onClick={() => onEditionChange('CLASSIC')}
                style={{
                  padding: '3px 6px',
                  fontSize: 10.5,
                  whiteSpace: 'nowrap',
                  border: 'none',
                  borderRadius: 5,
                  background:
                    edition === 'CLASSIC' ? 'rgba(241, 245, 249, 0.94)' : 'transparent',
                  color: edition === 'CLASSIC' ? '#0f172a' : '#94a3b8'
                }}
              >
                白帝
              </button>
              <button
                className="btn-tactile"
                onClick={() => onEditionChange('NEO')}
                style={{
                  padding: '3px 6px',
                  fontSize: 10.5,
                  whiteSpace: 'nowrap',
                  border: 'none',
                  borderRadius: 5,
                  background:
                    edition === 'NEO'
                      ? 'linear-gradient(135deg, #e60064, #b8004f)'
                      : 'transparent',
                  color: edition === 'NEO' ? '#ffffff' : '#94a3b8'
                }}
              >
                品红
              </button>
            </div>
          </div>

          {/* Compact Audio & Zen controls */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 3, flexShrink: 0 }}>
            <button
              className={`btn-tactile ${bgmPlaying ? 'btn-magenta' : ''}`}
              onClick={() => setBgmMenuOpen((o) => !o)}
              aria-label="选择战斗BGM与处刑曲"
              style={{ padding: '5px 6px', fontSize: 10.5, gap: 3, whiteSpace: 'nowrap' }}
            >
              <Music size={12} />
              <span>{bgmPlaying ? activeTrack.shortLabel : 'BGM'}</span>
            </button>
            <button
              className="btn-tactile"
              onClick={onPlayQuote}
              aria-label="台词"
              style={{ padding: '5px 7px', color: '#ff5ca1' }}
            >
              <MessageSquareQuote size={13} />
            </button>
            <button
              className="btn-tactile"
              onClick={onToggleVoice}
              aria-label="唱名"
              style={{
                padding: '5px 7px',
                color: voiceEnabled ? '#38bdf8' : '#64748b'
              }}
            >
              {voiceEnabled ? <Mic size={13} /> : <MicOff size={13} />}
            </button>
            <button
              className="btn-tactile"
              onClick={onToggleMute}
              aria-label="静音"
              style={{
                padding: '5px 7px',
                color: muted ? '#ef4444' : '#f8fafc'
              }}
            >
              {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            </button>
            <button
              className="btn-tactile"
              onClick={onToggleHud}
              aria-label="纯净模式"
              style={{ padding: '5px 7px' }}
            >
              {hudHidden ? <Eye size={13} /> : <EyeOff size={13} />}
            </button>
          </div>
        </div>

        {/* Row 2: Slim horizontal Camera Presets bar */}
        {!hudHidden && (
          <div
            className="hud-glass no-scrollbar"
            style={{
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 4,
              padding: '4px 6px',
              borderRadius: 10,
              overflowX: 'auto'
            }}
          >
            <Camera size={13} style={{ color: '#94a3b8', flexShrink: 0, marginLeft: 3 }} />
            <div style={{ display: 'flex', gap: 4, flex: 1, justifyContent: 'space-around' }}>
              {CAMERA_OPTIONS.map((cam) => {
                const active = cameraPreset === cam.id;
                return (
                  <button
                    key={cam.id}
                    className="btn-tactile"
                    onClick={() => onCameraPreset(cam.id)}
                    style={{
                      flex: 1,
                      padding: '4px 6px',
                      fontSize: 11,
                      whiteSpace: 'nowrap',
                      border: active
                        ? '1px solid rgba(255, 31, 122, 0.65)'
                        : '1px solid transparent',
                      background: active ? 'rgba(230, 0, 100, 0.28)' : 'transparent',
                      color: active ? '#ffffff' : '#94a3b8'
                    }}
                  >
                    {cam.short}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {renderBgmMenu()}
      </header>
    );
  }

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

      {/* Center Camera Presets */}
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
          borderRadius: 12,
          position: 'relative'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            className={`btn-tactile ${bgmPlaying ? 'btn-magenta' : ''}`}
            onClick={() => setBgmMenuOpen((o) => !o)}
            title="选择战斗 BGM / 处刑曲 (快捷键 B 切换)"
            style={{ padding: '5px 10px', fontSize: 12 }}
          >
            <Music size={14} />
            <span>{bgmPlaying ? `BGM · ${activeTrack.shortLabel}` : 'BGM / 处刑曲'}</span>
            <ChevronDown size={13} />
          </button>
        </div>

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
      {renderBgmMenu()}
    </header>
  );
};
