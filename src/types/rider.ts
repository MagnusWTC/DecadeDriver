export type CardCategory =
  | 'KAMEN_RIDE'
  | 'FORM_RIDE'
  | 'ATTACK_RIDE'
  | 'FINAL_FORM_RIDE'
  | 'FINAL_ATTACK_RIDE';

export type CardEra = 'HEISEI_P1' | 'HEISEI_P2' | 'REIWA' | 'SHOWA' | 'SECONDARY';

export type DriverEdition = 'CLASSIC' | 'NEO';

export type DeviceMode = 'CLASSIC' | 'NEO' | 'KTOUCH' | 'KTOUCH_21';

export type KTouchVariant = 'KTOUCH' | 'KTOUCH_21';

export type DimensionStageId = 'STUDIO' | 'DIMENSION_RIFT' | 'HIKARI_STUDIO';

export type DriverPhase =
  | 'CLOSED'
  | 'OPENING'
  | 'OPEN'
  | 'INSERTING'
  | 'CARD_LOADED'
  | 'CLOSING'
  | 'TRANSFORMED';

export type CameraPreset = 'HERO' | 'FRONT' | 'SLOT' | 'WIDE' | 'SIDE';

export type RiderCrestId =
  | 'DECADE'
  | 'KUUGA'
  | 'AGITO'
  | 'RYUKI'
  | 'FAIZ'
  | 'BLADE'
  | 'HIBIKI'
  | 'KABUTO'
  | 'DENO'
  | 'KIVA'
  | 'DOUBLE'
  | 'ZIO'
  | 'SLASH'
  | 'BLAST'
  | 'ILLUSION'
  | 'INVISIBLE'
  | 'CLOCKUP'
  | 'ORESANJOU';

export type SfxProfile =
  | 'DECADE'
  | 'KUUGA'
  | 'AGITO'
  | 'RYUKI'
  | 'FAIZ'
  | 'BLADE'
  | 'HIBIKI'
  | 'KABUTO'
  | 'DENO'
  | 'KIVA'
  | 'DOUBLE'
  | 'ZIO'
  | 'ATTACK_SLASH'
  | 'ATTACK_BLAST'
  | 'ATTACK_ILLUSION'
  | 'ATTACK_INVISIBLE'
  | 'ATTACK_CLOCKUP'
  | 'ATTACK_ORESANJOU'
  | 'FINAL_FORM'
  | 'FINAL_ATTACK';

export interface RiderCard {
  id: string;
  code: string;
  category: CardCategory;
  era: CardEra;
  nameEn: string;
  nameJp: string;
  nameCn: string;
  subtitle: string;
  crest: RiderCrestId;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  voicePrefix: string;
  voiceName: string;
  voiceJp: string;
  barcode: string;
  sfxProfile: SfxProfile;
  /** Real 1:1 TV-prop / CSM card scan URL in /cards/*.webp */
  imageUrl: string;
  /** Exact sequence of 100% real TV / CSM / DX audio filenames in /sounds/ */
  audioClips: string[];
  /** True when this card has its own dedicated original Rider/Form/Attack voice recording */
  hasOriginalVoice?: boolean;
  description: string;
}
