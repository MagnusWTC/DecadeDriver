import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  Sparkles,
  Star,
  ArrowDownToLine,
  ArrowUp,
  Search,
  X
} from 'lucide-react';
import { CardCategory, CardEra, RiderCard } from '../types/rider';
import { CATEGORY_LABELS, ERA_LABELS } from '../data/cards';
import { getCardFrontDataUrl, prefetchCardTexture } from '../textures/cardTexture';
import { soundEngine } from '../audio/soundEngine';
import { haptics } from '../utils/haptics';
import { clientToStagePoint, elementToStageRect, StageRect } from '../utils/orientation';

export interface MobileSwipePreview {
  card: RiderCard;
  imgUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
  progress: number;
  ready: boolean;
}

export interface MobileSwipeCommit {
  card: RiderCard;
  imgUrl: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface RideBookerProps {
  isMobile: boolean;
  isMobileLandscape?: boolean;
  forcedLandscape?: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  cards: RiderCard[];
  selectedCard: RiderCard;
  loadedCardId: string | null;
  favoriteCardIds: string[];
  recentCardIds: string[];
  onToggleFavorite: (cardId: string) => void;
  onSelectCard: (card: RiderCard) => void;
  onInsertCard: (card: RiderCard) => void;
  onAutoHenshinCard: (card: RiderCard) => void;
  onInspectCard: (card: RiderCard) => void;
  onDragStartCard: (card: RiderCard) => void;
  onDragEndCard: () => void;
  mobileSwipingCardId: string | null;
  onMobileSwipeMove: (preview: MobileSwipePreview | null) => void;
  onMobileSwipeCommit: (commit: MobileSwipeCommit) => void;
}

const FILTER_TABS: ('ALL' | CardCategory)[] = [
  'ALL',
  'KAMEN_RIDE',
  'FORM_RIDE',
  'ATTACK_RIDE',
  'FINAL_FORM_RIDE',
  'FINAL_ATTACK_RIDE'
];

const ERA_TABS: ('ALL' | CardEra)[] = [
  'ALL',
  'HEISEI_P1',
  'HEISEI_P2',
  'REIWA',
  'SHOWA',
  'SECONDARY'
];

export const RideBooker: React.FC<RideBookerProps> = ({
  isMobile,
  isMobileLandscape = false,
  forcedLandscape = false,
  collapsed,
  onToggleCollapsed,
  cards,
  selectedCard,
  loadedCardId,
  favoriteCardIds,
  recentCardIds,
  onToggleFavorite,
  onSelectCard,
  onInsertCard,
  onAutoHenshinCard,
  onInspectCard,
  onDragStartCard,
  onDragEndCard,
  mobileSwipingCardId,
  onMobileSwipeMove,
  onMobileSwipeCommit
}) => {
  const [filter, setFilter] = useState<'ALL' | CardCategory>('ALL');
  const [eraFilter, setEraFilter] = useState<'ALL' | CardEra>('ALL');
  const [deckMode, setDeckMode] = useState<'ALL' | 'FAVORITES' | 'RECENT'>('ALL');
  const [onlyOriginalVoice, setOnlyOriginalVoice] = useState(false);
  const [search, setSearch] = useState('');
  const [showMobileSearch, setShowMobileSearch] = useState(false);

  const favoriteSet = useMemo(() => new Set(favoriteCardIds), [favoriteCardIds]);
  const recentOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    recentCardIds.forEach((id, idx) => map.set(id, idx));
    return map;
  }, [recentCardIds]);

  const stripRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement | null>(null);
  const suppressClickUntilRef = useRef(0);
  const [headerDragY, setHeaderDragY] = useState(0);
  const headerSwipeRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    active: boolean;
  } | null>(null);
  const swipeRef = useRef<{
    card: RiderCard;
    imgUrl: string;
    source: 'touch' | 'pointer';
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    rect: StageRect;
    mode: 'PENDING' | 'SCROLL' | 'SWIPE_UP';
    lastX: number;
    lastY: number;
    lastDy: number;
    ready: boolean;
  } | null>(null);

  const forcedLandscapeRef = useRef(forcedLandscape);
  forcedLandscapeRef.current = forcedLandscape;

  const callbacksRef = useRef({ onSelectCard, onMobileSwipeMove, onMobileSwipeCommit });
  callbacksRef.current = { onSelectCard, onMobileSwipeMove, onMobileSwipeCommit };

  // Unified touch swipe-up handler: ALWAYS enabled on touchscreens (phones, tablets, 2-in-1s)
  // regardless of viewport width! Uses non-passive touchmove to block vertical bounce while preserving
  // smooth horizontal scrolling, plus pointer fallback for compact mouse/stylus viewports.
  useEffect(() => {
    const el = stripRef.current;
    if (!el) return;

    const processMove = (clientX: number, clientY: number, preventScroll?: () => void) => {
      const s = swipeRef.current;
      if (!s) return;

      const pt = clientToStagePoint(clientX, clientY, forcedLandscapeRef.current);
      const dx = pt.x - s.startX;
      const dy = pt.y - s.startY;

      if (s.mode === 'PENDING') {
        if (Math.hypot(dx, dy) < 8) return;
        if (dy < 0 && Math.abs(dy) >= Math.abs(dx) * 1.1) {
          s.mode = 'SWIPE_UP';
          soundEngine.unlock();
          callbacksRef.current.onSelectCard(s.card);
        } else {
          s.mode = 'SCROLL';
          return;
        }
      }

      if (s.mode === 'SWIPE_UP') {
        preventScroll?.();
        const lift = Math.max(0, -dy);
        const curX = s.rect.left + s.rect.width / 2 + dx * 0.45;
        const curY = s.rect.top + s.rect.height / 2 - lift;
        const progress = Math.min(1, lift / 74);
        const ready = lift >= 36;

        s.lastX = curX;
        s.lastY = curY;
        s.lastDy = dy;
        s.ready = ready;

        callbacksRef.current.onMobileSwipeMove({
          card: s.card,
          imgUrl: s.imgUrl,
          x: curX,
          y: curY,
          width: s.rect.width,
          height: s.rect.height,
          progress,
          ready
        });
      }
    };

    const processEnd = () => {
      const s = swipeRef.current;
      swipeRef.current = null;
      if (!s || s.mode !== 'SWIPE_UP') return;

      suppressClickUntilRef.current = performance.now() + 380;
      const dt = Math.max(16, performance.now() - s.startTime);
      const lift = Math.max(0, -s.lastDy);
      const velocity = lift / dt;

      if (s.ready || (lift >= 18 && velocity >= 0.32)) {
        callbacksRef.current.onMobileSwipeCommit({
          card: s.card,
          imgUrl: s.imgUrl,
          x: s.lastX,
          y: s.lastY,
          width: s.rect.width,
          height: s.rect.height
        });
      } else {
        callbacksRef.current.onMobileSwipeMove(null);
      }
    };

    const processCancel = () => {
      if (swipeRef.current?.mode === 'SWIPE_UP') {
        callbacksRef.current.onMobileSwipeMove(null);
      }
      swipeRef.current = null;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!swipeRef.current || swipeRef.current.source !== 'touch') return;
      if (!e.touches || e.touches.length === 0) return;
      const touch = e.touches[0];
      processMove(touch.clientX, touch.clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    };

    const handleTouchEnd = () => {
      if (!swipeRef.current || swipeRef.current.source !== 'touch') return;
      processEnd();
    };

    const handleTouchCancel = () => {
      if (!swipeRef.current || swipeRef.current.source !== 'touch') return;
      processCancel();
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (!swipeRef.current || swipeRef.current.source !== 'pointer') return;
      if (e.pointerId !== swipeRef.current.pointerId) return;
      processMove(e.clientX, e.clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!swipeRef.current || swipeRef.current.source !== 'pointer') return;
      if (e.pointerId !== swipeRef.current.pointerId) return;
      processEnd();
    };

    const handlePointerCancel = (e: PointerEvent) => {
      if (!swipeRef.current || swipeRef.current.source !== 'pointer') return;
      if (e.pointerId !== swipeRef.current.pointerId) return;
      processCancel();
    };

    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchCancel, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: false });
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    return () => {
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchCancel);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
    };
  }, [isMobile, collapsed]);

  const visibleCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = cards.filter((c) => {
      if (deckMode === 'FAVORITES' && !favoriteSet.has(c.id)) return false;
      if (deckMode === 'RECENT' && !recentOrderMap.has(c.id)) return false;
      if (onlyOriginalVoice && !c.hasOriginalVoice) return false;
      if (filter !== 'ALL' && c.category !== filter) return false;
      if (eraFilter !== 'ALL' && c.era !== eraFilter) return false;
      if (q) {
        return (
          c.nameCn.toLowerCase().includes(q) ||
          c.nameEn.toLowerCase().includes(q) ||
          c.nameJp.toLowerCase().includes(q) ||
          c.voicePrefix.toLowerCase().includes(q)
        );
      }
      return true;
    });
    if (deckMode === 'RECENT') {
      return [...list].sort(
        (a, b) => (recentOrderMap.get(a.id) ?? 999) - (recentOrderMap.get(b.id) ?? 999)
      );
    }
    return list;
  }, [cards, deckMode, favoriteSet, recentOrderMap, filter, eraFilter, onlyOriginalVoice, search]);

  useEffect(() => {
    if (showMobileSearch && !collapsed) {
      const raf = requestAnimationFrame(() => {
        mobileSearchInputRef.current?.focus({ preventScroll: true });
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [showMobileSearch, collapsed]);

  const handleSearchBlur = () => {
    // Restore viewport scroll cleanly after mobile virtual keyboard closes (prevents iOS/WKWebView offset lock)
    requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    });
  };

  if (isMobile && collapsed) {
    return null;
  }

  const handleHeaderSwipeStart = (clientX: number, clientY: number) => {
    if (!isMobile || collapsed) return;
    const pt = clientToStagePoint(clientX, clientY, forcedLandscape);
    headerSwipeRef.current = {
      startX: pt.x,
      startY: pt.y,
      startTime: performance.now(),
      active: false
    };
  };

  const handleHeaderSwipeMove = (clientX: number, clientY: number) => {
    const s = headerSwipeRef.current;
    if (!s) return;
    const pt = clientToStagePoint(clientX, clientY, forcedLandscape);
    const dx = pt.x - s.startX;
    const dy = pt.y - s.startY;
    if (!s.active) {
      if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy)) {
        headerSwipeRef.current = null;
        setHeaderDragY(0);
        return;
      }
      if (dy > 10 && dy > Math.abs(dx) * 1.15) {
        s.active = true;
      } else {
        return;
      }
    }
    setHeaderDragY(Math.max(0, Math.min(90, dy)));
  };

  const handleHeaderSwipeEnd = (clientX?: number, clientY?: number) => {
    const s = headerSwipeRef.current;
    headerSwipeRef.current = null;
    if (!s) {
      setHeaderDragY(0);
      return;
    }
    const dy =
      typeof clientX === 'number' && typeof clientY === 'number'
        ? clientToStagePoint(clientX, clientY, forcedLandscape).y - s.startY
        : headerDragY;
    const elapsed = Math.max(1, performance.now() - s.startTime);
    const velocity = dy / elapsed;
    const shouldClose = s.active && (dy >= 34 || (dy >= 20 && velocity >= 0.25));
    setHeaderDragY(0);
    if (shouldClose) {
      haptics.tap();
      onToggleCollapsed();
    }
  };

  return (
    <section
      className={`hud-glass${isMobile ? ' mobile-drawer-enter' : ''}`}
      style={{
        position: 'fixed',
        left: isMobile ? (isMobileLandscape ? 'var(--safe-x)' : 8) : 16,
        right: isMobile ? (isMobileLandscape ? 'var(--safe-x)' : 8) : 16,
        bottom: isMobile
          ? isMobileLandscape
            ? 'max(6px, var(--safe-bottom))'
            : 'max(8px, var(--safe-bottom))'
          : 14,
        maxWidth: isMobile && isMobileLandscape ? 640 : undefined,
        margin: isMobile && isMobileLandscape ? '0 auto' : undefined,
        zIndex: 28,
        borderRadius: isMobile ? 14 : 16,
        overflow: 'hidden',
        transform: isMobile && headerDragY > 0 ? `translateY(${headerDragY}px)` : undefined,
        transition:
          isMobile && headerDragY > 0
            ? 'none'
            : 'all 0.25s cubic-bezier(0.22, 1, 0.36, 1)'
      }}
    >
      {/* Mobile Header: top swipe-down handle + 1 compact top bar + 1 scrollable horizontal filter pill strip */}
      {isMobile ? (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {/* Top Grab Handle Bar (swipe down to collapse card drawer) */}
          <div
            onTouchStart={(e) => {
              if ((e.target as HTMLElement).closest('button, input')) return;
              if (e.touches.length === 1) {
                handleHeaderSwipeStart(e.touches[0].clientX, e.touches[0].clientY);
              }
            }}
            onTouchMove={(e) => {
              if (e.touches.length === 1) {
                handleHeaderSwipeMove(e.touches[0].clientX, e.touches[0].clientY);
              }
            }}
            onTouchEnd={(e) => {
              const t = e.changedTouches[0];
              handleHeaderSwipeEnd(t ? t.clientX : undefined, t ? t.clientY : undefined);
            }}
            onTouchCancel={() => handleHeaderSwipeEnd()}
            onPointerDown={(e) => {
              if ((e.target as HTMLElement).closest('button, input')) return;
              if (e.pointerType === 'mouse') {
                (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
                handleHeaderSwipeStart(e.clientX, e.clientY);
              }
            }}
            onPointerMove={(e) => {
              if (e.pointerType === 'mouse' && headerSwipeRef.current) {
                handleHeaderSwipeMove(e.clientX, e.clientY);
              }
            }}
            onPointerUp={(e) => {
              if (e.pointerType === 'mouse' && headerSwipeRef.current) {
                handleHeaderSwipeEnd(e.clientX, e.clientY);
              }
            }}
            style={{
              touchAction: 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              width: '100%'
            }}
          >
            <div
              onClick={onToggleCollapsed}
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                padding: '6px 0 2px',
                cursor: 'pointer'
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 3.5,
                  borderRadius: 999,
                  background: headerDragY > 12 ? '#ff4da6' : 'rgba(255, 255, 255, 0.3)'
                }}
              />
            </div>
            <div
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                padding: '4px 10px 6px',
                borderBottom: collapsed ? 'none' : '1px solid rgba(255,255,255,0.08)'
              }}
            >
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
              <span
                className="font-display"
                style={{
                  fontSize: 11,
                  fontWeight: 900,
                  letterSpacing: '0.08em',
                  color: '#ff1f7a',
                  whiteSpace: 'nowrap'
                }}
              >
                卡盒
              </span>
              <span style={{ fontSize: 11, color: '#94a3b8', whiteSpace: 'nowrap' }}>
                ({visibleCards.length})
              </span>
              {!collapsed && (
                <span
                  className="swipe-hint-pill"
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 2,
                    fontSize: 10,
                    fontWeight: 700,
                    color: '#ff85b8',
                    background: 'rgba(230, 0, 100, 0.16)',
                    border: '1px solid rgba(255, 31, 122, 0.35)',
                    borderRadius: 999,
                    padding: '1px 7px',
                    whiteSpace: 'nowrap'
                  }}
                >
                  <ArrowUp size={10} />
                  <span>上滑插卡</span>
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <button
                className="btn-tactile"
                onClick={() => setShowMobileSearch((s) => !s)}
                aria-label="搜索卡片"
                style={{
                  padding: '4px 7px',
                  color: showMobileSearch || search ? '#ff4da6' : '#cbd5e1'
                }}
              >
                <Search size={13} />
              </button>
              <button
                className="btn-tactile"
                onClick={() => onInspectCard(selectedCard)}
                style={{ padding: '4px 8px', fontSize: 11 }}
              >
                <Eye size={12} />
                <span>鉴赏</span>
              </button>
              <button
                className="btn-tactile btn-cyan"
                onClick={() => onInsertCard(selectedCard)}
                style={{ padding: '4px 8px', fontSize: 11 }}
              >
                <ArrowDownToLine size={12} />
                <span>插卡</span>
              </button>
              <button
                className="btn-tactile"
                onClick={onToggleCollapsed}
                aria-label={collapsed ? '展开卡盒' : '收起卡盒'}
                style={{ padding: '4px 6px' }}
              >
                {collapsed ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>
            </div>
            </div>
          </div>

          {!collapsed && showMobileSearch && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 10px',
                background: 'rgba(0,0,0,0.45)',
                borderBottom: '1px solid rgba(255,255,255,0.08)'
              }}
            >
              <Search size={14} style={{ color: '#94a3b8', flexShrink: 0 }} />
              <input
                ref={mobileSearchInputRef}
                className="booker-search-input"
                type="text"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onBlur={handleSearchBlur}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                placeholder="输入骑士名搜索（如 空我 / 时王 / 极狐 / 1号）..."
                style={{
                  flex: 1,
                  minWidth: 0,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#f8fafc',
                  fontSize: 16,
                  lineHeight: '22px',
                  userSelect: 'text',
                  WebkitUserSelect: 'text'
                }}
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    display: 'flex',
                    padding: 2
                  }}
                >
                  <X size={14} />
                </button>
              )}
            </div>
          )}

          {/* Single sleek horizontal scrollable filter row on mobile */}
          {!collapsed && (
            <div
              className="no-scrollbar"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                overflowX: 'auto',
                padding: '6px 10px 4px 10px',
                borderBottom: '1px solid rgba(255,255,255,0.06)'
              }}
            >
              <button
                className="btn-tactile"
                onClick={() => {
                  haptics.tap();
                  setDeckMode((m) => (m === 'FAVORITES' ? 'ALL' : 'FAVORITES'));
                }}
                style={{
                  flexShrink: 0,
                  padding: '3px 8px',
                  fontSize: 11,
                  whiteSpace: 'nowrap',
                  border:
                    deckMode === 'FAVORITES'
                      ? '1px solid #facc15'
                      : '1px solid rgba(255,255,255,0.1)',
                  background:
                    deckMode === 'FAVORITES' ? 'rgba(250, 204, 21, 0.22)' : 'rgba(255,255,255,0.04)',
                  color: deckMode === 'FAVORITES' ? '#fde047' : '#cbd5e1'
                }}
              >
                <Star size={11} fill={deckMode === 'FAVORITES' ? '#fde047' : 'none'} />
                <span>收藏({favoriteCardIds.length})</span>
              </button>

              <button
                className="btn-tactile"
                onClick={() => {
                  haptics.tap();
                  setDeckMode((m) => (m === 'RECENT' ? 'ALL' : 'RECENT'));
                }}
                style={{
                  flexShrink: 0,
                  padding: '3px 8px',
                  fontSize: 11,
                  whiteSpace: 'nowrap',
                  border:
                    deckMode === 'RECENT'
                      ? '1px solid #38bdf8'
                      : '1px solid rgba(255,255,255,0.1)',
                  background:
                    deckMode === 'RECENT' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255,255,255,0.04)',
                  color: deckMode === 'RECENT' ? '#7dd3fc' : '#cbd5e1'
                }}
              >
                <Clock size={11} />
                <span>最近({recentCardIds.length})</span>
              </button>

              <div
                style={{
                  width: 1,
                  height: 14,
                  background: 'rgba(255,255,255,0.18)',
                  flexShrink: 0,
                  margin: '0 2px'
                }}
              />

              {FILTER_TABS.map((tab) => {
                const info = CATEGORY_LABELS[tab];
                const active = filter === tab;
                return (
                  <button
                    key={tab}
                    className="btn-tactile"
                    onClick={() => {
                      setFilter(tab);
                      if (tab === 'ALL') setDeckMode('ALL');
                    }}
                    style={{
                      flexShrink: 0,
                      padding: '3px 8px',
                      fontSize: 11,
                      whiteSpace: 'nowrap',
                      border: active
                        ? `1px solid ${info.color}`
                        : '1px solid rgba(255,255,255,0.08)',
                      background: active ? `${info.color}33` : 'rgba(255,255,255,0.04)',
                      color: active ? '#ffffff' : '#94a3b8'
                    }}
                  >
                    {info.cn}
                  </button>
                );
              })}

              <div
                style={{
                  width: 1,
                  height: 14,
                  background: 'rgba(255,255,255,0.18)',
                  flexShrink: 0,
                  margin: '0 2px'
                }}
              />

              {ERA_TABS.map((era) => {
                const info = ERA_LABELS[era];
                const active = eraFilter === era;
                return (
                  <button
                    key={era}
                    className="btn-tactile"
                    onClick={() => setEraFilter(era)}
                    style={{
                      flexShrink: 0,
                      padding: '3px 8px',
                      fontSize: 11,
                      whiteSpace: 'nowrap',
                      border: active
                        ? `1px solid ${info.color}`
                        : '1px solid rgba(255,255,255,0.08)',
                      background: active ? `${info.color}28` : 'transparent',
                      color: active ? '#ffffff' : '#94a3b8'
                    }}
                  >
                    {info.cn}
                  </button>
                );
              })}

              <button
                className="btn-tactile"
                onClick={() => setOnlyOriginalVoice((v) => !v)}
                style={{
                  flexShrink: 0,
                  padding: '3px 8px',
                  fontSize: 11,
                  whiteSpace: 'nowrap',
                  border: onlyOriginalVoice
                    ? '1px solid #4ade80'
                    : '1px solid rgba(255,255,255,0.12)',
                  background: onlyOriginalVoice ? 'rgba(74, 222, 128, 0.22)' : 'transparent',
                  color: onlyOriginalVoice ? '#4ade80' : '#94a3b8'
                }}
              >
                仅专属原声
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Desktop Header */
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '7px 14px',
            borderBottom: collapsed ? 'none' : '1px solid rgba(255,255,255,0.08)',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span
                className="font-display"
                style={{
                  fontSize: 12,
                  fontWeight: 900,
                  letterSpacing: '0.12em',
                  color: '#ff1f7a'
                }}
              >
                RIDE BOOKER
              </span>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>
                全收录 ({visibleCards.length}/{cards.length})
              </span>
            </div>

            <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
              <button
                className="btn-tactile"
                onClick={() => {
                  haptics.tap();
                  setDeckMode((m) => (m === 'FAVORITES' ? 'ALL' : 'FAVORITES'));
                }}
                title="只查看收藏的常用骑士卡"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                  border:
                    deckMode === 'FAVORITES'
                      ? '1px solid #facc15'
                      : '1px solid rgba(255,255,255,0.12)',
                  background: deckMode === 'FAVORITES' ? 'rgba(250, 204, 21, 0.2)' : 'transparent',
                  color: deckMode === 'FAVORITES' ? '#fde047' : '#cbd5e1'
                }}
              >
                <Star size={11} fill={deckMode === 'FAVORITES' ? '#fde047' : 'none'} />
                <span>收藏 {favoriteCardIds.length > 0 ? `(${favoriteCardIds.length})` : ''}</span>
              </button>
              <button
                className="btn-tactile"
                onClick={() => {
                  haptics.tap();
                  setDeckMode((m) => (m === 'RECENT' ? 'ALL' : 'RECENT'));
                }}
                title="按最近插卡变身顺序查看"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                  border:
                    deckMode === 'RECENT'
                      ? '1px solid #38bdf8'
                      : '1px solid rgba(255,255,255,0.12)',
                  background: deckMode === 'RECENT' ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                  color: deckMode === 'RECENT' ? '#7dd3fc' : '#cbd5e1'
                }}
              >
                <Clock size={11} />
                <span>最近 {recentCardIds.length > 0 ? `(${recentCardIds.length})` : ''}</span>
              </button>
              {FILTER_TABS.map((tab) => {
                const info = CATEGORY_LABELS[tab];
                const active = filter === tab;
                return (
                  <button
                    key={tab}
                    className="btn-tactile"
                    onClick={() => {
                      setFilter(tab);
                      if (tab === 'ALL') setDeckMode('ALL');
                    }}
                    style={{
                      padding: '3px 8px',
                      fontSize: 11,
                      border: active
                        ? `1px solid ${info.color}`
                        : '1px solid rgba(255,255,255,0.08)',
                      background: active ? `${info.color}33` : 'rgba(255,255,255,0.03)',
                      color: active ? '#ffffff' : '#94a3b8'
                    }}
                  >
                    {info.cn}
                  </button>
                );
              })}
            </div>

            <div style={{ width: 1, height: 16, background: 'rgba(255,255,255,0.14)' }} />

            <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
              {ERA_TABS.map((era) => {
                const info = ERA_LABELS[era];
                const active = eraFilter === era;
                return (
                  <button
                    key={era}
                    className="btn-tactile"
                    onClick={() => setEraFilter(era)}
                    style={{
                      padding: '3px 7px',
                      fontSize: 11,
                      border: active
                        ? `1px solid ${info.color}`
                        : '1px solid rgba(255,255,255,0.08)',
                      background: active ? `${info.color}28` : 'transparent',
                      color: active ? '#ffffff' : '#94a3b8'
                    }}
                  >
                    {info.cn}
                  </button>
                );
              })}
              <button
                className="btn-tactile"
                onClick={() => setOnlyOriginalVoice((v) => !v)}
                title="只显示具备专属原版唱名/变身录音的 190 张卡牌"
                style={{
                  padding: '3px 8px',
                  fontSize: 11,
                  border: onlyOriginalVoice
                    ? '1px solid #4ade80'
                    : '1px solid rgba(255,255,255,0.12)',
                  background: onlyOriginalVoice ? 'rgba(74, 222, 128, 0.2)' : 'transparent',
                  color: onlyOriginalVoice ? '#4ade80' : '#94a3b8'
                }}
              >
                仅专属原声
              </button>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                background: 'rgba(0,0,0,0.42)',
                border: '1px solid rgba(255,255,255,0.14)',
                borderRadius: 7,
                padding: '2px 8px'
              }}
            >
              <Search size={12} style={{ color: '#94a3b8', flexShrink: 0 }} />
              <input
                className="booker-search-input"
                type="text"
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onBlur={handleSearchBlur}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                placeholder="搜骑士 / 卡片..."
                style={{
                  width: 120,
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: '#f8fafc',
                  fontSize: 12,
                  userSelect: 'text',
                  WebkitUserSelect: 'text'
                }}
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#94a3b8',
                    cursor: 'pointer',
                    display: 'flex',
                    padding: 0
                  }}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              className="btn-tactile"
              onClick={() => onInspectCard(selectedCard)}
              style={{ padding: '4px 9px', fontSize: 11 }}
            >
              <Eye size={13} />
              <span>3D 鉴赏</span>
            </button>
            <button
              className="btn-tactile btn-cyan"
              onClick={() => onInsertCard(selectedCard)}
              style={{ padding: '4px 10px', fontSize: 11 }}
            >
              <ArrowDownToLine size={13} />
              <span>插入卡片</span>
            </button>
            <button
              className="btn-tactile btn-magenta"
              onClick={() => onAutoHenshinCard(selectedCard)}
              style={{ padding: '4px 10px', fontSize: 11 }}
            >
              <Sparkles size={13} />
              <span>直接变身</span>
            </button>
            <button
              className="btn-tactile"
              onClick={onToggleCollapsed}
              style={{ padding: '4px 7px' }}
              title={collapsed ? '展开卡盒' : '收起卡盒'}
            >
              {collapsed ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Real Official TV Rider Card Strip */}
      {!collapsed && (
        <div
          ref={stripRef}
          className={isMobile ? 'no-scrollbar' : 'booker-scroll'}
          style={{
            display: 'flex',
            gap: isMobile ? 9 : 11,
            overflowX: 'auto',
            WebkitOverflowScrolling: 'touch',
            touchAction: 'pan-x',
            padding: isMobile
              ? isMobileLandscape
                ? '6px 10px 6px 10px'
                : '9px 10px 10px 10px'
              : '12px 16px 10px 16px',
            alignItems: 'center',
            minHeight: isMobile ? (isMobileLandscape ? 104 : 136) : 162
          }}
        >
          {visibleCards.length === 0 ? (
            <div style={{ width: '100%', textAlign: 'center', color: '#94a3b8', fontSize: 12 }}>
              {deckMode === 'FAVORITES'
                ? '还没有收藏卡片，点击任意卡片右上角 ★ 即可加入常用卡组！'
                : deckMode === 'RECENT'
                  ? '暂无最近使用记录，插入或变身任意卡片后会自动记录在这里。'
                  : '没有找到匹配的骑士卡片，试试切换时代或清空搜索词。'}
            </div>
          ) : (
            visibleCards.map((card) => {
              const isSelected = card.id === selectedCard.id;
              const isLoaded = card.id === loadedCardId;
              const isFav = favoriteSet.has(card.id);
              const isSwipingOut = mobileSwipingCardId === card.id;
              const imgUrl = getCardFrontDataUrl(card);

              return (
                <div
                  key={card.id}
                  draggable={!isMobile}
                  onDragStart={(e) => {
                    if (isMobile) return;
                    e.dataTransfer.setData('text/plain', card.id);
                    e.dataTransfer.effectAllowed = 'copy';
                    soundEngine.playCardDraw();
                    onSelectCard(card);
                    onDragStartCard(card);
                  }}
                  onDragEnd={onDragEndCard}
                  onTouchStart={(e) => {
                    if (!e.touches || e.touches.length !== 1) return;
                    soundEngine.prefetchCard(card);
                    prefetchCardTexture(card);
                    const touch = e.touches[0];
                    const pt = clientToStagePoint(touch.clientX, touch.clientY, forcedLandscape);
                    const imgBox = (e.currentTarget.firstElementChild as HTMLElement | null) ?? e.currentTarget;
                    const rect = elementToStageRect(imgBox, forcedLandscape);
                    swipeRef.current = {
                      card,
                      imgUrl,
                      source: 'touch',
                      pointerId: -1,
                      startX: pt.x,
                      startY: pt.y,
                      startTime: performance.now(),
                      rect,
                      mode: 'PENDING',
                      lastX: rect.left + rect.width / 2,
                      lastY: rect.top + rect.height / 2,
                      lastDy: 0,
                      ready: false
                    };
                  }}
                  onPointerDown={(e) => {
                    if (e.pointerType === 'touch') return;
                    if (!isMobile || e.button !== 0) return;
                    const pt = clientToStagePoint(e.clientX, e.clientY, forcedLandscape);
                    const imgBox = (e.currentTarget.firstElementChild as HTMLElement | null) ?? e.currentTarget;
                    const rect = elementToStageRect(imgBox, forcedLandscape);
                    swipeRef.current = {
                      card,
                      imgUrl,
                      source: 'pointer',
                      pointerId: e.pointerId,
                      startX: pt.x,
                      startY: pt.y,
                      startTime: performance.now(),
                      rect,
                      mode: 'PENDING',
                      lastX: rect.left + rect.width / 2,
                      lastY: rect.top + rect.height / 2,
                      lastDy: 0,
                      ready: false
                    };
                  }}
                  onMouseEnter={() => {
                    if (!isMobile) {
                      soundEngine.playCardHover();
                      soundEngine.prefetchCard(card);
                      prefetchCardTexture(card);
                    }
                  }}
                  onClick={() => {
                    if (performance.now() < suppressClickUntilRef.current) return;
                    soundEngine.playCardHover();
                    onSelectCard(card);
                  }}
                  onDoubleClick={() => {
                    if (!isMobile) onInsertCard(card);
                  }}
                  className="rider-card-tile"
                  title={`${card.voicePrefix} · ${card.nameCn} (${card.nameEn})`}
                  style={{
                    flexShrink: 0,
                    width: isMobile ? (isMobileLandscape ? 60 : 76) : 92,
                    cursor: 'grab',
                    touchAction: 'pan-x',
                    borderRadius: 9,
                    padding: 2.5,
                    opacity: isSwipingOut ? 0.22 : 1,
                    transform: isSwipingOut ? 'scale(0.92)' : undefined,
                    background: isSelected
                      ? `linear-gradient(135deg, ${card.glowColor}, #ffffff)`
                      : 'rgba(255,255,255,0.08)',
                    boxShadow: isSelected
                      ? `0 0 16px ${card.glowColor}88`
                      : '0 4px 12px rgba(0,0,0,0.45)'
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '59 / 86',
                      borderRadius: 6,
                      overflow: 'hidden',
                      background: '#09090d'
                    }}
                  >
                    <img
                      src={imgUrl}
                      alt={card.nameEn}
                      loading="lazy"
                      draggable={false}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block'
                      }}
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        haptics.tap();
                        onToggleFavorite(card.id);
                      }}
                      onTouchStart={(e) => e.stopPropagation()}
                      onPointerDown={(e) => e.stopPropagation()}
                      aria-label={isFav ? '取消收藏' : '收藏卡片'}
                      title={isFav ? '取消收藏' : '加入收藏卡组'}
                      style={{
                        position: 'absolute',
                        top: 3,
                        right: 3,
                        width: isMobile ? 20 : 22,
                        height: isMobile ? 20 : 22,
                        borderRadius: '50%',
                        border: isFav
                          ? '1px solid rgba(250, 204, 21, 0.8)'
                          : '1px solid rgba(255, 255, 255, 0.22)',
                        background: isFav ? 'rgba(15, 12, 5, 0.84)' : 'rgba(8, 9, 16, 0.56)',
                        color: isFav ? '#fde047' : 'rgba(226, 232, 240, 0.72)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        padding: 0,
                        zIndex: 3
                      }}
                    >
                      <Star size={isMobile ? 10 : 11} fill={isFav ? '#fde047' : 'none'} />
                    </button>
                    {isLoaded && (
                      <div
                        className="font-display"
                        style={{
                          position: 'absolute',
                          top: 3,
                          left: 3,
                          right: 3,
                          textAlign: 'center',
                          fontSize: 8,
                          fontWeight: 900,
                          padding: '2px 2px',
                          borderRadius: 3,
                          background: 'rgba(0,0,0,0.84)',
                          color: '#4ade80',
                          border: '1px solid #4ade80'
                        }}
                      >
                        IN SLOT
                      </div>
                    )}
                  </div>
                  <div
                    style={{
                      marginTop: 3,
                      textAlign: 'center',
                      fontSize: isMobile ? 10 : 10.5,
                      fontWeight: 700,
                      color: isSelected ? '#09090d' : '#e2e8f0',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      padding: '0 2px'
                    }}
                  >
                    {card.nameCn}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
};
