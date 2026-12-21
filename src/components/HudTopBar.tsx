import React, { useState } from 'react';
import {
  Aperture,
  Camera,
  Clapperboard,
  Eye,
  EyeOff,
  Music,
  MessageSquareQuote,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  Mic,
  MicOff,
  ChevronDown,
  Square,
  SlidersHorizontal,
  X,
  BookOpen,
  Sword,
  Crosshair,
  RotateCw
} from 'lucide-react';
import { CameraPreset, DeviceMode } from '../types/rider';
import { RideBookerMode } from '../three/RideBooker3D';
import { BGM_TRACKS, BgmTrackId } from '../audio/soundEngine';
import { ComboScript } from '../data/combos';
import { ComboTheaterMenu } from './ComboTheaterMenu';

interface HudTopBarProps {
  isMobile: boolean;
  isMobileLandscape?: boolean;
  onToggleOrientation?: () => void;
  deviceMode: DeviceMode;
  onDeviceModeChange: (mode: DeviceMode) => void;
  rideBookerMode?: RideBookerMode;
  onRideBookerModeChange?: (mode: RideBookerMode) => void;
  onTriggerRideBookerAction?: () => void;
  cinematicEnabled: boolean;
  onToggleCinematic: () => void;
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
  activeComboId: string | null;
  onStartCombo: (script: ComboScript) => void;
  onStopCombo: () => void;
  onCapturePhoto: () => void;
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
  isMobileLandscape = false,
  onToggleOrientation,
  deviceMode,
  onDeviceModeChange,
  rideBookerMode = 'HOLSTERED',
  onRideBookerModeChange,
  onTriggerRideBookerAction,
  cinematicEnabled,
  onToggleCinematic,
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
  activeComboId,
  onStartCombo,
  onStopCombo,
  onCapturePhoto,
  hudHidden,
  onToggleHud
}) => {
  const [bgmMenuOpen, setBgmMenuOpen] = useState(false);
  const [comboMenuOpen, setComboMenuOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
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
            top: isMobile
              ? isMobileLandscape
                ? 'calc(max(6px, var(--safe-top)) + 44px)'
                : 'calc(max(8px, var(--safe-top)) + 48px)'
              : 64,
            ...(isMobileLandscape
              ? { left: '50%', transform: 'translateX(-50%)' }
              : { right: isMobile ? 8 : 16 }),
            width: isMobile ? 248 : 250,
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
          top: isMobileLandscape ? 'max(6px, var(--safe-top))' : 'max(8px, var(--safe-top))',
          left: isMobileLandscape ? 'var(--safe-x)' : 8,
          right: isMobileLandscape ? 'var(--safe-x)' : 8,
          zIndex: 30,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          pointerEvents: 'none'
        }}
      >
        {/* Single sleek top bar: pixel-centered on landscape & tablets, never blocks the 3D belt */}
        <div
          className="hud-glass"
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: isMobileLandscape ? 6 : 5,
            padding: isMobileLandscape ? '4px 7px' : '5px 7px',
            borderRadius: 12,
            width: '100%',
            maxWidth: isMobileLandscape ? 640 : 640,
            margin: '0 auto'
          }}
        >
          {/* Left: 4 Belt Mode Switcher (白帝 / 品红 / 神主 / 21) with guaranteed space */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              background: 'rgba(0,0,0,0.48)',
              borderRadius: 8,
              padding: 2,
              gap: 2,
              minWidth: 0,
              flex: '1 1 auto'
            }}
          >
            {(
              [
                { id: 'CLASSIC', label: '白帝', bg: 'rgba(241, 245, 249, 0.95)', fg: '#0f172a' },
                { id: 'NEO', label: '品红', bg: 'linear-gradient(135deg, #e60064, #b8004f)', fg: '#ffffff' },
                { id: 'KTOUCH', label: '神主', bg: 'linear-gradient(135deg, #0284c7, #2563eb)', fg: '#ffffff' },
                { id: 'KTOUCH_21', label: '神主21', bg: 'linear-gradient(135deg, #d97706, #e60064)', fg: '#ffffff' }
              ] as const
            ).map((m) => {
              const active = deviceMode === m.id;
              return (
                <button
                  key={m.id}
                  className="btn-tactile"
                  onClick={() => onDeviceModeChange(m.id)}
                  style={{
                    flex: 1,
                    padding: '5px 4px',
                    fontSize: 11,
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    border: 'none',
                    borderRadius: 6,
                    background: active ? m.bg : 'transparent',
                    color: active ? m.fg : '#94a3b8'
                  }}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Right: Orientation Toggle (横屏/竖屏) + BGM / Tools Menu / Pure Mode */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
            {onToggleOrientation && (
              <button
                className={`btn-tactile ${isMobileLandscape ? 'btn-cyan' : ''}`}
                onClick={onToggleOrientation}
                aria-label={isMobileLandscape ? '切换竖屏' : '切换横屏'}
                title={isMobileLandscape ? '切换竖屏' : '切换横屏'}
                style={{
                  padding: '6px 7px',
                  fontSize: 11,
                  gap: 3,
                  whiteSpace: 'nowrap'
                }}
              >
                <RotateCw size={12} />
                <span>{isMobileLandscape ? '竖屏' : '横屏'}</span>
              </button>
            )}
            <button
              className={`btn-tactile ${bgmPlaying ? 'btn-magenta' : ''}`}
              onClick={() => {
                setComboMenuOpen(false);
                setMobileToolsOpen(false);
                setBgmMenuOpen((o) => !o);
              }}
              aria-label="选择战斗BGM与处刑曲"
              style={{ padding: '6px 7px', fontSize: 11, gap: 3, whiteSpace: 'nowrap' }}
            >
              <Music size={13} />
            </button>
            {!hudHidden && (
              <button
                className={`btn-tactile ${mobileToolsOpen || activeComboId ? 'btn-cyan' : ''}`}
                onClick={() => {
                  setBgmMenuOpen(false);
                  setComboMenuOpen(false);
                  setMobileToolsOpen((o) => !o);
                }}
                aria-label="视角与更多工具"
                style={{ padding: '6px 7px', fontSize: 11 }}
              >
                {mobileToolsOpen ? <X size={13} /> : <SlidersHorizontal size={13} />}
              </button>
            )}
            <button
              className="btn-tactile"
              onClick={() => {
                setMobileToolsOpen(false);
                setBgmMenuOpen(false);
                setComboMenuOpen(false);
                onToggleHud();
              }}
              aria-label="纯净模式"
              style={{ padding: '6px 7px' }}
            >
              {hudHidden ? <Eye size={13} /> : <EyeOff size={13} />}
            </button>
          </div>
        </div>

        {/* Collapsible Mobile Tools Popover (Cameras, Cinematic, Theater, Photo, Quotes, Audio) */}
        {!hudHidden && mobileToolsOpen && (
          <>
            <div
              onClick={() => setMobileToolsOpen(false)}
              style={{
                position: 'fixed',
                inset: 0,
                zIndex: 55,
                pointerEvents: 'auto'
              }}
            />
            <div
              className="hud-glass"
              style={{
                position: 'fixed',
                top: isMobileLandscape
                  ? 'calc(max(6px, var(--safe-top)) + 44px)'
                  : 'calc(max(8px, var(--safe-top)) + 48px)',
                left: isMobileLandscape ? 'var(--safe-x)' : 8,
                right: isMobileLandscape ? 'var(--safe-x)' : 8,
                maxWidth: 460,
                margin: '0 auto',
                zIndex: 58,
                pointerEvents: 'auto',
                borderRadius: 14,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                background: 'rgba(10, 11, 19, 0.95)',
                borderColor: 'rgba(255, 31, 122, 0.35)'
              }}
            >
              {/* Camera Angles */}
              <div>
                <div
                  style={{
                    fontSize: 10,
                    color: '#94a3b8',
                    marginBottom: 6,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Camera size={12} /> 视角切换
                  </span>
                  <button
                    className="btn-tactile"
                    onClick={onToggleCinematic}
                    style={{
                      padding: '3px 8px',
                      fontSize: 10.5,
                      borderColor: cinematicEnabled
                        ? 'rgba(34, 211, 238, 0.65)'
                        : 'rgba(255,255,255,0.12)',
                      background: cinematicEnabled ? 'rgba(6, 182, 212, 0.25)' : 'transparent',
                      color: cinematicEnabled ? '#67e8f9' : '#94a3b8'
                    }}
                  >
                    {cinematicEnabled ? <Video size={11} /> : <VideoOff size={11} />}
                    <span>特摄运镜: {cinematicEnabled ? '开' : '关'}</span>
                  </button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 5 }}>
                  {CAMERA_OPTIONS.map((cam) => {
                    const active = cameraPreset === cam.id;
                    return (
                      <button
                        key={cam.id}
                        className="btn-tactile"
                        onClick={() => {
                          onCameraPreset(cam.id);
                          setMobileToolsOpen(false);
                        }}
                        style={{
                          padding: '6px 4px',
                          fontSize: 11,
                          border: active
                            ? '1px solid rgba(255, 31, 122, 0.7)'
                            : '1px solid rgba(255,255,255,0.08)',
                          background: active ? 'rgba(230, 0, 100, 0.3)' : 'rgba(255,255,255,0.04)',
                          color: active ? '#ffffff' : '#cbd5e1'
                        }}
                      >
                        {cam.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick Features Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                <button
                  className={`btn-tactile ${activeComboId ? 'btn-magenta' : ''}`}
                  onClick={() => {
                    setMobileToolsOpen(false);
                    setComboMenuOpen(true);
                  }}
                  style={{ padding: '8px 6px', fontSize: 11.5 }}
                >
                  <Clapperboard size={13} style={{ color: activeComboId ? '#fff' : '#facc15' }} />
                  <span>{activeComboId ? '演播中' : '连招剧场'}</span>
                </button>
                <button
                  className="btn-tactile"
                  onClick={() => {
                    setMobileToolsOpen(false);
                    onCapturePhoto();
                  }}
                  style={{ padding: '8px 6px', fontSize: 11.5 }}
                >
                  <Aperture size={13} style={{ color: '#38bdf8' }} />
                  <span>门矢士拍照</span>
                </button>
                <button
                  className="btn-tactile"
                  onClick={() => {
                    onPlayQuote();
                    setMobileToolsOpen(false);
                  }}
                  style={{ padding: '8px 6px', fontSize: 11.5 }}
                >
                  <MessageSquareQuote size={13} style={{ color: '#ff5ca1' }} />
                  <span>经典台词</span>
                </button>
              </div>

              {/* 3D Ride Booker Weapon Morph (Book / Sword / Gun) */}
              {onRideBookerModeChange && (
                <div>
                  <div style={{ fontSize: 10, color: '#94a3b8', marginBottom: 5 }}>
                    卡盒武器形态 (RIDE BOOKER 3D)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 5 }}>
                    {(
                      [
                        { id: 'HOLSTERED', label: '腰挂', icon: null },
                        { id: 'BOOK_OPEN', label: '书盒', icon: <BookOpen size={11} /> },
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
                            padding: '6px 4px',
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
                  {rideBookerMode !== 'HOLSTERED' && onTriggerRideBookerAction && (
                    <button
                      className="btn-tactile btn-magenta"
                      onClick={() => {
                        onTriggerRideBookerAction();
                        setMobileToolsOpen(false);
                      }}
                      style={{ width: '100%', marginTop: 6, padding: '7px 10px', fontSize: 11.5 }}
                    >
                      {rideBookerMode === 'SWORD'
                        ? '挥剑斩击 · SLASH!'
                        : rideBookerMode === 'GUN'
                          ? '扣扳机射击 · BLAST!'
                          : '随机抽卡插入腰带'}
                    </button>
                  )}
                </div>
              )}

              {/* Sound Toggles */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                <button
                  className="btn-tactile"
                  onClick={onToggleVoice}
                  style={{
                    padding: '7px 8px',
                    fontSize: 11.5,
                    color: voiceEnabled ? '#38bdf8' : '#64748b'
                  }}
                >
                  {voiceEnabled ? <Mic size={13} /> : <MicOff size={13} />}
                  <span>腰带唱名: {voiceEnabled ? '开' : '关'}</span>
                </button>
                <button
                  className="btn-tactile"
                  onClick={onToggleMute}
                  style={{
                    padding: '7px 8px',
                    fontSize: 11.5,
                    color: muted ? '#ef4444' : '#f8fafc'
                  }}
                >
                  {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  <span>声音: {muted ? '已静音' : '开启'}</span>
                </button>
              </div>
            </div>
          </>
        )}

        {renderBgmMenu()}
        <ComboTheaterMenu
          isMobile={isMobile}
          open={comboMenuOpen}
          activeComboId={activeComboId}
          onClose={() => setComboMenuOpen(false)}
          onStartCombo={onStartCombo}
          onStopCombo={onStopCombo}
        />
      </header>
    );
  }

  return (
    <header
      style={{
        position: 'fixed',
        top: 12,
        left: 14,
        right: 14,
        zIndex: 30,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        pointerEvents: 'none',
        flexWrap: 'nowrap'
      }}
    >
      {/* Left Brand + Edition Switcher */}
      <div
        className="hud-glass"
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '6px 10px',
          borderRadius: 12,
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            className="decade-barcode-bar"
            style={{ width: 20, height: 24, borderRadius: 4, flexShrink: 0 }}
          />
          <div>
            <div
              className="font-display"
              style={{
                fontSize: 13.5,
                fontWeight: 900,
                letterSpacing: '0.08em',
                color: '#ffffff',
                lineHeight: 1.1,
                whiteSpace: 'nowrap'
              }}
            >
              DECADRIVER{' '}
              <span style={{ color: '#ff1f7a', fontSize: 11 }}>CSM</span>
            </div>
            <div style={{ fontSize: 10, color: '#94a3b8', letterSpacing: '0.04em', whiteSpace: 'nowrap' }}>
              假面骑士帝骑 · 3D仿真变身器
            </div>
          </div>
        </div>

        <div
          style={{
            width: 1,
            height: 22,
            background: 'rgba(255,255,255,0.14)'
          }}
        />

        {/* Classic White / Neo Magenta / K-Touch / K-Touch 21 Switch */}
        <div
          style={{
            display: 'flex',
            background: 'rgba(0,0,0,0.45)',
            borderRadius: 8,
            padding: 2,
            gap: 2
          }}
        >
          {(
            [
              {
                id: 'CLASSIC',
                label: '白帝',
                title: '2009 经典白帝骑驱动器',
                bg: 'rgba(241, 245, 249, 0.92)',
                fg: '#0f172a'
              },
              {
                id: 'NEO',
                label: '品红',
                title: '2019 品红 NEO 帝骑驱动器',
                bg: 'linear-gradient(135deg, #e60064, #b8004f)',
                fg: '#ffffff'
              },
              {
                id: 'KTOUCH',
                label: '神主牌',
                title: '2009 1:1 CSM K-Touch 神主牌触控模式（原腰带自动侧挂右腰）',
                bg: 'linear-gradient(135deg, #0284c7, #2563eb)',
                fg: '#ffffff'
              },
              {
                id: 'KTOUCH_21',
                label: '神主21',
                title: '2021 Neo K-Touch 21 神主牌21触控模式',
                bg: 'linear-gradient(135deg, #ca8a04, #e60064)',
                fg: '#ffffff'
              }
            ] as const
          ).map((m) => {
            const active = deviceMode === m.id;
            return (
              <button
                key={m.id}
                className="btn-tactile"
                onClick={() => onDeviceModeChange(m.id)}
                title={m.title}
                style={{
                  padding: '4px 7px',
                  fontSize: 11,
                  whiteSpace: 'nowrap',
                  border: 'none',
                  background: active ? m.bg : 'transparent',
                  color: active ? m.fg : '#94a3b8'
                }}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Center Camera Presets + Cinematic Director + Dimension Wall */}
      {!hudHidden && (
        <div
          className="hud-glass"
          style={{
            pointerEvents: 'auto',
            display: 'flex',
            alignItems: 'center',
            gap: 3,
            padding: '5px 7px',
            borderRadius: 12,
            flexShrink: 0
          }}
        >
          <Camera size={13} style={{ color: '#94a3b8', marginLeft: 3, marginRight: 2 }} />
          {CAMERA_OPTIONS.map((cam) => {
            const active = cameraPreset === cam.id;
            return (
              <button
                key={cam.id}
                className="btn-tactile"
                onClick={() => onCameraPreset(cam.id)}
                title={cam.label}
                style={{
                  padding: '4px 7px',
                  fontSize: 11.5,
                  whiteSpace: 'nowrap',
                  border: active
                    ? '1px solid rgba(255, 31, 122, 0.65)'
                    : '1px solid transparent',
                  background: active ? 'rgba(230, 0, 100, 0.25)' : 'transparent',
                  color: active ? '#ffffff' : '#94a3b8'
                }}
              >
                {cam.short}
              </button>
            );
          })}

          <div style={{ width: 1, height: 16, background: 'rgba(255,255,255,0.14)', margin: '0 2px' }} />

          <button
            className="btn-tactile"
            onClick={onToggleCinematic}
            title={cinematicEnabled ? '关闭特摄自动运镜' : '开启特摄自动运镜'}
            style={{
              padding: '4px 7px',
              fontSize: 11.5,
              whiteSpace: 'nowrap',
              border: cinematicEnabled
                ? '1px solid rgba(34, 211, 238, 0.65)'
                : '1px solid transparent',
              background: cinematicEnabled ? 'rgba(6, 182, 212, 0.24)' : 'transparent',
              color: cinematicEnabled ? '#67e8f9' : '#94a3b8'
            }}
          >
            {cinematicEnabled ? <Video size={13} /> : <VideoOff size={13} />}
            <span>运镜</span>
          </button>
        </div>
      )}

      {/* Right CSM Sound, BGM, Theater, Quotes, Camera & Zen Toggle */}
      <div
        className="hud-glass"
        style={{
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '5px 8px',
          borderRadius: 12,
          position: 'relative',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
          <button
            className={`btn-tactile ${bgmPlaying ? 'btn-magenta' : ''}`}
            onClick={() => {
              setComboMenuOpen(false);
              setBgmMenuOpen((o) => !o);
            }}
            title="选择战斗 BGM / 处刑曲 (快捷键 B 切换)"
            style={{ padding: '4px 8px', fontSize: 11.5, whiteSpace: 'nowrap' }}
          >
            <Music size={13} />
            <span>{bgmPlaying ? activeTrack.shortLabel : 'BGM'}</span>
            <ChevronDown size={12} />
          </button>
        </div>

        <button
          className={`btn-tactile ${activeComboId ? 'btn-magenta' : ''}`}
          onClick={() => {
            setBgmMenuOpen(false);
            setComboMenuOpen((o) => !o);
          }}
          title="一键播放剧版经典连招剧场"
          style={{ padding: '4px 8px', fontSize: 11.5, whiteSpace: 'nowrap' }}
        >
          <Clapperboard size={13} style={{ color: activeComboId ? '#ffffff' : '#facc15' }} />
          <span>{activeComboId ? '演播中' : '连招'}</span>
        </button>

        <button
          className="btn-tactile"
          onClick={onPlayQuote}
          title="播放门矢士经典台词 (快捷键 V)"
          style={{ padding: '4px 8px', fontSize: 11.5, whiteSpace: 'nowrap' }}
        >
          <MessageSquareQuote size={13} style={{ color: '#ff5ca1' }} />
          <span>台词</span>
        </button>

        <button
          className="btn-tactile"
          onClick={onCapturePhoto}
          title="门矢士双反相机拍照 (快捷键 P)"
          style={{ padding: '4px 8px', fontSize: 11.5, whiteSpace: 'nowrap' }}
        >
          <Aperture size={13} style={{ color: '#38bdf8' }} />
          <span>拍照</span>
        </button>

        <button
          className="btn-tactile"
          onClick={onToggleVoice}
          title={voiceEnabled ? '关闭腰带语音播报' : '开启腰带语音播报'}
          style={{
            padding: '4px 6px',
            color: voiceEnabled ? '#38bdf8' : '#64748b'
          }}
        >
          {voiceEnabled ? <Mic size={14} /> : <MicOff size={14} />}
        </button>

        <button
          className="btn-tactile"
          onClick={onToggleMute}
          title={muted ? '取消静音' : '静音'}
          style={{
            padding: '4px 6px',
            color: muted ? '#ef4444' : '#f8fafc'
          }}
        >
          {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
        </button>

        <button
          className="btn-tactile"
          onClick={onToggleHud}
          title={hudHidden ? '显示交互界面' : '纯净 3D 展示模式'}
          style={{ padding: '4px 6px' }}
        >
          {hudHidden ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>
      </div>
      {renderBgmMenu()}
      <ComboTheaterMenu
        isMobile={isMobile}
        isMobileLandscape={isMobileLandscape}
        open={comboMenuOpen}
        activeComboId={activeComboId}
        onClose={() => setComboMenuOpen(false)}
        onStartCombo={onStartCombo}
        onStopCombo={onStopCombo}
      />
    </header>
  );
};
