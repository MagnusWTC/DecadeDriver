import { CameraPreset, DriverEdition } from '../types/rider';
import { BgmTrackId } from '../audio/soundEngine';

export type ComboAction =
  | { type: 'BGM'; trackId: BgmTrackId; label: string; waitMs: number }
  | { type: 'EDITION'; edition: DriverEdition; label: string; waitMs: number }
  | { type: 'CAMERA'; preset: CameraPreset; label: string; waitMs: number }
  | { type: 'QUOTE'; quoteIndex: number; label: string; waitMs: number }
  | { type: 'HENSHIN'; cardId: string; label: string; waitMs: number };

export interface ComboScript {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  steps: ComboAction[];
}

export const COMBO_SCRIPTS: ComboScript[] = [
  {
    id: 'passing_through',
    title: '路过的假面骑士 · 完全变身秀',
    subtitle: '名台词 → 处刑曲 → 帝骑变身 → 斩击 → 10卡次元踢',
    badge: '经典名场面',
    accent: '#ff1f7a',
    steps: [
      { type: 'CAMERA', preset: 'HERO', label: '镜头就位', waitMs: 250 },
      { type: 'BGM', trackId: 'ride_the_wind', label: '启动处刑曲《Ride the Wind》', waitMs: 350 },
      { type: 'QUOTE', quoteIndex: 0, label: '门矢士：我只是个路过的假面骑士！', waitMs: 3150 },
      { type: 'QUOTE', quoteIndex: 4, label: '门矢士：変身！', waitMs: 550 },
      { type: 'HENSHIN', cardId: 'kamenride_decade_png', label: 'KAMEN RIDE · DECADE', waitMs: 4200 },
      { type: 'HENSHIN', cardId: 'attackride_decade_slash_png', label: 'ATTACK RIDE · SLASH', waitMs: 3800 },
      { type: 'HENSHIN', cardId: 'final_attackride_decade_png', label: 'FINAL ATTACK RIDE · D-D-D-DECADE!', waitMs: 5200 }
    ]
  },
  {
    id: 'ten_seconds',
    title: '10 秒解决战斗 · 次元踢处刑',
    subtitle: '「只限10秒钟」→ 处刑曲 → 变身 → 最终攻击驾驭',
    badge: '极速燃向',
    accent: '#facc15',
    steps: [
      { type: 'CAMERA', preset: 'FRONT', label: '正面聚焦', waitMs: 200 },
      { type: 'BGM', trackId: 'ride_the_wind', label: '处刑曲拉满', waitMs: 300 },
      { type: 'QUOTE', quoteIndex: 5, label: '门矢士：我陪你玩玩，只限10秒钟！', waitMs: 2600 },
      { type: 'HENSHIN', cardId: 'kamenride_decade_png', label: 'KAMEN RIDE · DECADE', waitMs: 3900 },
      { type: 'HENSHIN', cardId: 'final_attackride_decade_png', label: 'FINAL ATTACK RIDE · 次元踢', waitMs: 5200 }
    ]
  },
  {
    id: 'heisei_tour',
    title: '九世界巡礼 · 旧十年连续驾驭',
    subtitle: '平行世界配乐下，连续切换 空我 → Faiz → 甲斗 → 电王 → 帝骑',
    badge: '情怀连播',
    accent: '#22d3ee',
    steps: [
      { type: 'EDITION', edition: 'CLASSIC', label: '切回 2009 经典白帝', waitMs: 450 },
      { type: 'CAMERA', preset: 'HERO', label: '45° 英雄展示位', waitMs: 250 },
      { type: 'BGM', trackId: 'parallel_world', label: '播放《Parallel World》', waitMs: 300 },
      { type: 'HENSHIN', cardId: 'kamenride_kuuga_png', label: '空我的世界 · KUUGA', waitMs: 3800 },
      { type: 'HENSHIN', cardId: 'kamenride_faiz_png', label: '555的世界 · FAIZ', waitMs: 3800 },
      { type: 'HENSHIN', cardId: 'kamenride_kabuto_png', label: '甲斗的世界 · KABUTO', waitMs: 3800 },
      { type: 'HENSHIN', cardId: 'kamenride_den-o_png', label: '电王的世界 · DEN-O', waitMs: 3800 },
      { type: 'HENSHIN', cardId: 'kamenride_decade_png', label: '归位 · DECADE', waitMs: 4000 }
    ]
  },
  {
    id: 'neo_complete_21',
    title: '品红 NEO · 神主牌 21 觉醒',
    subtitle: '换装品红 NEO 驱动器 → 故事高潮台词 → 神主21变身爆发',
    badge: '品红限定',
    accent: '#e879f9',
    steps: [
      { type: 'EDITION', edition: 'NEO', label: '切换 2019 品红 NEO 驱动器', waitMs: 650 },
      { type: 'CAMERA', preset: 'HERO', label: '英雄视角就位', waitMs: 250 },
      { type: 'BGM', trackId: 'decade', label: '播放《ディケイド》战斗曲', waitMs: 350 },
      { type: 'QUOTE', quoteIndex: 1, label: '门矢士：不是粉红，是品红！', waitMs: 3100 },
      { type: 'QUOTE', quoteIndex: 6, label: '门矢士：Decade的故事，从这里开始！', waitMs: 3150 },
      { type: 'HENSHIN', cardId: 'decade_complete_21_card_png', label: 'FINAL KAMEN RIDE · COMPLETE 21!', waitMs: 5200 }
    ]
  }
];
