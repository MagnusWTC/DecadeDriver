import { KTouchVariant } from '../types/rider';

export interface KTouchKeySpec {
  id: string;
  labelEn: string;
  labelCn: string;
  kind: 'RIDER' | 'FINAL' | 'CANCEL';
  /** TV chronological tap sequence order (1..N) for Auto-Tap choreography */
  sequenceOrder?: number;
  color: string;
  /**
   * Normalized hit & LED backlight rect [0..1] on the interactive 3D faceplate UV (top-left origin):
   * - For KTOUCH (2009): coordinates directly over the seated `decade_complete_card_png.webp` card face!
   * - For KTOUCH_21 (2021): coordinates directly over the recessed golden 4x3 window inside the black "21" faceplate!
   */
  rect: { x: number; y: number; w: number; h: number };
  /** Sound clips played when tapping this key BEFORE Complete transformation */
  tapClips: string[];
  /** Sound clips played when summoning this Rider's Final Form AFTER Complete activation */
  finalFormClips?: string[];
  /** Real Final Form card id in RIDER_CARDS for 3D hologram projection */
  finalFormCardId?: string;
  finalFormNameCn?: string;
  finalFormNameEn?: string;
}

/**
 * 1:1 Official Bandai CSM K-Touch (2009) Touch Matrix — matched pixel-for-pixel to `decade_complete_card_png.webp`:
 *   Col 0        Col 1       Col 2      Col 3
 *   Kuuga        Blade       Faiz       F (Final)
 *   Agito        Kabuto      Hibiki     Decade (Magenta Crest -> Complete Trigger!)
 *   Ryuki        Kiva        Den-O      C (Cancel)
 */
