import React, { useEffect, useState } from 'react';
import { Volume2, Music, Zap, CheckCircle2 } from 'lucide-react';
import { RIDER_CARDS } from '../data/cards';
import { CORE_PRELOAD_SOUNDS, soundEngine } from '../audio/soundEngine';
import { getCardFrontDataUrl, REAL_CARD_BACK_URL } from '../textures/cardTexture';

interface BootLoaderProps {
  onEnter: (autoPlayParallelWorld: boolean) => void;
}

const HEISEI_ATLAS_URL = `${import.meta.env.BASE_URL}textures/heisei20_crests.png`;

function preloadImage(url: string, timeoutMs = 10000): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    let settled = false;
    const done = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };
    const timer = window.setTimeout(() => done(false), timeoutMs);
    img.crossOrigin = 'anonymous';
    img.onload = () => done(true);
    img.onerror = () => done(false);
    img.src = url;
  });
}

function describeLoadingFile(filename: string): string {
  if (filename.includes('heisei20_crests')) return '正在同步腰带 1:1 官方骑士纹章图集...';
  if (filename.includes('card_back') || filename.includes('/cards/')) return '正在预载首屏骑士卡片高清材质...';
  if (filename === 'bgm_parallel_world.mp3') return '正在预载默认配乐《Parallel World》...';
  if (filename.startsWith('tsukasa_')) return '正在装载门矢士原版剧场台词...';
  if (filename.startsWith('real_prefix_')) return '正在装载腰带原版唱名前缀...';
  if (filename.startsWith('real_')) return '正在装载 CSM 腰带机械与变身音效...';
  return '正在校准驱动器音频模块...';
}

