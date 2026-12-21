import { RiderCard } from '../types/rider';
import { TSUKASA_QUOTES, TsukasaQuote } from '../data/cards';

interface SequenceStep {
  file: string;
  /** Overlap seconds with the previous clip (positive = tighter transition, trims MP3 padding) */
  overlap?: number;
  volume?: number;
}

export type BgmTrackId = 'decade' | 'ride_the_wind' | 'parallel_world';

export interface BgmTrack {
  id: BgmTrackId;
  title: string;
  subtitle: string;
  shortLabel: string;
  file: string;
  gain: number;
}

export const BGM_TRACKS: BgmTrack[] = [
  {
    id: 'parallel_world',
    title: 'Parallel World',
    subtitle: '假面骑士帝骑 · 平行世界处刑配乐',
    shortLabel: '平行世界',
    file: 'bgm_parallel_world.mp3',
    gain: 0.44
  },
  {
    id: 'ride_the_wind',
    title: 'Ride the Wind',
    subtitle: '假面骑士帝骑 · 门矢士处刑曲',
    shortLabel: '处刑曲',
    file: 'bgm_ride_the_wind.mp3',
    gain: 0.4
  },
  {
    id: 'decade',
    title: 'ディケイド (Decade)',
    subtitle: '假面骑士帝骑 · 经典战斗主题曲',
    shortLabel: '战斗曲',
    file: 'decade_bgm.mp3',
    gain: 0.42
  }
];

const SOUND_BASE = `${import.meta.env.BASE_URL}sounds/`;
const USE_COMPRESSED_MP3 = import.meta.env.VITE_BILIBILI_TOY === 'true';

function resolveSoundFilename(filename: string): string {
  return USE_COMPRESSED_MP3 ? filename.replace(/\.wav$/i, '.mp3') : filename;
}

export const CORE_PRELOAD_SOUNDS: string[] = [
  'effect_opening.mp3',
  'real_open_close.wav',
  'real_rotation.mp3',
  'real_card_set.wav',
  'real_card_eject.wav',
  'real_aurora_curtain.wav',
  'real_prefix_kamenride.wav',
  'real_prefix_formride.wav',
  'real_prefix_attackride.wav',
  'real_prefix_ffr.wav',
  'real_prefix_far.wav',
  'real_kr_decade.wav',
  'effect_touch.mp3',
  'effect4.mp3',
  'attack.mp3',
  'effect_finalform2.mp3',
  ...TSUKASA_QUOTES.map((q) => q.file),
  'bgm_parallel_world.mp3'
];

class DecadeSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  /** Decoded Web Audio PCM buffers (created on demand / for core SFX after gesture unlock) */
  private bufferCache = new Map<string, AudioBuffer>();
  private loadingCache = new Map<string, Promise<AudioBuffer | null>>();

  /** Compact compressed ArrayBuffers prefetched immediately on page load (NO user gesture needed!) */
  private rawBufferCache = new Map<string, ArrayBuffer>();
  private rawLoadingCache = new Map<string, Promise<ArrayBuffer | null>>();

  private activeSequenceSources: AudioBufferSourceNode[] = [];
  private bgmSource: AudioBufferSourceNode | null = null;
  private quoteSource: AudioBufferSourceNode | null = null;
  private sequenceToken = 0;
  private sequenceBusy = false;
  private sequenceIdleWaiters: (() => void)[] = [];
  private bgmToken = 0;
  private quoteToken = 0;
  private quoteBusy = false;
  private quoteIdleWaiters: (() => void)[] = [];
  private duckRestoreTimer: number | null = null;
  private isDucked = false;

  private volume = 0.85;
  private muted = false;
  private voiceEnabled = true;
  private bgmPlaying = false;
  private currentBgmTrackId: BgmTrackId = 'parallel_world';
  private coreDecoded = false;
  private warmupStarted = false;
  private quoteIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.44;
      this.bgmGain.connect(this.masterGain);

      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.72;
      this.freqData = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.coreDecoded) {
      this.coreDecoded = true;
      // Immediately decode core SFX + default Parallel World BGM from already-fetched raw buffers!
      CORE_PRELOAD_SOUNDS.forEach((f) => {
        void this.loadBuffer(f);
      });
    }

    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  /**
   * Fetches compressed audio bytes into rawBufferCache WITHOUT requiring AudioContext or user gesture.
   * Includes 1 automatic retry and per-file timeout so GitHub Pages hiccups never hang the loader.
   */
  public async fetchRawAudio(filename: string, retries = 1, timeoutMs = 12000): Promise<ArrayBuffer | null> {
    if (this.bufferCache.has(filename)) return null; // already decoded & ready
    const cachedRaw = this.rawBufferCache.get(filename);
    if (cachedRaw) return cachedRaw;

    const pending = this.rawLoadingCache.get(filename);
    if (pending) return pending;

    const task = (async () => {
      for (let attempt = 0; attempt <= retries; attempt++) {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), timeoutMs);
        try {
          const resolvedFilename = resolveSoundFilename(filename);
          const res = await fetch(`${SOUND_BASE}${resolvedFilename}`, { signal: controller.signal });
          window.clearTimeout(timer);
          if (!res.ok) continue;
          const arr = await res.arrayBuffer();
          this.rawBufferCache.set(filename, arr);
          return arr;
        } catch {
          window.clearTimeout(timer);
          if (attempt < retries) {
            await new Promise((r) => window.setTimeout(r, 250));
          }
        }
      }
      return null;
    })().finally(() => {
      this.rawLoadingCache.delete(filename);
    });

    this.rawLoadingCache.set(filename, task);
    return task;
  }

  /**
   * Stage 1 blocking preloader: downloads all core Decadriver mechanical SFX, prefixes, Decade henshin,
   * Tsukasa voice lines, and default Parallel World BGM with bounded concurrency.
   */
  public async preloadCoreAudio(
    onProgress?: (loaded: number, total: number, filename: string) => void
  ): Promise<{ total: number; failed: number }> {
    const queue = [...CORE_PRELOAD_SOUNDS];
    const total = queue.length;
    let loaded = 0;
    let failed = 0;
    let cursor = 0;
    const concurrency = 6;

    const worker = async () => {
      while (cursor < queue.length) {
        const file = queue[cursor++];
        const buf = await this.fetchRawAudio(file, 1, 12000);
        if (!buf && !this.bufferCache.has(file)) {
          failed++;
        }
        loaded++;
        onProgress?.(loaded, total, file);
      }
    };

    await Promise.all(Array.from({ length: Math.min(concurrency, total) }, () => worker()));
    return { total, failed };
  }

  /**
   * Stage 2 silent background warmup (runs after entering the simulator):
   * Gently prefetches remaining BGM tracks & Rider audio files into rawBufferCache
   * WITHOUT decoding all of them into giant PCM AudioBuffers (prevents mobile Safari OOM!).
   */
  public startBackgroundWarmup(cards: RiderCard[]) {
    if (this.warmupStarted || typeof window === 'undefined') return;
    this.warmupStarted = true;

    const coreSet = new Set(CORE_PRELOAD_SOUNDS);
    const seen = new Set<string>(coreSet);
    const list: string[] = [];

    // Prioritize remaining BGM tracks first (Ride the Wind & Decade Battle Theme)
    for (const track of BGM_TRACKS) {
      if (!seen.has(track.file)) {
        seen.add(track.file);
        list.push(track.file);
      }
    }

    // Then collect all remaining unique Rider card clips in catalog order
    for (const card of cards) {
      for (const clip of card.audioClips || []) {
        if (!seen.has(clip)) {
          seen.add(clip);
          list.push(clip);
        }
      }
    }

    let cursor = 0;
    const concurrency = 3;
    const worker = async () => {
      while (cursor < list.length) {
        const file = list[cursor++];
        if (!this.bufferCache.has(file) && !this.rawBufferCache.has(file)) {
          await this.fetchRawAudio(file, 0, 15000);
          // Yield briefly so 60fps 3D rendering & active user interactions always take priority
          await new Promise((r) => window.setTimeout(r, 45));
        }
      }
    };

    void Promise.all(Array.from({ length: concurrency }, () => worker()));
  }

  /**
   * Priority prefetch when user selects, hovers, or swipes a specific card so playback is instant (<10ms).
   */
  public prefetchCard(card: RiderCard) {
    if (!card.audioClips || card.audioClips.length === 0) return;
    card.audioClips.forEach((file) => {
      if (this.bufferCache.has(file)) return;
      if (this.ctx) {
        void this.loadBuffer(file);
      } else {
        void this.fetchRawAudio(file, 1, 10000);
      }
    });
  }

  private async loadBuffer(filename: string): Promise<AudioBuffer | null> {
    const cached = this.bufferCache.get(filename);
    if (cached) return cached;

    const pending = this.loadingCache.get(filename);
    if (pending) return pending;

    const ctx = this.ensureContext();
    if (!ctx) return null;

    const promise = (async () => {
      try {
        let raw = this.rawBufferCache.get(filename) ?? null;
        if (!raw) {
          raw = await this.fetchRawAudio(filename, 1, 12000);
        }
        if (!raw) return null;
        // Slice before decodeAudioData so cached raw buffer isn't detached on error
        const decoded = await ctx.decodeAudioData(raw.slice(0));
        this.bufferCache.set(filename, decoded);
        this.rawBufferCache.delete(filename);
        return decoded;
      } catch {
        return null;
      } finally {
        this.loadingCache.delete(filename);
      }
    })();

    this.loadingCache.set(filename, promise);
    return promise;
  }

  /**
   * Finds actual non-silent start/end bounds inside an MP3 AudioBuffer
   * so concatenated Mark Okita voice clips ("KAMEN" + "RIDE" + "DECADE") have ZERO awkward silence gaps!
   */
  private getTrimmedBounds(buffer: AudioBuffer): { start: number; duration: number } {
    const data = buffer.getChannelData(0);
    const sr = buffer.sampleRate;
    const threshold = 0.012;

    let first = 0;
    while (first < data.length && Math.abs(data[first]) < threshold) {
      first++;
    }
    let last = data.length - 1;
    while (last > first && Math.abs(data[last]) < threshold) {
      last--;
    }

    const padStart = Math.max(0, first / sr - 0.015);
    const padEnd = Math.min(buffer.duration, last / sr + 0.04);
    const dur = Math.max(0.08, padEnd - padStart);
    return { start: padStart, duration: dur };
  }

  private async playOneShot(filename: string, gainVal = 1.0, trackInSequence = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const buf = await this.loadBuffer(filename);
    if (!buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const g = ctx.createGain();
    g.gain.value = gainVal;

    src.connect(g);
    g.connect(this.masterGain);

    if (trackInSequence) {
      this.activeSequenceSources.push(src);
      src.onended = () => {
        const idx = this.activeSequenceSources.indexOf(src);
        if (idx >= 0) this.activeSequenceSources.splice(idx, 1);
      };
    }

    src.start(ctx.currentTime);
  }

  private updateBgmDucking(forceDuck = false) {
    if (!this.ctx || !this.bgmGain) return;
    const shouldDuck =
      forceDuck || this.activeSequenceSources.length > 0 || this.quoteSource !== null;
    const baseGain = this.getCurrentBgmTrack().gain;

    if (shouldDuck) {
      if (this.duckRestoreTimer !== null) {
        window.clearTimeout(this.duckRestoreTimer);
        this.duckRestoreTimer = null;
      }
      if (!this.isDucked) {
        this.isDucked = true;
        this.bgmGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.bgmGain.gain.setTargetAtTime(baseGain * 0.28, this.ctx.currentTime, 0.06);
      }
    } else if (this.isDucked) {
      if (this.duckRestoreTimer !== null) {
        window.clearTimeout(this.duckRestoreTimer);
      }
      this.duckRestoreTimer = window.setTimeout(() => {
        this.duckRestoreTimer = null;
        if (this.activeSequenceSources.length > 0 || this.quoteSource !== null) return;
        this.isDucked = false;
        if (this.ctx && this.bgmGain) {
          const targetGain = this.getCurrentBgmTrack().gain;
          this.bgmGain.gain.cancelScheduledValues(this.ctx.currentTime);
          this.bgmGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.24);
        }
      }, 280);
    }
  }

  private flushSequenceWaiters() {
    this.sequenceBusy = false;
    if (this.sequenceIdleWaiters.length === 0) return;
    const list = this.sequenceIdleWaiters.splice(0);
    list.forEach((fn) => fn());
  }

  private flushQuoteWaiters() {
    this.quoteBusy = false;
    if (this.quoteIdleWaiters.length === 0) return;
    const list = this.quoteIdleWaiters.splice(0);
    list.forEach((fn) => fn());
  }

  /** Resolves when the currently playing/loading Tsukasa voice quote finishes playing. */
  public waitForQuoteFinished(maxWaitMs = 12000): Promise<void> {
    if (!this.quoteBusy && this.quoteSource === null) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve();
      };
      const timer = window.setTimeout(done, maxWaitMs);
      this.quoteIdleWaiters.push(done);
    });
  }

  /** Resolves when the active card/henshin audio sequence finishes playing completely. */
  public waitForSequenceFinished(maxWaitMs = 16000): Promise<void> {
    if (!this.sequenceBusy && this.activeSequenceSources.length === 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        resolve();
      };
      const timer = window.setTimeout(done, maxWaitMs);
      this.sequenceIdleWaiters.push(done);
    });
  }

  public isAudioEffectActive(): boolean {
    return (
      this.sequenceBusy ||
      this.activeSequenceSources.length > 0 ||
      this.quoteBusy ||
      this.quoteSource !== null
    );
  }

  public stopActiveSequence() {
    this.sequenceToken++;
    for (const src of this.activeSequenceSources) {
      try {
        src.stop();
      } catch {
        // already ended
      }
    }
    this.activeSequenceSources = [];
    this.flushSequenceWaiters();
    this.updateBgmDucking();
  }

  /**
   * Sample-accurately schedules a chain of genuine TV Decadriver audio clips with tight trimmed transitions.
   * Fires optional `onEnded` right when the final clip finishes (only if not cancelled/interrupted).
   */
  private async playSequence(steps: SequenceStep[], onEnded?: () => void) {
    this.stopActiveSequence();
    const token = this.sequenceToken;
    this.sequenceBusy = true;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      this.flushSequenceWaiters();
      if (onEnded) window.setTimeout(() => { if (token === this.sequenceToken) onEnded(); }, 1800);
      return;
    }

    this.updateBgmDucking(true);

    // Decode all clips in parallel first so scheduling is 100% glitch-free!
    const buffers = await Promise.all(steps.map((s) => this.loadBuffer(s.file)));
    if (token !== this.sequenceToken) return; // cancelled while loading

    let cursor = ctx.currentTime + 0.02;
    let scheduledAny = false;
    let lastScheduledSrc: AudioBufferSourceNode | null = null;

    steps.forEach((step, idx) => {
      const buf = buffers[idx];
      if (!buf) return;
      scheduledAny = true;

      const { start, duration } = this.getTrimmedBounds(buf);
      const overlap = idx === 0 ? 0 : (step.overlap ?? 0.06);
      const startAt = Math.max(ctx.currentTime + 0.01, cursor - overlap);

      const src = ctx.createBufferSource();
      src.buffer = buf;

      const g = ctx.createGain();
      g.gain.value = step.volume ?? 1.0;

      src.connect(g);
      g.connect(this.masterGain!);

      this.activeSequenceSources.push(src);
      lastScheduledSrc = src;

      src.onended = () => {
        const pos = this.activeSequenceSources.indexOf(src);
        if (pos >= 0) this.activeSequenceSources.splice(pos, 1);
        this.updateBgmDucking();
        if (src === lastScheduledSrc && token === this.sequenceToken) {
          this.flushSequenceWaiters();
          onEnded?.();
        }
      };

      // Play trimmed segment for voice clips, full tail for final SFX clip
      const isLast = idx === steps.length - 1;
      if (isLast) {
        src.start(startAt, start);
      } else {
        src.start(startAt, start, duration);
      }

      cursor = startAt + duration;
    });

    if (!scheduledAny) {
      this.flushSequenceWaiters();
      this.updateBgmDucking();
      if (onEnded) window.setTimeout(() => { if (token === this.sequenceToken) onEnded(); }, 1200);
    }
  }

  // ==================== VOLUME / MUTE / ANALYSER ====================

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.02
      );
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.02
      );
    }
    if (m) {
      this.stopTsukasaQuote();
    }
  }

  public setVoiceEnabled(enabled: boolean) {
    this.voiceEnabled = enabled;
  }

  public isBgmPlaying(): boolean {
    return this.bgmPlaying;
  }

  public getFrequencyData(): Uint8Array {
    if (this.analyser) {
      this.analyser.getByteFrequencyData(this.freqData);
    } else {
      this.freqData.fill(0);
    }
    return this.freqData;
  }

  /**
   * Returns normalized [0..1] audio band energies for driving 3D stage lighting,
   * floor rings, particles, and Bloom pulses in real time.
   */
  public getAudioEnergy(): { bass: number; mid: number; high: number; total: number } {
    if (!this.analyser || this.muted) {
      return { bass: 0, mid: 0, high: 0, total: 0 };
    }
    this.analyser.getByteFrequencyData(this.freqData);
    const len = this.freqData.length;
    if (len === 0) return { bass: 0, mid: 0, high: 0, total: 0 };

    let bassSum = 0;
    let midSum = 0;
    let highSum = 0;
    const bassEnd = Math.min(8, len);
    const midEnd = Math.min(26, len);
    const highEnd = Math.min(52, len);

    for (let i = 0; i < bassEnd; i++) bassSum += this.freqData[i];
    for (let i = bassEnd; i < midEnd; i++) midSum += this.freqData[i];
    for (let i = midEnd; i < highEnd; i++) highSum += this.freqData[i];

    const bass = bassSum / (Math.max(1, bassEnd) * 255);
    const mid = midSum / (Math.max(1, midEnd - bassEnd) * 255);
    const high = highSum / (Math.max(1, highEnd - midEnd) * 255);
    const total = bass * 0.5 + mid * 0.35 + high * 0.15;
    return { bass, mid, high, total };
  }

  /**
   * Procedural crisp mechanical twin-lens reflex shutter sound for Tsukasa's camera!
   */
  public playCameraShutter() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime;
    const makeClick = (offset: number, freq: number, dur: number, gainPeak: number) => {
      const sampleCount = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        const env = Math.exp((-i / sampleCount) * 7.5);
        data[i] = (Math.random() * 2 - 1) * env;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      filter.Q.value = 1.6;

      const g = ctx.createGain();
      g.gain.setValueAtTime(gainPeak, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur);

      noise.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain!);
      noise.start(now + offset);
    };

    // Twin-lens leaf shutter: crisp release click + mechanical return snap
    makeClick(0, 2600, 0.045, 0.9);
    makeClick(0.055, 1800, 0.06, 0.72);
  }

  // ==================== REAL TV DECADRIVER MECHANICAL SFX ====================

  public playPowerOn() {
    void this.playOneShot('effect_opening.mp3', 0.9);
  }

  public playEditionSwitch() {
    void this.playOneShot('real_aurora_curtain.wav', 0.85);
  }

  /**
   * 100% TV/CSM accurate belt handle pull-open mechanical slide & latch sound.
   * ZERO standby ringing/dinging sound (faithful to the TV show).
   */
  public playHandleOpen() {
    this.stopActiveSequence();
    void this.playOneShot('real_open_close.wav', 1.0);
  }

  /**
   * 100% TV/CSM accurate belt slam-close & 90° central turret rotation lock sound ("ガチャン!").
   */
  public playHandleClose() {
    void this.playOneShot('real_rotation.mp3', 1.0);
  }

  public playCardHover() {
    void this.playOneShot('effect_touch.mp3', 0.22);
  }

  public playCardDraw() {
    void this.playOneShot('effect_touch.mp3', 0.55);
  }

  public playRideBookerMorph() {
    void this.playOneShot('real_open_close.wav', 0.68);
  }

  public playRideBookerSlash() {
    void this.playOneShot('attack.mp3', 0.92);
  }

  public playRideBookerBlast() {
    void this.playOneShot('effect4.mp3', 0.82);
  }

  /** Real CSM Decadriver card insert & optical barcode scan "ガシャン!" sound */
  public playCardInsert(_barcode: string) {
    void this.playOneShot('real_card_set.wav', 1.0);
  }

  /** Real CSM card eject / cancel sound */
  public playCardEject() {
    this.stopActiveSequence();
    void this.playOneShot('real_card_eject.wav', 0.95);
  }

  /** Kept as a safe no-op for cleanup compatibility (TV Decadriver has NO ding-ding standby loop) */
  public stopStandbyLoop() {
    // Intentionally empty: TV Decadriver stays dramatically silent while waiting to close
  }

  // ==================== REAL TV MARK OKITA CARD SEQUENCES ====================

  private hasSplitPrefix(card: RiderCard): boolean {
    const clips = card.audioClips;
    return Boolean(clips && clips.length > 1 && clips[0].startsWith('real_prefix_'));
  }

  /**
   * 100% TV-accurate card insertion voice prefix:
   * Immediately announces "KAMEN RIDE!" / "FORM RIDE!" / "ATTACK RIDE!" / "FINAL FORM RIDE!" / "FINAL ATTACK RIDE!"
   * when the Rider Card locks into the open slot, and preloads the transformation/attack tail clips.
   * Returns true if the prefix clip was triggered so closeDriver only plays the Rider name + SFX tail.
   */
  public playCardPrefix(card: RiderCard): boolean {
    // Preload all clips for this card immediately so belt-close hits with 0ms delay
    if (card.audioClips && card.audioClips.length > 0) {
      card.audioClips.forEach((f) => {
        void this.loadBuffer(f);
      });
    }

    if (!this.voiceEnabled || !this.hasSplitPrefix(card)) {
      return false;
    }

    void this.playSequence([{ file: card.audioClips[0], overlap: 0, volume: 1.08 }]);
    return true;
  }

  private getCardSequence(card: RiderCard, skipPrefix: boolean): SequenceStep[] {
    // If voice announcer is muted via Mic toggle, play pure TV SFX only
    if (!this.voiceEnabled) {
      if (card.category === 'FINAL_ATTACK_RIDE') {
        return [{ file: 'effect4.mp3', volume: 1.0 }];
      }
      if (card.category === 'ATTACK_RIDE') {
        return [{ file: 'attack.mp3', volume: 1.0 }];
      }
      return [{ file: 'effect_finalform2.mp3', volume: 1.0 }];
    }

    // Use the exact real TV/CSM audioClips array bound to this card!
    const rawClips = card.audioClips && card.audioClips.length > 0
      ? card.audioClips
      : ['real_prefix_kamenride.wav', 'real_kr_decade.wav'];

    const clips = skipPrefix && this.hasSplitPrefix(card) ? rawClips.slice(1) : rawClips;

    return clips.map((file, idx) => {
      const isLast = idx === clips.length - 1;
      const isSecond = idx === 1;
      return {
        file,
        overlap: idx === 0 ? 0 : isSecond ? 0.06 : isLast ? 0.1 : 0.03,
        volume: isLast ? 1.0 : 1.08
      };
    });
  }

  public playTransformation(card: RiderCard, prefixAlreadyPlayed = false, onEnded?: () => void) {
    const seq = this.getCardSequence(card, prefixAlreadyPlayed);
    void this.playSequence(seq, onEnded);
  }

  /**
   * Plays authentic CSM K-Touch tap / Complete Form / Final Form Summon audio clips
   * with automatic BGM ducking and zero-gap sample-accurate scheduling.
   */
  public playKTouchClips(clips: string[]) {
    if (!clips || clips.length === 0) return;
    if (!this.voiceEnabled) {
      void this.playOneShot('effect_touch.mp3', 0.85);
      return;
    }
    const seq: SequenceStep[] = clips.map((file, idx) => ({
      file,
      overlap: idx === 0 ? 0 : 0.08,
      volume: idx === 0 && file === 'effect_touch.mp3' ? 0.85 : 1.08
    }));
    void this.playSequence(seq);
  }

  public prefetchKTouchAudio(files: string[]) {
    const unique = new Set(files);
    unique.forEach((f) => {
      if (this.bufferCache.has(f)) return;
      if (this.ctx) {
        void this.loadBuffer(f);
      } else {
        void this.fetchRawAudio(f, 1, 10000);
      }
    });
  }

  // ==================== REAL TV DECADE BATTLE & EXECUTION BGM ====================

  public getCurrentBgmTrack(): BgmTrack {
    return BGM_TRACKS.find((t) => t.id === this.currentBgmTrackId) ?? BGM_TRACKS[0];
  }

  public getCurrentBgmTrackId(): BgmTrackId {
    return this.currentBgmTrackId;
  }

  public toggleBgm(): { playing: boolean; track: BgmTrack } {
    if (this.bgmPlaying) {
      this.stopBgm();
      return { playing: false, track: this.getCurrentBgmTrack() };
    }
    this.startBgm(this.currentBgmTrackId);
    return { playing: true, track: this.getCurrentBgmTrack() };
  }

  /**
   * Cycles CSM-style through all Battle & Execution tracks:
   * OFF -> ディケイド (战斗曲) -> Ride the Wind (处刑曲) -> Parallel World (平行世界) -> OFF
   */
  public cycleBgmTrack(): { playing: boolean; track: BgmTrack } {
    if (!this.bgmPlaying) {
      const first = BGM_TRACKS[0];
      this.startBgm(first.id);
      return { playing: true, track: first };
    }
    const idx = BGM_TRACKS.findIndex((t) => t.id === this.currentBgmTrackId);
    if (idx < BGM_TRACKS.length - 1) {
      const next = BGM_TRACKS[idx + 1];
      this.startBgm(next.id);
      return { playing: true, track: next };
    }
    this.stopBgm();
    return { playing: false, track: this.getCurrentBgmTrack() };
  }

  public selectBgmTrack(trackId: BgmTrackId): { playing: boolean; track: BgmTrack } {
    if (this.bgmPlaying && this.currentBgmTrackId === trackId) {
      this.stopBgm();
      return { playing: false, track: this.getCurrentBgmTrack() };
    }
    this.startBgm(trackId);
    return { playing: true, track: this.getCurrentBgmTrack() };
  }

  public startBgm(trackId?: BgmTrackId): Promise<void> {
    if (trackId) {
      this.currentBgmTrackId = trackId;
    }
    const track = this.getCurrentBgmTrack();

    this.stopBgm();
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmGain) return Promise.resolve();

    this.bgmPlaying = true;
    const myBgmToken = ++this.bgmToken;
    const initialGain = this.isDucked ? track.gain * 0.28 : track.gain;
    this.bgmGain.gain.setTargetAtTime(initialGain, ctx.currentTime, 0.04);

    return this.loadBuffer(track.file).then((buf) => {
      if (!buf || !this.bgmPlaying || myBgmToken !== this.bgmToken || !this.ctx || !this.bgmGain) {
        return;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(this.bgmGain);
      src.start(this.ctx.currentTime);
      this.bgmSource = src;
    });
  }

  public stopBgm() {
    this.bgmPlaying = false;
    this.bgmToken++;
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
      } catch {
        // ignore
      }
      this.bgmSource = null;
    }
  }

  // ==================== REAL MASAHIRO INOUE (TSUKASA) CSM/TV QUOTES ====================

  public stopTsukasaQuote() {
    this.quoteToken++;
    if (this.quoteSource) {
      try {
        this.quoteSource.stop();
      } catch {
        // ignore
      }
      this.quoteSource = null;
    }
    this.flushQuoteWaiters();
    this.updateBgmDucking();
  }

  public playTsukasaQuoteByIndex(targetIndex: number): TsukasaQuote & { index: number; total: number } {
    const idx = ((targetIndex % TSUKASA_QUOTES.length) + TSUKASA_QUOTES.length) % TSUKASA_QUOTES.length;
    const quote = TSUKASA_QUOTES[idx];

    this.stopTsukasaQuote();
    const myQuoteToken = this.quoteToken;

    const ctx = this.ensureContext();
    if (ctx && this.masterGain) {
      this.quoteBusy = true;
      this.updateBgmDucking(true);
      // Preload next quote in the background so rapid cycling feels instant
      const nextQuote = TSUKASA_QUOTES[(idx + 1) % TSUKASA_QUOTES.length];
      void this.loadBuffer(nextQuote.file);

      void this.loadBuffer(quote.file).then((buf) => {
        if (!buf || myQuoteToken !== this.quoteToken || !this.ctx || !this.masterGain) {
          if (myQuoteToken === this.quoteToken) this.flushQuoteWaiters();
          this.updateBgmDucking();
          return;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;

        const g = this.ctx.createGain();
        g.gain.value = 1.15;
        src.connect(g);
        g.connect(this.masterGain);

        src.onended = () => {
          if (this.quoteSource === src) {
            this.quoteSource = null;
          }
          if (myQuoteToken === this.quoteToken) {
            this.flushQuoteWaiters();
          }
          this.updateBgmDucking();
        };

        src.start(this.ctx.currentTime);
        this.quoteSource = src;
        this.updateBgmDucking(true);
      });
    }

    return { ...quote, index: idx + 1, total: TSUKASA_QUOTES.length };
  }

  public playTsukasaQuote(): TsukasaQuote & { index: number; total: number } {
    const idx = this.quoteIndex % TSUKASA_QUOTES.length;
    this.quoteIndex++;
    return this.playTsukasaQuoteByIndex(idx);
  }

  public dispose() {
    if (this.duckRestoreTimer !== null) {
      window.clearTimeout(this.duckRestoreTimer);
      this.duckRestoreTimer = null;
    }
    this.stopStandbyLoop();
    this.stopActiveSequence();
    this.stopTsukasaQuote();
    this.stopBgm();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const soundEngine = new DecadeSoundEngine();