function buildKTouch1Keys(): KTouchKeySpec[] {
  // Card face sits inside the K-Touch 1 front display canvas (x: 0.04..0.96, y: 0.04..0.96)
  // On the card itself, the 4x3 icon grid occupies u: 0.43..0.915, v: 0.24..0.77
  const colX = [0.435, 0.556, 0.676, 0.796];
  const colW = 0.118;
  const rowY = [0.245, 0.425, 0.605];
  const rowH = 0.172;

  const cell = (col: number, row: number) => ({
    x: colX[col],
    y: rowY[row],
    w: colW,
    h: rowH
  });

  return [
    // Col 0: Kuuga, Agito, Ryuki
    {
      id: 'kuuga',
      labelEn: 'KUUGA',
      labelCn: '空我',
      kind: 'RIDER',
      sequenceOrder: 1,
      color: '#ef4444',
      rect: cell(0, 0),
      tapClips: ['effect_touch.mp3', 'effect_kuga.mp3'],
      finalFormClips: ['kamen-ride-ultimate.mp3'],
      finalFormCardId: 'kamenride_kuuga_ultimate_form_png',
      finalFormNameCn: '空我 · 究极形态',
      finalFormNameEn: 'ULTIMATE KUUGA'
    },
    {
      id: 'agito',
      labelEn: 'AGITO',
      labelCn: '亚极陀',
      kind: 'RIDER',
      sequenceOrder: 2,
      color: '#f59e0b',
      rect: cell(0, 1),
      tapClips: ['effect_touch.mp3', 'effect_agito.mp3'],
      finalFormClips: ['kamen-ride-shining.mp3'],
      finalFormCardId: 'kamenride_agito_shining_form_png',
      finalFormNameCn: '亚极陀 · 闪耀形态',
      finalFormNameEn: 'SHINING AGITO'
    },
    {
      id: 'ryuki',
      labelEn: 'RYUKI',
      labelCn: '龙骑',
      kind: 'RIDER',
      sequenceOrder: 3,
      color: '#dc2626',
      rect: cell(0, 2),
      tapClips: ['effect_touch.mp3', 'effect_ruki.mp3'],
      finalFormClips: ['kamen-ride-survive.mp3'],
      finalFormCardId: 'kamenride_ryuki_survive_png',
      finalFormNameCn: '龙骑 · 生存形态',
      finalFormNameEn: 'RYUKI SURVIVE'
    },
    // Col 1: Blade, Kabuto, Kiva
    {
      id: 'blade',
      labelEn: 'BLADE',
      labelCn: '剑',
      kind: 'RIDER',
      sequenceOrder: 5,
      color: '#3b82f6',
      rect: cell(1, 0),
      tapClips: ['effect_touch.mp3', 'effect_blade.mp3'],
      finalFormClips: ['kamen-ride-king.mp3'],
      finalFormCardId: 'kamenride_blade_king_form_png',
      finalFormNameCn: '剑 · 君王形态',
      finalFormNameEn: 'BLADE KING FORM'
    },
    {
      id: 'kabuto',
      labelEn: 'KABUTO',
      labelCn: '甲斗',
      kind: 'RIDER',
      sequenceOrder: 7,
      color: '#0ea5e9',
      rect: cell(1, 1),
      tapClips: ['effect_touch.mp3', 'effect_kabuto.mp3'],
      finalFormClips: ['kamen-ride-hyper.mp3'],
      finalFormCardId: 'kamenride_kabuto_hyper_form_png',
      finalFormNameCn: '甲斗 · 超越形态',
      finalFormNameEn: 'HYPER KABUTO'
    },
    {
      id: 'kiva',
      labelEn: 'KIVA',
      labelCn: '月骑',
      kind: 'RIDER',
      sequenceOrder: 9,
      color: '#fbbf24',
      rect: cell(1, 2),
      tapClips: ['effect_touch.mp3', 'effect_kiva.mp3'],
      finalFormClips: ['kamen-ride-emperor.mp3'],
      finalFormCardId: 'kamenride_kiva_emperor_form_png',
      finalFormNameCn: '月骑 · 魔皇形态',
      finalFormNameEn: 'KIVA EMPEROR'
    },
    // Col 2: Faiz, Hibiki, Den-O
    {
      id: 'faiz',
      labelEn: 'FAIZ',
      labelCn: '555',
      kind: 'RIDER',
      sequenceOrder: 4,
      color: '#f43f5e',
      rect: cell(2, 0),
      tapClips: ['effect_touch.mp3', 'effect_555.mp3'],
      finalFormClips: ['kamen-ride-blaster.mp3'],
      finalFormCardId: 'kamenride_faiz_blaster_form_png',
      finalFormNameCn: 'Faiz · 爆裂形态',
      finalFormNameEn: 'FAIZ BLASTER'
    },
    {
      id: 'hibiki',
      labelEn: 'HIBIKI',
      labelCn: '响鬼',
      kind: 'RIDER',
      sequenceOrder: 6,
      color: '#a855f7',
      rect: cell(2, 1),
      tapClips: ['effect_touch.mp3', 'effect_hibiki.mp3'],
      finalFormClips: ['kamen-ride-armed.mp3'],
      finalFormCardId: 'kamenride_armed_hibiki_png',
      finalFormNameCn: '装甲响鬼',
      finalFormNameEn: 'ARMED HIBIKI'
    },
    {
      id: 'deno',
      labelEn: 'DEN-O',
      labelCn: '电王',
      kind: 'RIDER',
      sequenceOrder: 8,
      color: '#e11d48',
      rect: cell(2, 2),
      tapClips: ['effect_touch.mp3', 'effect_denoh.mp3'],
      finalFormClips: ['effect_liner.mp3', 'effect_finalform2.mp3'],
      finalFormCardId: 'kamenride_den-o_liner_form_png',
      finalFormNameCn: '电王 · 列车形态',
      finalFormNameEn: 'DEN-O LINER FORM'
    },
    // Col 3: F, Magenta Decade Crest (both trigger Final Kamen Ride!), C (Cancel)
    {
      id: 'final_f',
      labelEn: 'FINAL',
      labelCn: '神主变身 [F]',
      kind: 'FINAL',
      color: '#ff1f7a',
      rect: cell(3, 0),
      tapClips: ['final-kamen-ride-decade.mp3'],
      finalFormCardId: 'decade_complete_card_png',
      finalFormNameCn: '帝骑 · 神主牌形态',
      finalFormNameEn: 'DECADE COMPLETE FORM'
    },
    {
      id: 'final_decade',
      labelEn: 'DECADE',
      labelCn: '帝骑神主',
      kind: 'FINAL',
      color: '#ff1f7a',
      rect: cell(3, 1),
      tapClips: ['final-kamen-ride-decade.mp3'],
      finalFormCardId: 'decade_complete_card_png',
      finalFormNameCn: '帝骑 · 神主牌形态',
      finalFormNameEn: 'DECADE COMPLETE FORM'
    },
    {
      id: 'cancel',
      labelEn: 'CANCEL',
      labelCn: '重置 [C]',
      kind: 'CANCEL',
      color: '#94a3b8',
      rect: cell(3, 2),
      tapClips: ['effect_cancel.mp3']
    }
  ];
}