export const BootLoader: React.FC<BootLoaderProps> = ({ onEnter }) => {
  const [loadedCount, setLoadedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(CORE_PRELOAD_SOUNDS.length + 14);
  const [statusText, setStatusText] = useState('正在初始化次元驱动器资源...');
  const [ready, setReady] = useState(false);
  const [failedCount, setFailedCount] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const visualUrls = [
      HEISEI_ATLAS_URL,
      REAL_CARD_BACK_URL,
      ...RIDER_CARDS.slice(0, 12).map((c) => getCardFrontDataUrl(c))
    ];

    const total = visualUrls.length + CORE_PRELOAD_SOUNDS.length;
    setTotalCount(total);

    let completed = 0;
    let failed = 0;

    const bump = (labelSource: string, ok: boolean) => {
      if (cancelled) return;
      completed++;
      if (!ok) failed++;
      setLoadedCount(completed);
      setFailedCount(failed);
      setStatusText(describeLoadingFile(labelSource));
    };

    const run = async () => {
      // Phase 1 & 2 run concurrently so images + audio saturate HTTP/2 pipeline cleanly!
      const imageTask = (async () => {
        let cursor = 0;
        const worker = async () => {
          while (cursor < visualUrls.length) {
            const url = visualUrls[cursor++];
            const ok = await preloadImage(url, 10000);
            bump(url, ok);
          }
        };
        await Promise.all(Array.from({ length: 4 }, () => worker()));
      })();

      const audioTask = soundEngine.preloadCoreAudio((_l, _t, file) => {
        bump(file, true);
      });

      const [, audioRes] = await Promise.all([imageTask, audioTask]);
      if (cancelled) return;

      if (audioRes.failed > 0) {
        setFailedCount((prev) => prev + audioRes.failed);
      }
      setLoadedCount(total);
      setStatusText('全部核心音效与《Parallel World》已就绪 · READY TO HENSHIN');
      setReady(true);
    };

    void run();

    return () => {
      cancelled = true;
    };
  }, []);

  const percent = totalCount > 0 ? Math.min(100, Math.round((loadedCount / totalCount) * 100)) : 0;

  const triggerEnter = (autoPlayBgm: boolean) => {
    if (!ready || leaving) return;
    setLeaving(true);
    // Unlock Web Audio right inside the user click handler so iOS Safari / Chrome allow instant playback!
    soundEngine.unlock();
    soundEngine.playPowerOn();
    window.setTimeout(() => {
      onEnter(autoPlayBgm);
    }, 340);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 100,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        background:
          'radial-gradient(circle at 50% 42%, rgba(230, 0, 100, 0.2) 0%, rgba(10, 10, 18, 0.96) 52%, #05050a 100%)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        opacity: leaving ? 0 : 1,
        transform: leaving ? 'scale(1.04)' : 'scale(1)',
        transition: 'opacity 0.34s ease, transform 0.34s ease',
        pointerEvents: 'auto'
      }}
    >
      {/* Dimensional Rotating Ring + Official Decade Crest */}
      <div
        style={{
          position: 'relative',
          width: 132,
          height: 132,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 24
        }}
      >
        <div
          className="boot-ring-spin"
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: '2px solid rgba(255, 31, 122, 0.22)',
            borderTopColor: '#ff1f7a',
            borderRightColor: '#22d3ee',
            boxShadow: ready
              ? '0 0 36px rgba(255, 31, 122, 0.55)'
              : '0 0 22px rgba(255, 31, 122, 0.28)'
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 11,
            borderRadius: '50%',
            border: '1px dashed rgba(255, 255, 255, 0.22)'
          }}
        />
        {/* Crisp Decade Barcode Emblem Mark */}
        <div
          style={{
            width: 82,
            height: 82,
            borderRadius: '50%',
            background:
              'radial-gradient(circle, rgba(214, 18, 72, 0.78) 0%, rgba(72, 6, 22, 0.94) 72%, #140208 100%)',
            border: '2px solid rgba(226, 232, 240, 0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'inset 0 0 18px rgba(255, 31, 122, 0.5)'
          }}
        >
          <div
            className="decade-barcode-bar"
            style={{
              width: 44,
              height: 36,
              borderRadius: 4,
              filter: 'drop-shadow(0 0 8px rgba(255, 31, 122, 0.8))'
            }}
          />
        </div>
      </div>

      {/* Brand Title */}
      <div
        className="font-display"
        style={{
          fontSize: 22,
          fontWeight: 900,
          letterSpacing: '0.16em',
          color: '#ffffff',
          textAlign: 'center',
          textShadow: '0 0 24px rgba(255, 31, 122, 0.55)'
        }}
      >
        DECADRIVER <span style={{ color: '#ff1f7a' }}>CSM 1:1</span>
      </div>
      <div
        style={{
          fontSize: 12,
          color: '#cbd5e1',
          marginTop: 6,
          letterSpacing: '0.12em',
          textAlign: 'center'
        }}
      >
        假面骑士帝骑 · 3D 仿真变身模拟器
      </div>

      {/* Decade Barcode Progress Container */}
      <div
        style={{
          width: 'min(360px, 86vw)',
          marginTop: 28
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'baseline',
            marginBottom: 8
          }}
        >
          <span
            className="font-display"
            style={{
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: '0.14em',
              color: ready ? '#4ade80' : '#ff6ba9'
            }}
          >
            {ready ? 'SYSTEM READY' : 'LOADING ASSETS'}
          </span>
          <span
            className="font-display"
            style={{
              fontSize: 16,
              fontWeight: 900,
              color: '#ffffff'
            }}
          >
            {percent}%
            <span style={{ fontSize: 11, color: '#94a3b8', marginLeft: 6, fontWeight: 600 }}>
              ({loadedCount}/{totalCount})
            </span>
          </span>
        </div>

        {/* Barcode-styled Progress Bar */}
        <div
          style={{
            width: '100%',
            height: 12,
            borderRadius: 999,
            background: 'rgba(255, 255, 255, 0.08)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            overflow: 'hidden',
            padding: 2
          }}
        >
          <div
            style={{
              width: `${percent}%`,
              height: '100%',
              borderRadius: 999,
              background: ready
                ? 'linear-gradient(90deg, #ff1f7a 0%, #ff6ba9 55%, #4ade80 100%)'
                : 'repeating-linear-gradient(90deg, #ff1f7a 0px, #ff1f7a 10px, #ff6ba9 10px, #ff6ba9 14px, #ffffff 14px, #ffffff 17px, #e60064 17px, #e60064 24px)',
              boxShadow: '0 0 18px rgba(255, 31, 122, 0.75)',
              transition: 'width 0.18s ease-out'
            }}
          />
        </div>

        {/* Live status description */}
        <div
          style={{
            marginTop: 10,
            minHeight: 18,
            fontSize: 12,
            color: ready ? '#e2e8f0' : '#94a3b8',
            textAlign: 'center',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6
          }}
        >
          {ready && <CheckCircle2 size={14} style={{ color: '#4ade80', flexShrink: 0 }} />}
          <span>{statusText}</span>
        </div>

        {failedCount > 0 && ready && (
          <div
            style={{
              marginTop: 6,
              fontSize: 11,
              color: '#fbbf24',
              textAlign: 'center'
            }}
          >
            有 {failedCount} 个非核心资源将在进入后按需补载
          </div>
        )}
      </div>

      {/* Action Area: Locked while loading, Unlock & Enter CTA when 100% Ready */}
      <div
        style={{
          marginTop: 28,
          minHeight: 92,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10
        }}
      >
        {ready ? (
          <>
            <button
              className="btn-tactile btn-magenta pulse-magenta"
              onClick={() => triggerEnter(false)}
              style={{
                padding: '12px 32px',
                fontSize: 15,
                fontWeight: 800,
                letterSpacing: '0.1em',
                borderRadius: 12
              }}
            >
              <Zap size={17} />
              <span>启动 DECADRIVER</span>
            </button>

            <button
              className="btn-tactile"
              onClick={() => triggerEnter(true)}
              style={{
                padding: '7px 16px',
                fontSize: 12,
                color: '#ffd1e5',
                borderColor: 'rgba(255, 31, 122, 0.42)',
                background: 'rgba(230, 0, 100, 0.14)',
                borderRadius: 999
              }}
            >
              <Music size={13} style={{ color: '#ff5ca1' }} />
              <span>启动并播放《Parallel World》</span>
            </button>
          </>
        ) : (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              padding: '8px 16px',
              borderRadius: 999,
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              fontSize: 12,
              color: '#94a3b8'
            }}
          >
            <Volume2 size={14} style={{ color: '#ff4da6' }} />
            <span>资源预载完成后自动开放操作，确保声效零延迟</span>
          </div>
        )}
      </div>
    </div>
  );
};
