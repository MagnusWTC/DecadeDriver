import { RiderCard } from '../types/rider';
import { TSUKASA_QUOTES, TsukasaQuote } from '../data/cards';

interface SequenceStep {
  file: string;
  /** Overlap seconds with the previous clip (positive = tighter transition, trims MP3 padding) */
  overlap?: number;
  volume?: number;
}

const SOUND_BASE = `${import.meta.env.BASE_URL}sounds/`;

const PRELOAD_FILES = [
  'real_open_close.wav',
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
  'effect2.mp3',
  'effect4.mp3',
  'ring.mp3',
  'attack.mp3',
  'effect_finalform2.mp3',
  'tsukasa_01_toorisugari.mp3',
  'tsukasa_02_magenta.mp3',
  'tsukasa_03_kusuguttai.mp3'
];

class DecadeSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(64));

  private bufferCache = new Map<string, AudioBuffer>();
  private loadingCache = new Map<string, Promise<AudioBuffer | null>>();

  private activeSequenceSources: AudioBufferSourceNode[] = [];
  private standbySource: AudioBufferSourceNode | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private quoteSource: AudioBufferSourceNode | null = null;
  private sequenceToken = 0;
  private quoteToken = 0;

  private volume = 0.85;
  private muted = false;
  private voiceEnabled = true;
  private bgmPlaying = false;
  private preloaded = false;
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
      this.bgmGain.gain.value = 0.4;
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

    if (!this.preloaded) {
      this.preloaded = true;
      PRELOAD_FILES.forEach((f) => {
        void this.loadBuffer(f);
      });
    }

    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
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
        const res = await fetch(`${SOUND_BASE}${filename}`);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arr);
        this.bufferCache.set(filename, decoded);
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
  }

  /**
   * Sample-accurately schedules a chain of genuine TV Decadriver audio clips with tight trimmed transitions.
   */
  private async playSequence(steps: SequenceStep[]) {
    this.stopActiveSequence();
    const token = this.sequenceToken;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    // Decode all clips in parallel first so scheduling is 100% glitch-free!
    const buffers = await Promise.all(steps.map((s) => this.loadBuffer(s.file)));
    if (token !== this.sequenceToken) return; // cancelled while loading

    let cursor = ctx.currentTime + 0.02;

    steps.forEach((step, idx) => {
      const buf = buffers[idx];
      if (!buf) return;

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
      src.onended = () => {
        const pos = this.activeSequenceSources.indexOf(src);
        if (pos >= 0) this.activeSequenceSources.splice(pos, 1);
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

  // ==================== REAL TV DECADRIVER MECHANICAL SFX ====================

  public playPowerOn() {
    void this.playOneShot('effect_opening.mp3', 0.9);
  }

  public playEditionSwitch() {
    void this.playOneShot('real_aurora_curtain.wav', 0.85);
  }

  /** Real CSM belt handle pull open sound */
  public playHandleOpen() {
    this.stopActiveSequence();
    void this.playOneShot('real_open_close.wav', 0.95);
  }

  /** Real CSM belt slam close mechanical sound */
  public playHandleClose() {
    void this.playOneShot('effect2.mp3', 0.9);
  }

  public playCardHover() {
    void this.playOneShot('effect_touch.mp3', 0.25);
  }

  public playCardDraw() {
    void this.playOneShot('effect_touch.mp3', 0.6);
  }

  /** Real CSM Decadriver card insert "ガシャン!" sound */
  public playCardInsert(_barcode: string) {
    void this.playOneShot('real_card_set.wav', 1.0);
  }

  /** Real CSM card eject / de-transform sound */
  public playCardEject() {
    this.stopStandbyLoop();
    this.stopActiveSequence();
    void this.playOneShot('real_card_eject.wav', 0.9);
  }

  // ==================== REAL TV STANDBY LOOP (ring.mp3) ====================

  public startStandbyLoop() {
    this.stopStandbyLoop();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const myToken = ++this.sequenceToken;

    void this.loadBuffer('ring.mp3').then((buf) => {
      if (!buf || myToken !== this.sequenceToken) return;
      this.stopStandbyLoop();

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;

      const g = ctx.createGain();
      g.gain.value = 0.72;
      src.connect(g);
      g.connect(this.masterGain!);

      src.start(ctx.currentTime);
      this.standbySource = src;
    });
  }

  public stopStandbyLoop() {
    if (this.standbySource) {
      try {
        this.standbySource.stop();
      } catch {
        // ignore
      }
      this.standbySource = null;
    }
  }

  // ==================== REAL TV MARK OKITA CARD SEQUENCES ====================

  private getCardSequence(card: RiderCard): SequenceStep[] {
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

    // Use the exact real TV/DX audioClips array bound to this card!
    const clips = card.audioClips && card.audioClips.length > 0
      ? card.audioClips
      : ['effect_kamen.mp3', 'effect_raido.mp3', 'effect_decade.mp3', 'effect_finalform2.mp3'];

    return clips.map((file, idx) => {
      const isLast = idx === clips.length - 1;
      const isSecond = idx === 1;
      return {
        file,
        overlap: idx === 0 ? 0 : isSecond ? 0.08 : isLast ? 0.12 : 0.03,
        volume: isLast ? 0.98 : 1.08
      };
    });
  }

  public playTransformation(card: RiderCard) {
    this.stopStandbyLoop();
    const seq = this.getCardSequence(card);
    void this.playSequence(seq);
  }

  // ==================== REAL TV DECADE BGM (decade_bgm.mp3) ====================

  public toggleBgm(): boolean {
    if (this.bgmPlaying) {
      this.stopBgm();
      return false;
    }
    this.startBgm();
    return true;
  }

  public startBgm() {
    this.stopBgm();
    const ctx = this.ensureContext();
    if (!ctx || !this.bgmGain) return;

    this.bgmPlaying = true;
    void this.loadBuffer('decade_bgm.mp3').then((buf) => {
      if (!buf || !this.bgmPlaying) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.connect(this.bgmGain!);
      src.start(ctx.currentTime);
      this.bgmSource = src;
    });
  }

  public stopBgm() {
    this.bgmPlaying = false;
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
  }

  public playTsukasaQuote(): TsukasaQuote & { index: number; total: number } {
    const idx = this.quoteIndex % TSUKASA_QUOTES.length;
    const quote = TSUKASA_QUOTES[idx];
    this.quoteIndex++;

    this.stopTsukasaQuote();
    const myQuoteToken = this.quoteToken;

    const ctx = this.ensureContext();
    if (ctx && this.masterGain) {
      // Preload next quote in the background so rapid cycling feels instant
      const nextQuote = TSUKASA_QUOTES[(idx + 1) % TSUKASA_QUOTES.length];
      void this.loadBuffer(nextQuote.file);

      void this.loadBuffer(quote.file).then((buf) => {
        if (!buf || myQuoteToken !== this.quoteToken || !this.ctx || !this.masterGain) return;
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
        };

        src.start(this.ctx.currentTime);
        this.quoteSource = src;
      });
    }

    return { ...quote, index: idx + 1, total: TSUKASA_QUOTES.length };
  }

  public dispose() {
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