/**
 * 1:1 Official Bandai K-Touch 21 (2021) Recessed Golden 4x3 Touch Window — matched pixel-for-pixel to Photo 2:
 *   Col 0        Col 1       Col 2      Col 3
 *   W            Wizard      Gaim       F (Final Complete 21!)
 *   OOO          Ghost       Drive      Zi-O
 *   Fourze       Build       Ex-Aid     Zero-One
 */
function buildKTouch21Keys(): KTouchKeySpec[] {
  // Coordinates are in the K-Touch 21 full center faceplate UV (the recessed square window sits at x: 0.285..0.715, y: 0.30..0.79)
  const winX = 0.295;
  const winY = 0.31;
  const winW = 0.41;
  const winH = 0.47;
  const cellW = winW / 4;
  const cellH = winH / 3;

  const cell = (col: number, row: number) => ({
    x: winX + col * cellW,
    y: winY + row * cellH,
    w: cellW,
    h: cellH
  });

  return [
    // Col 0: W, OOO, Fourze
    {
      id: 'w',
      labelEn: 'W',
      labelCn: '假面骑士W',
      kind: 'RIDER',
      sequenceOrder: 1,
      color: '#10b981',
      rect: cell(0, 0),
      tapClips: ['effect_touch.mp3', 'real_kr_w.wav'],
      finalFormClips: ['real_fkr_w.wav'],
      finalFormCardId: 'kamenride_w_cyclonejoker_xtreme_png',
      finalFormNameCn: 'W · 疾风王牌极限',
      finalFormNameEn: 'W CYCLONEJOKER XTREME'
    },
    {
      id: 'ooo',
      labelEn: 'OOO',
      labelCn: '欧兹',
      kind: 'RIDER',
      sequenceOrder: 2,
      color: '#a855f7',
      rect: cell(0, 1),
      tapClips: ['effect_touch.mp3', 'real_kr_ooo.wav'],
      finalFormClips: ['real_fkr_ooo.wav'],
      finalFormCardId: 'kamenride_ooo_putotyra_combo_png',
      finalFormNameCn: 'OOO · 恐龙联组',
      finalFormNameEn: 'OOO PUTOTYRA'
    },
    {
      id: 'fourze',
      labelEn: 'FOURZE',
      labelCn: '卌骑',
      kind: 'RIDER',
      sequenceOrder: 3,
      color: '#38bdf8',
      rect: cell(0, 2),
      tapClips: ['effect_touch.mp3', 'real_kr_fourze.wav'],
      finalFormClips: ['real_fkr_fourze.wav'],
      finalFormCardId: 'kamenride_fourze_cosmicstates_png',
      finalFormNameCn: 'Fourze · 宇宙形态',
      finalFormNameEn: 'FOURZE COSMIC STATES'
    },
    // Col 1: Wizard, Ghost, Build
    {
      id: 'wizard',
      labelEn: 'WIZARD',
      labelCn: '巫骑',
      kind: 'RIDER',
      sequenceOrder: 4,
      color: '#67e8f9',
      rect: cell(1, 0),
      tapClips: ['effect_touch.mp3', 'real_kr_wizard.wav'],
      finalFormClips: ['real_fkr_wizard.wav'],
      finalFormCardId: 'kamenride_wizard_infinity_style_png',
      finalFormNameCn: 'Wizard · 无限风格',
      finalFormNameEn: 'WIZARD INFINITY STYLE'
    },
    {
      id: 'ghost',
      labelEn: 'GHOST',
      labelCn: '灵骑',
      kind: 'RIDER',
      sequenceOrder: 7,
      color: '#f97316',
      rect: cell(1, 1),
      tapClips: ['effect_touch.mp3', 'real_kr_ghost.wav'],
      finalFormClips: ['real_fkr_ghost.wav'],
      finalFormCardId: 'kamenride_ghost_mugen_damashii_png',
      finalFormNameCn: 'Ghost · 无限魂',
      finalFormNameEn: 'GHOST MUGEN'
    },
    {
      id: 'build',
      labelEn: 'BUILD',
      labelCn: '创骑',
      kind: 'RIDER',
      sequenceOrder: 9,
      color: '#38bdf8',
      rect: cell(1, 2),
      tapClips: ['effect_touch.mp3', 'real_kr_build.wav'],
      finalFormClips: ['real_fkr_build.wav'],
      finalFormCardId: 'kamenride_build_genius_form_png',
      finalFormNameCn: 'Build · 天才形态',
      finalFormNameEn: 'BUILD GENIUS FORM'
    },
    // Col 2: Gaim, Drive, Ex-Aid
    {
      id: 'gaim',
      labelEn: 'GAIM',
      labelCn: '铠武',
      kind: 'RIDER',
      sequenceOrder: 5,
      color: '#facc15',
      rect: cell(2, 0),
      tapClips: ['effect_touch.mp3', 'real_kr_gaim.wav'],
      finalFormClips: ['real_fkr_gaim.wav'],
      finalFormCardId: 'kamenride_gaim_kiwami_arms_png',
      finalFormNameCn: '铠武 · 极武装',
      finalFormNameEn: 'GAIM KIWAMI ARMS'
    },
    {
      id: 'drive',
      labelEn: 'DRIVE',
      labelCn: '驰骑',
      kind: 'RIDER',
      sequenceOrder: 6,
      color: '#ef4444',
      rect: cell(2, 1),
      tapClips: ['effect_touch.mp3', 'real_kr_drive.wav'],
      finalFormClips: ['real_fkr_drive.wav'],
      finalFormCardId: 'kamenride_drive_type_tridoron_png',
      finalFormNameCn: 'Drive · 豆奶特隆',
      finalFormNameEn: 'DRIVE TYPE TRIDORON'
    },
    {
      id: 'exaid',
      labelEn: 'EX-AID',
      labelCn: '艾克赛德',
      kind: 'RIDER',
      sequenceOrder: 8,
      color: '#facc15',
      rect: cell(2, 2),
      tapClips: ['effect_touch.mp3', 'real_kr_exaid.wav'],
      finalFormClips: ['real_fkr_exaid.wav'],
      finalFormCardId: 'kamenride_ex-aid_muteki_gamer_png',
      finalFormNameCn: 'Ex-Aid · 无敌玩家',
      finalFormNameEn: 'HYPER MUTEKI EX-AID'
    },
    // Col 3: F (Complete 21 Final!), Zi-O, Zero-One
    {
      id: 'final_complete21',
      labelEn: 'FINAL 21',
      labelCn: '神主21变身 [F]',
      kind: 'FINAL',
      color: '#ff1f7a',
      rect: cell(3, 0),
      tapClips: ['real_fkr_complete21.wav'],
      finalFormCardId: 'decade_complete_21_card_png',
      finalFormNameCn: '帝骑 · 神主牌 21',
      finalFormNameEn: 'DECADE COMPLETE 21'
    },
    {
      id: 'zio',
      labelEn: 'ZI-O',
      labelCn: '时王',
      kind: 'RIDER',
      sequenceOrder: 10,
      color: '#eab308',
      rect: cell(3, 1),
      tapClips: ['effect_touch.mp3', 'real_kr_zio.wav'],
      finalFormClips: ['real_fkr_zio.wav'],
      finalFormCardId: 'kamenride_grandzi-o_png',
      finalFormNameCn: '崇皇时王',
      finalFormNameEn: 'GRAND ZI-O'
    },
    {
      id: 'zeroone',
      labelEn: 'ZERO-ONE',
      labelCn: '零一',
      kind: 'RIDER',
      sequenceOrder: 11,
      color: '#bef264',
      rect: cell(3, 2),
      tapClips: ['effect_touch.mp3', 'real_kr_zeroone.wav'],
      finalFormClips: ['real_kr_zerotwo.wav'],
      finalFormCardId: 'kamenride_zero-two_png',
      finalFormNameCn: '假面骑士零二',
      finalFormNameEn: 'KAMEN RIDER ZERO-TWO'
    },
    // Subtle top DCD bar hotspot acts as Cancel / Reset on K-Touch 21 too
    {
      id: 'cancel',
      labelEn: 'CANCEL',
      labelCn: '重置',
      kind: 'CANCEL',
      color: '#94a3b8',
      rect: { x: 0.36, y: 0.04, w: 0.14, h: 0.1 },
      tapClips: ['effect_cancel.mp3']
    }
  ];
}

export const KTOUCH_KEYSETS: Record<KTouchVariant, KTouchKeySpec[]> = {
  KTOUCH: buildKTouch1Keys(),
  KTOUCH_21: buildKTouch21Keys()
};
