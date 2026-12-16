import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Sparkles,
  ArrowDownToLine,
  Search,
  X
} from 'lucide-react';
import { CardCategory, CardEra, RiderCard } from '../types/rider';
import { CATEGORY_LABELS, ERA_LABELS } from '../data/cards';
import { getCardFrontDataUrl } from '../textures/cardTexture';
import { soundEngine } from '../audio/soundEngine';

interface RideBookerProps {
  cards: RiderCard[];
  selectedCard: RiderCard;
  loadedCardId: string | null;
  onSelectCard: (card: RiderCard) => void;
  onInsertCard: (card: RiderCard) => void;
  onAutoHenshinCard: (card: RiderCard) => void;
  onInspectCard: (card: RiderCard) => void;
  onDragStartCard: (card: RiderCard) => void;
  onDragEndCard: () => void;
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
  cards,
  selectedCard,
  loadedCardId,
  onSelectCard,
  onInsertCard,
  onAutoHenshinCard,
  onInspectCard,
  onDragStartCard,
  onDragEndCard
}) => {
  const [filter, setFilter] = useState<'ALL' | CardCategory>('ALL');
  const [eraFilter, setEraFilter] = useState<'ALL' | CardEra>('ALL');
  const [search, setSearch] = useState('');
  const [collapsed, setCollapsed] = useState(false);

  const visibleCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cards.filter((c) => {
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
  }, [cards, filter, eraFilter, search]);

  return (
    <section
      className="hud-glass"
      style={{
        position: 'fixed',
        left: 16,
        right: 16,
        bottom: 14,
        zIndex: 28,
        borderRadius: 16,
        overflow: 'hidden',
        transition: 'all 0.28s cubic-bezier(0.22, 1, 0.36, 1)'
      }}
    >
      {/* Top Ride Booker Header & Filter Tabs */}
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

          {/* Category Filter */}
          <div style={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
            {FILTER_TABS.map((tab) => {
              const info = CATEGORY_LABELS[tab];
              const active = filter === tab;
              return (
                <button
                  key={tab}
                  className="btn-tactile"
                  onClick={() => setFilter(tab)}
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

          {/* Era Filter (Heisei 1 / Heisei 2 / Reiwa / Showa / Extra) */}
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
          </div>

          {/* Quick Search Box */}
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
            <Search size={12} style={{ color: '#94a3b8' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜骑士 / 卡片..."
              style={{
                width: 112,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: '#f8fafc',
                fontSize: 11,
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

        {/* Selected Card Quick Action Bar + Collapse Button */}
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
            onClick={() => setCollapsed((c) => !c)}
            style={{ padding: '4px 7px' }}
            title={collapsed ? '展开卡盒' : '收起卡盒'}
          >
            {collapsed ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>
        </div>
      </div>

      {/* Scrollable Real Official TV Rider Card Fan */}
      {!collapsed && (
        <div
          className="booker-scroll"
          style={{
            display: 'flex',
            gap: 11,
            overflowX: 'auto',
            padding: '12px 16px 10px 16px',
            alignItems: 'center',
            minHeight: 162
          }}
        >
          {visibleCards.length === 0 ? (
            <div style={{ width: '100%', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
              没有找到匹配的骑士卡片，试试切换时代或清空搜索词。
            </div>
          ) : (
            visibleCards.map((card) => {
              const isSelected = card.id === selectedCard.id;
              const isLoaded = card.id === loadedCardId;
              const imgUrl = getCardFrontDataUrl(card);

              return (
                <div
                  key={card.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', card.id);
                    e.dataTransfer.effectAllowed = 'copy';
                    soundEngine.playCardDraw();
                    onSelectCard(card);
                    onDragStartCard(card);
                  }}
                  onDragEnd={onDragEndCard}
                  onMouseEnter={() => soundEngine.playCardHover()}
                  onClick={() => onSelectCard(card)}
                  onDoubleClick={() => onInsertCard(card)}
                  className="rider-card-tile"
                  title={`${card.voicePrefix} · ${card.nameCn} (${card.nameEn}) — 单击选中 / 双击或拖拽插卡`}
                  style={{
                    flexShrink: 0,
                    width: 92,
                    cursor: 'grab',
                    borderRadius: 9,
                    padding: 3,
                    background: isSelected
                      ? `linear-gradient(135deg, ${card.glowColor}, #ffffff)`
                      : 'rgba(255,255,255,0.08)',
                    boxShadow: isSelected
                      ? `0 0 20px ${card.glowColor}88`
                      : '0 6px 16px rgba(0,0,0,0.45)'
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '59 / 86',
                      borderRadius: 7,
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
                    {isLoaded && (
                      <div
                        className="font-display"
                        style={{
                          position: 'absolute',
                          top: 4,
                          left: 4,
                          right: 4,
                          textAlign: 'center',
                          fontSize: 9,
                          fontWeight: 900,
                          padding: '2px 4px',
                          borderRadius: 4,
                          background: 'rgba(0,0,0,0.82)',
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
                      marginTop: 4,
                      textAlign: 'center',
                      fontSize: 10.5,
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
