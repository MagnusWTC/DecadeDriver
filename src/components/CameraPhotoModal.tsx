import React, { useEffect, useState } from 'react';
import { Camera, Download, Sparkles, X } from 'lucide-react';
import { DriverEdition, RiderCard } from '../types/rider';
import { renderDecadePhoto } from '../utils/cameraCapture';
import { haptics } from '../utils/haptics';

interface CameraPhotoModalProps {
  rawDataUrl: string | null;
  edition: DriverEdition;
  loadedCard: RiderCard | null;
  onClose: () => void;
}

export const CameraPhotoModal: React.FC<CameraPhotoModalProps> = ({
  rawDataUrl,
  edition,
  loadedCard,
  onClose
}) => {
  const [tsukasaFilter, setTsukasaFilter] = useState(true);
  const [renderedUrl, setRenderedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!rawDataUrl) {
      setRenderedUrl(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const out = renderDecadePhoto(img, {
        edition,
        loadedCard,
        tsukasaFilter
      });
      setRenderedUrl(out);
    };
    img.src = rawDataUrl;
    return () => {
      cancelled = true;
    };
  }, [rawDataUrl, edition, loadedCard, tsukasaFilter]);

  if (!rawDataUrl) return null;

  const handleDownload = () => {
    if (!renderedUrl) return;
    haptics.tap();
    const a = document.createElement('a');
    a.href = renderedUrl;
    const slug = loadedCard ? loadedCard.nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '_') : 'standby';
    a.download = `decade_${tsukasaFilter ? 'tsukasa_cam' : 'csm'}_${slug}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 70,
        background: 'rgba(5, 6, 12, 0.82)',
        backdropFilter: 'blur(12px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="hud-glass"
        style={{
          width: '100%',
          maxWidth: 760,
          maxHeight: '92dvh',
          overflowY: 'auto',
          borderRadius: 18,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          borderColor: tsukasaFilter ? 'rgba(255, 31, 122, 0.58)' : 'rgba(255, 255, 255, 0.2)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.8), 0 0 42px rgba(230, 0, 100, 0.25)'
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Camera size={18} style={{ color: '#ff4da6' }} />
            <div>
              <div
                className="font-display"
                style={{ fontSize: 13, fontWeight: 900, color: '#ffffff', letterSpacing: '0.08em' }}
              >
                光写真馆 · 门矢士双反相机
              </div>
              <div style={{ fontSize: 11, color: '#94a3b8' }}>
                {tsukasaFilter
                  ? '已开启「门矢士失真模式」—— 拍出来的照片总会莫名歪斜重影！'
                  : '清晰 CSM 收藏级无损画幅'}
              </div>
            </div>
          </div>

          <button className="btn-tactile" onClick={onClose} style={{ padding: 6 }} aria-label="关闭">
            <X size={16} />
          </button>
        </div>

        {/* Rendered Film Preview */}
        <div
          style={{
            width: '100%',
            borderRadius: 12,
            overflow: 'hidden',
            background: '#050509',
            border: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 220
          }}
        >
          {renderedUrl ? (
            <img
              src={renderedUrl}
              alt="Decade Camera Capture"
              style={{ width: '100%', height: 'auto', display: 'block' }}
            />
          ) : (
            <div style={{ padding: 40, color: '#94a3b8', fontSize: 12 }}>显影冲洗中...</div>
          )}
        </div>

        {/* Controls */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10
          }}
        >
          <div
            style={{
              display: 'flex',
              background: 'rgba(0,0,0,0.48)',
              borderRadius: 9,
              padding: 3,
              gap: 4
            }}
          >
            <button
              className="btn-tactile"
              onClick={() => {
                haptics.tap();
                setTsukasaFilter(true);
              }}
              style={{
                padding: '6px 12px',
                fontSize: 12,
                border: 'none',
                background: tsukasaFilter
                  ? 'linear-gradient(135deg, #e60064, #b8004f)'
                  : 'transparent',
                color: tsukasaFilter ? '#ffffff' : '#94a3b8'
              }}
            >
              <Sparkles size={13} />
              <span>门矢士失真滤镜</span>
            </button>
            <button
              className="btn-tactile"
              onClick={() => {
                haptics.tap();
                setTsukasaFilter(false);
              }}
              style={{
                padding: '6px 12px',
                fontSize: 12,
                border: 'none',
                background: !tsukasaFilter ? 'rgba(241, 245, 249, 0.92)' : 'transparent',
                color: !tsukasaFilter ? '#0f172a' : '#94a3b8'
              }}
            >
              <span>清晰 CSM 原片</span>
            </button>
          </div>

          <button
            className="btn-tactile btn-magenta"
            onClick={handleDownload}
            disabled={!renderedUrl}
            style={{ padding: '8px 16px', fontSize: 13 }}
          >
            <Download size={15} />
            <span>保存 PNG 纪念照</span>
          </button>
        </div>
      </div>
    </div>
  );
};
