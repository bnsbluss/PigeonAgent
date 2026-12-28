export type PigeonCooVariant = 'classic' | 'soft' | 'courtship' | 'grunt';

export interface PigeonCooSyllable {
  offsetSec: number;
  durationSec: number;
  fStartHz: number;
  fMidHz: number;
  fEndHz: number;
  trillHz: number;
  trillFmDepthHz: number;
  trillAmDepth: number;
  gainScale: number;
  breathLevel: number;
}

/**
 * Pure bioacoustic cadence builder for real Rock Pigeon (Columba livia) vocalizations.
 * Real feral pigeons vocalize with their beak closed using an inflated esophageal crop
 * (240–420 Hz fundamental) and a distinctive 28–40 Hz syringeal throat-trill ("coo-rroo-c'too-coo").
 */
export function buildPigeonCooPhrase(
  variant: PigeonCooVariant,
  pitchScale: number = 1.0,
): PigeonCooSyllable[] {
  const p = Math.max(0.82, Math.min(1.18, pitchScale));
  if (variant === 'soft') {
    return [
      {
        offsetSec: 0,
        durationSec: 0.165,
        fStartHz: 292 * p,
        fMidHz: 334 * p,
        fEndHz: 306 * p,
        trillHz: 25,
        trillFmDepthHz: 7.5,
        trillAmDepth: 0.15,
        gainScale: 0.78,
        breathLevel: 0.22,
      },
      {
        offsetSec: 0.185,
        durationSec: 0.3,
        fStartHz: 324 * p,
        fMidHz: 356 * p,
        fEndHz: 274 * p,
        trillHz: 34,
        trillFmDepthHz: 15,
        trillAmDepth: 0.38,
        gainScale: 0.96,
        breathLevel: 0.26,
      },
    ];
  }

  if (variant === 'courtship') {
    return [
      {
        offsetSec: 0,
        durationSec: 0.15,
        fStartHz: 288 * p,
        fMidHz: 338 * p,
        fEndHz: 314 * p,
        trillHz: 25,
        trillFmDepthHz: 8,
        trillAmDepth: 0.16,
        gainScale: 0.84,
        breathLevel: 0.2,
      },
      {
        offsetSec: 0.165,
        durationSec: 0.25,
        fStartHz: 338 * p,
        fMidHz: 392 * p,
        fEndHz: 318 * p,
        trillHz: 36,
        trillFmDepthHz: 18,
        trillAmDepth: 0.46,
        gainScale: 1.0,
        breathLevel: 0.3,
      },
      {
        offsetSec: 0.435,
        durationSec: 0.12,
        fStartHz: 326 * p,
        fMidHz: 396 * p,
        fEndHz: 354 * p,
        trillHz: 31,
        trillFmDepthHz: 11,
        trillAmDepth: 0.22,
        gainScale: 0.9,
        breathLevel: 0.24,
      },
      {
        offsetSec: 0.575,
        durationSec: 0.22,
        fStartHz: 344 * p,
        fMidHz: 376 * p,
        fEndHz: 300 * p,
        trillHz: 35,
        trillFmDepthHz: 16,
        trillAmDepth: 0.42,
        gainScale: 0.96,
        breathLevel: 0.26,
      },
      {
        offsetSec: 0.815,
        durationSec: 0.38,
        fStartHz: 330 * p,
        fMidHz: 294 * p,
        fEndHz: 248 * p,
        trillHz: 27,
        trillFmDepthHz: 11,
        trillAmDepth: 0.28,
        gainScale: 0.94,
        breathLevel: 0.22,
      },
    ];
  }

  if (variant === 'grunt') {
    return [
      {
        offsetSec: 0,
        durationSec: 0.145,
        fStartHz: 256 * p,
        fMidHz: 306 * p,
        fEndHz: 224 * p,
        trillHz: 40,
        trillFmDepthHz: 20,
        trillAmDepth: 0.48,
        gainScale: 1.0,
        breathLevel: 0.36,
      },
      {
        offsetSec: 0.16,
        durationSec: 0.11,
        fStartHz: 278 * p,
        fMidHz: 234 * p,
        fEndHz: 196 * p,
        trillHz: 32,
        trillFmDepthHz: 12,
        trillAmDepth: 0.28,
        gainScale: 0.78,
        breathLevel: 0.3,
      },
    ];
  }

  // 'classic': iconic 4-syllable urban Rock Pigeon "coo-rroo-c'too-cooo"
  return [
    {
      offsetSec: 0,
      durationSec: 0.16,
      fStartHz: 296 * p,
      fMidHz: 344 * p,
      fEndHz: 320 * p,
      trillHz: 25,
      trillFmDepthHz: 7.5,
      trillAmDepth: 0.15,
      gainScale: 0.82,
      breathLevel: 0.2,
    },
    {
      offsetSec: 0.175,
      durationSec: 0.25,
      fStartHz: 338 * p,
      fMidHz: 382 * p,
      fEndHz: 314 * p,
      trillHz: 35,
      trillFmDepthHz: 17,
      trillAmDepth: 0.44,
      gainScale: 1.0,
      breathLevel: 0.28,
    },
    {
      offsetSec: 0.445,
      durationSec: 0.115,
      fStartHz: 318 * p,
      fMidHz: 392 * p,
      fEndHz: 354 * p,
      trillHz: 32,
      trillFmDepthHz: 11,
      trillAmDepth: 0.22,
      gainScale: 0.86,
      breathLevel: 0.24,
    },
    {
      offsetSec: 0.58,
      durationSec: 0.34,
      fStartHz: 354 * p,
      fMidHz: 316 * p,
      fEndHz: 262 * p,
      trillHz: 29,
      trillFmDepthHz: 12,
      trillAmDepth: 0.27,
      gainScale: 0.94,
      breathLevel: 0.22,
    },
  ];
}

/**
 * Procedural Web Audio synthesizer for Pigeon Agents.
 * Optimized for Android Chrome, Android WebView (Capacitor/Cordova), iOS Safari,
 * and Desktop browsers with synchronous gesture unlocking and a dynamic master
 * loudness compressor so SFX are crisp and loud on phone speakers.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private masterVolume = 0.92;
  private sfxVolume = 0.95;
  private ambientVolume = 0.78;
  private userActivated = false;
  private unlockedSilentPlayed = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlockOnGesture = () => {
        this.userActivated = true;
        this.forceUnlockNow();
      };

      // Android WebView & mobile Safari require AudioContext creation/resume
      // synchronously inside touchstart/touchend/pointerdown/click/keydown.
      window.addEventListener('touchstart', unlockOnGesture, { passive: true, capture: true });
      window.addEventListener('touchend', unlockOnGesture, { passive: true, capture: true });
      window.addEventListener('pointerdown', unlockOnGesture, { passive: true, capture: true });
      window.addEventListener('click', unlockOnGesture, { passive: true, capture: true });
      window.addEventListener('keydown', unlockOnGesture, { passive: true, capture: true });

      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && this.ctx && this.ctx.state === 'suspended' && !this.muted) {
          this.ctx.resume().catch(() => {});
        }
      });
    }
  }

  private forceUnlockNow(): void {
    if (typeof window === 'undefined') return;
    const ctx = this.ensureContext(true);
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    // Play a 1-sample silent buffer once to guarantee hardware audio unlock on Android WebView
    if (!this.unlockedSilentPlayed) {
      try {
        const silent = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = silent;
        src.connect(ctx.destination);
        src.start(0);
        this.unlockedSilentPlayed = true;
      } catch {
        // Ignore if context is still transitioning
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.syncMasterGain();
  }

  public setVolumes(master: number, sfx: number, ambient: number): void {
    this.masterVolume = Math.max(0, Math.min(1, master));
    this.sfxVolume = Math.max(0, Math.min(1, sfx));
    this.ambientVolume = Math.max(0, Math.min(1, ambient));
    this.syncMasterGain();
  }

  private syncMasterGain(): void {
    if (!this.masterGain || !this.ctx) return;
    // Strong clean loudness boost routed through DynamicsCompressor for mobile speakers
    const target = this.muted ? 0 : Math.max(0, this.masterVolume * 2.15);
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
  }

  private sfxGain(base: number): number {
    return Math.max(0.001, base * this.sfxVolume);
  }

  private ambGain(base: number): number {
    return Math.max(0.001, base * this.ambientVolume);
  }

  private getOutputNode(ctx: AudioContext): AudioNode {
    return this.masterGain ?? ctx.destination;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.syncMasterGain();
    return this.muted;
  }

  public unlock(): void {
    this.userActivated = true;
    this.forceUnlockNow();
  }

  private ensureContext(allowWhenMuted: boolean = false): AudioContext | null {
    if (
      (!allowWhenMuted && (this.muted || this.masterVolume <= 0.005)) ||
      !this.userActivated ||
      typeof window === 'undefined'
    ) {
      return null;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        this.ctx = new AudioCtx();

        // Build master loudness bus with soft limiter compressor so Android speakers stay punchy & crisp
        this.masterGain = this.ctx.createGain();
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.setValueAtTime(-12, this.ctx.currentTime);
        this.compressor.knee.setValueAtTime(16, this.ctx.currentTime);
        this.compressor.ratio.setValueAtTime(4.5, this.ctx.currentTime);
        this.compressor.attack.setValueAtTime(0.003, this.ctx.currentTime);
        this.compressor.release.setValueAtTime(0.14, this.ctx.currentTime);

        this.masterGain.connect(this.compressor);
        this.compressor.connect(this.ctx.destination);
        this.syncMasterGain();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.noiseBuffer && this.ctx) {
      const length = Math.floor(this.ctx.sampleRate * 0.95);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    if (!this.pinkNoiseBuffer && this.ctx) {
      // Paul Kellet pink-noise approximation for warm organic breath & feathered wing acoustics
      const length = Math.floor(this.ctx.sampleRate * 1.1);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.153852;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.14;
        b6 = white * 0.115926;
      }
      this.pinkNoiseBuffer = buffer;
    }
    return this.ctx;
  }

  /**
   * Bioacoustic Rock Pigeon vocal-tract synthesizer:
   * Combines multi-harmonic syrinx oscillators + pink-noise breath turbulence + dual FM/AM
   * throat-trill routed through an inflated esophageal crop formant (~400 Hz) & oral cavity
   * formant (~980 Hz) with a closed-beak warmth lowpass filter.
   */
  private synthesizePigeonPhrase(
    ctx: AudioContext,
    out: AudioNode,
    startTime: number,
    syllables: PigeonCooSyllable[],
    peakGain: number,
    formantScale: number = 1.0,
  ): void {
    const tractIn = ctx.createGain();
    tractIn.gain.value = 1.0;

    // Formant 1: Hollow inflated crop cavity (tembolok merpati)
    const cropFormant = ctx.createBiquadFilter();
    cropFormant.type = 'bandpass';
    cropFormant.frequency.setValueAtTime(410 * formantScale, startTime);
    cropFormant.Q.value = 2.05;
    const cropGain = ctx.createGain();
    cropGain.gain.value = 1.18;

    // Formant 2: Upper throat & closed-beak nasal resonance
    const oralFormant = ctx.createBiquadFilter();
    oralFormant.type = 'bandpass';
    oralFormant.frequency.setValueAtTime(990 * formantScale, startTime);
    oralFormant.Q.value = 2.75;
    const oralGain = ctx.createGain();
    oralGain.gain.value = 0.28;

    // Warm lowpass to eliminate any metallic/electronic overtones
    const warmthLp = ctx.createBiquadFilter();
    warmthLp.type = 'lowpass';
    warmthLp.frequency.setValueAtTime(1640, startTime);
    warmthLp.Q.value = 0.68;

    tractIn.connect(cropFormant);
    cropFormant.connect(cropGain);
    cropGain.connect(warmthLp);

    tractIn.connect(oralFormant);
    oralFormant.connect(oralGain);
    oralGain.connect(warmthLp);

    warmthLp.connect(out);

    for (const syl of syllables) {
      const t0 = startTime + syl.offsetSec;
      const dur = Math.max(0.06, syl.durationSec);
      const tMid = t0 + dur * 0.44;
      const tEnd = t0 + dur;
      const stopAt = tEnd + 0.03;

      // Primary syrinx fundamental
      const f0 = ctx.createOscillator();
      f0.type = 'sine';
      f0.frequency.setValueAtTime(syl.fStartHz, t0);
      f0.frequency.exponentialRampToValueAtTime(Math.max(90, syl.fMidHz), tMid);
      f0.frequency.exponentialRampToValueAtTime(Math.max(85, syl.fEndHz), tEnd);

      // Warm 2nd harmonic (soft membrane timbre)
      const h2 = ctx.createOscillator();
      h2.type = 'triangle';
      h2.frequency.setValueAtTime(syl.fStartHz * 2, t0);
      h2.frequency.exponentialRampToValueAtTime(Math.max(180, syl.fMidHz * 2), tMid);
      h2.frequency.exponentialRampToValueAtTime(Math.max(170, syl.fEndHz * 2), tEnd);
      const h2Gain = ctx.createGain();
      h2Gain.gain.value = 0.34;

      // Deep chest sub-body resonance (gives authentic hollow pigeon weight)
      const sub = ctx.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(syl.fStartHz * 0.5, t0);
      sub.frequency.exponentialRampToValueAtTime(Math.max(60, syl.fEndHz * 0.5), tEnd);
      const subGain = ctx.createGain();
      subGain.gain.value = 0.14;

      // Syllable mix node before rolled AM throat-trill
      const voiceMix = ctx.createGain();
      voiceMix.gain.value = 1.0;

      // Dual FM + AM syringeal throat-trill ("krrrr-ooo")
      const trillLfo = ctx.createOscillator();
      trillLfo.type = 'sine';
      trillLfo.frequency.setValueAtTime(syl.trillHz, t0);

      const fmGain = ctx.createGain();
      fmGain.gain.setValueAtTime(syl.trillFmDepthHz, t0);
      trillLfo.connect(fmGain);
      fmGain.connect(f0.frequency);

      const fm2Gain = ctx.createGain();
      fm2Gain.gain.setValueAtTime(syl.trillFmDepthHz * 1.8, t0);
      trillLfo.connect(fm2Gain);
      fm2Gain.connect(h2.frequency);

      const amCarrier = ctx.createGain();
      const amDepth = Math.max(0, Math.min(0.6, syl.trillAmDepth));
      amCarrier.gain.setValueAtTime(1.0 - amDepth * 0.5, t0);
      const amDepthGain = ctx.createGain();
      amDepthGain.gain.setValueAtTime(amDepth * 0.5, t0);
      trillLfo.connect(amDepthGain);
      amDepthGain.connect(amCarrier.gain);

      // Organic lung-exhale amplitude envelope
      const env = ctx.createGain();
      const sylPeak = Math.max(0.002, peakGain * syl.gainScale);
      const attack = Math.min(0.042, dur * 0.25);
      const releaseStart = t0 + dur * 0.7;
      env.gain.setValueAtTime(0.0008, t0);
      env.gain.linearRampToValueAtTime(sylPeak, t0 + attack);
      env.gain.setValueAtTime(sylPeak * 0.94, releaseStart);
      env.gain.exponentialRampToValueAtTime(0.0008, tEnd);

      f0.connect(voiceMix);
      h2.connect(h2Gain);
      h2Gain.connect(voiceMix);
      sub.connect(subGain);
      subGain.connect(voiceMix);

      // Breathy syrinx air stream (pink noise filtered to pigeon throat hiss)
      if (this.pinkNoiseBuffer && syl.breathLevel > 0.01) {
        const breath = ctx.createBufferSource();
        breath.buffer = this.pinkNoiseBuffer;
        const breathBp = ctx.createBiquadFilter();
        breathBp.type = 'bandpass';
        breathBp.frequency.setValueAtTime(syl.fMidHz * 2.35, t0);
        breathBp.Q.value = 1.65;
        const breathGain = ctx.createGain();
        breathGain.gain.value = syl.breathLevel * 0.42;
        breath.connect(breathBp);
        breathBp.connect(breathGain);
        breathGain.connect(voiceMix);
        breath.start(t0, Math.random() * 0.35);
        breath.stop(stopAt);
      }

      voiceMix.connect(amCarrier);
      amCarrier.connect(env);
      env.connect(tractIn);

      f0.start(t0);
      h2.start(t0);
      sub.start(t0);
      trillLfo.start(t0);
      f0.stop(stopAt);
      h2.stop(stopAt);
      sub.stop(stopAt);
      trillLfo.stop(stopAt);
    }
  }

  public playAudioTest(): void {
    this.userActivated = true;
    this.forceUnlockNow();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const phrase = buildPigeonCooPhrase('classic', 1.0);
    this.synthesizePigeonPhrase(ctx, out, ctx.currentTime + 0.02, phrase, this.sfxGain(0.55), 1.0);
  }

  public playPistolShot(distanceFactor: number = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const out = this.getOutputNode(ctx);

    const now = ctx.currentTime;
    const vol = this.sfxGain(Math.max(0.18, Math.min(0.88, 0.76 * distanceFactor)));
    const pitchJitter = 0.92 + Math.random() * 0.16;

    // Punchy gunshot crack (wide bandpass + crisp upper transient)
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650 * pitchJitter, now);
    bp.frequency.exponentialRampToValueAtTime(340, now + 0.15);
    bp.Q.value = 0.55;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(vol, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

    noise.connect(bp);
    bp.connect(noiseGain);
    noiseGain.connect(out);
    noise.start(now);
    noise.stop(now + 0.22);

    // Deep chest thump so it cuts cleanly through small phone speakers
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220 * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.12);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(vol * 0.85, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playWeaponShot(
    weapon: 'sniper' | 'ak47' | 'mp7' | 'uzi' | 'bomb',
    distanceFactor: number = 1.0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const pitchJitter = 0.94 + Math.random() * 0.12;

    if (weapon === 'bomb') {
      // Tactical throw whoosh + beep
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(520, now);
      bp.frequency.exponentialRampToValueAtTime(1400, now + 0.16);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(this.sfxGain(0.36), now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(out);
      noise.start(now);
      noise.stop(now + 0.2);

      const beep = ctx.createOscillator();
      beep.type = 'sine';
      beep.frequency.setValueAtTime(1480, now + 0.04);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(this.sfxGain(0.24), now + 0.04);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      beep.connect(bg);
      bg.connect(out);
      beep.start(now + 0.04);
      beep.stop(now + 0.14);
      return;
    }

    const cfg =
      weapon === 'sniper'
        ? { vol: 0.94, bpStart: 1200, bpEnd: 180, dur: 0.38, thumpStart: 180, thumpEnd: 38 }
        : weapon === 'ak47'
          ? { vol: 0.78, bpStart: 1550, bpEnd: 320, dur: 0.2, thumpStart: 210, thumpEnd: 54 }
          : weapon === 'mp7'
            ? { vol: 0.58, bpStart: 2200, bpEnd: 560, dur: 0.12, thumpStart: 260, thumpEnd: 88 }
            : { vol: 0.54, bpStart: 2600, bpEnd: 680, dur: 0.095, thumpStart: 310, thumpEnd: 105 };

    const vol = this.sfxGain(Math.max(0.16, Math.min(0.95, cfg.vol * distanceFactor)));

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(cfg.bpStart * pitchJitter, now);
    bp.frequency.exponentialRampToValueAtTime(cfg.bpEnd, now + cfg.dur * 0.78);
    bp.Q.value = weapon === 'sniper' ? 0.45 : 0.65;

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + cfg.dur);

    noise.connect(bp);
    bp.connect(ng);
    ng.connect(out);
    noise.start(now);
    noise.stop(now + cfg.dur + 0.02);

    const osc = ctx.createOscillator();
    osc.type = weapon === 'sniper' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(cfg.thumpStart * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(cfg.thumpEnd, now + cfg.dur * 0.65);

    const og = ctx.createGain();
    og.gain.setValueAtTime(vol * (weapon === 'sniper' ? 0.92 : 0.72), now);
    og.gain.exponentialRampToValueAtTime(0.001, now + cfg.dur * 0.7);
    osc.connect(og);
    og.connect(out);
    osc.start(now);
    osc.stop(now + cfg.dur * 0.72);
  }

  public playBombExplosion(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Deep sub-bass boom
    const sub = ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.55);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(80, now + 0.58);

    const sg = ctx.createGain();
    sg.gain.setValueAtTime(this.sfxGain(0.95), now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    sub.connect(lp);
    lp.connect(sg);
    sg.connect(out);
    sub.start(now);
    sub.stop(now + 0.65);

    // Wide explosive blast roar
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const nLp = ctx.createBiquadFilter();
    nLp.type = 'lowpass';
    nLp.frequency.setValueAtTime(1600, now);
    nLp.frequency.exponentialRampToValueAtTime(190, now + 0.65);

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(this.sfxGain(0.92), now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    noise.connect(nLp);
    nLp.connect(ng);
    ng.connect(out);
    noise.start(now);
    noise.stop(now + 0.75);
  }

  public playEmptyClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1150, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.032);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfxGain(0.22), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  public playReload(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const clicks = [0, 0.28, 0.56, 0.92];
    const freqs = [640, 760, 860, 1120];
    for (let i = 0; i < clicks.length; i++) {
      const t = now + clicks[i];
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqs[i], t);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.55, t + 0.055);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(this.sfxGain(0.28), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.07);
    }
  }

  public playHitmarker(isKill: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isKill ? 1620 : 1280, now);
    osc.frequency.exponentialRampToValueAtTime(isKill ? 900 : 740, now + 0.075);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfxGain(isKill ? 0.42 : 0.3), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.095);

    if (isKill) {
      const chime = ctx.createOscillator();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(523.25, now + 0.05);
      chime.frequency.setValueAtTime(783.99, now + 0.12);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(this.sfxGain(0.3), now + 0.05);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      chime.connect(cg);
      cg.connect(out);
      chime.start(now + 0.05);
      chime.stop(now + 0.29);
    }
  }

  public playPigeonCoo(volume: number = 0.2, variant?: PigeonCooVariant): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const chosen: PigeonCooVariant = variant ?? (Math.random() < 0.58 ? 'soft' : 'classic');
    const pitchScale = 0.91 + Math.random() * 0.18;
    const phrase = buildPigeonCooPhrase(chosen, pitchScale);
    const peak = this.ambGain(Math.max(0.08, volume) * 2.25);
    this.synthesizePigeonPhrase(ctx, out, now, phrase, peak, 0.95 + Math.random() * 0.1);
  }

  public playWingFlap(volume: number = 0.28, withTakeoffClap: boolean = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const featherBuf = this.pinkNoiseBuffer ?? this.noiseBuffer;

    // Warm feathered air-displacement "whup" (downstroke)
    const down = ctx.createBufferSource();
    down.buffer = featherBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(220 + Math.random() * 40, now);
    bp.frequency.exponentialRampToValueAtTime(510 + Math.random() * 80, now + 0.055);
    bp.frequency.exponentialRampToValueAtTime(175, now + 0.16);
    bp.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(this.sfxGain(volume * 2.1), now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.175);

    down.connect(bp);
    bp.connect(gain);
    gain.connect(out);
    down.start(now, Math.random() * 0.25);
    down.stop(now + 0.19);

    // Authentic Rock Pigeon wing-tip clap transient (characteristic crisp city-pigeon takeoff snap!)
    if (withTakeoffClap || Math.random() < 0.38) {
      const clapT = now + 0.032;
      const clapNoise = ctx.createBufferSource();
      clapNoise.buffer = this.noiseBuffer;
      const clapBp = ctx.createBiquadFilter();
      clapBp.type = 'bandpass';
      clapBp.frequency.setValueAtTime(1260 + Math.random() * 280, clapT);
      clapBp.Q.value = 1.8;
      const clapGain = ctx.createGain();
      clapGain.gain.setValueAtTime(0.001, clapT);
      clapGain.gain.linearRampToValueAtTime(this.sfxGain(volume * 1.15), clapT + 0.004);
      clapGain.gain.exponentialRampToValueAtTime(0.001, clapT + 0.026);
      clapNoise.connect(clapBp);
      clapBp.connect(clapGain);
      clapGain.connect(out);
      clapNoise.start(clapT);
      clapNoise.stop(clapT + 0.032);
    }
  }

  public playDodgeRoll(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340, now);
    filter.frequency.exponentialRampToValueAtTime(1060, now + 0.12);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.28);
    filter.Q.value = 0.9;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(this.sfxGain(0.45), now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);
    noise.stop(now + 0.32);
  }

  public playCoverSnap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.085);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfxGain(0.32), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.105);
  }

  public playEatCrumbHeal(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(this.sfxGain(0.32), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.19);
    });
  }

  public playPeck(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    // Dry keratin beak tap (woody short resonant knock + crisp impulse)
    const tap = ctx.createOscillator();
    tap.type = 'triangle';
    tap.frequency.setValueAtTime(1120 + Math.random() * 180, now);
    tap.frequency.exponentialRampToValueAtTime(310, now + 0.018);
    const tapGain = ctx.createGain();
    tapGain.gain.setValueAtTime(this.sfxGain(0.24), now);
    tapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.024);
    tap.connect(tapGain);
    tapGain.connect(out);
    tap.start(now);
    tap.stop(now + 0.028);

    if (this.noiseBuffer) {
      const click = ctx.createBufferSource();
      click.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2200 + Math.random() * 450, now);
      bp.Q.value = 2.4;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(this.sfxGain(0.18), now);
      cg.gain.exponentialRampToValueAtTime(0.001, now + 0.015);
      click.connect(bp);
      bp.connect(cg);
      cg.connect(out);
      click.start(now);
      click.stop(now + 0.02);
    }
  }

  public playBinocularsToggle(zoomingIn: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(zoomingIn ? 480 : 700, now);
    osc.frequency.exponentialRampToValueAtTime(zoomingIn ? 780 : 440, now + 0.065);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfxGain(0.24), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playAgentAlert(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.linearRampToValueAtTime(1020, now + 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2100;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfxGain(0.24), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playPlayerHurt(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(58, now + 0.16);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfxGain(0.48), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.095;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(this.sfxGain(0.32), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playDefeat(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const notes = [392.0, 349.23, 311.13, 246.94];
    notes.forEach((freq, i) => {
      const t = now + i * 0.14;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1050;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(this.sfxGain(0.24), t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playEmote(
    emote: 'puff_up' | 'preen' | 'coo' | 'flap' | 'shake' | 'scratch' | 'dance',
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    if (emote === 'coo') {
      // Full expressive real Rock Pigeon courtship "coo-rroo-coo-rroo-coooo" vocalization
      const pitchScale = 0.95 + Math.random() * 0.1;
      const phrase = buildPigeonCooPhrase('courtship', pitchScale);
      this.synthesizePigeonPhrase(ctx, out, now, phrase, this.sfxGain(0.56), 1.0);
      return;
    }

    if (emote === 'flap') {
      this.playWingFlap(0.34, true);
      window.setTimeout(() => this.playWingFlap(0.3, true), 175);
      window.setTimeout(() => this.playWingFlap(0.32, true), 360);
      return;
    }

    if (emote === 'shake' && this.noiseBuffer) {
      // Organic dry feather-ruffle flutter bursts
      const buf = this.pinkNoiseBuffer ?? this.noiseBuffer;
      for (let i = 0; i < 5; i++) {
        const t = now + i * 0.095;
        const noise = ctx.createBufferSource();
        noise.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(860 + i * 135, t);
        bp.Q.value = 1.3;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(this.sfxGain(0.42), t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.088);
        noise.connect(bp);
        bp.connect(g);
        g.connect(out);
        noise.start(t, Math.random() * 0.25);
        noise.stop(t + 0.1);
      }
      return;
    }

    if (emote === 'puff_up') {
      // Deep inflated-crop resonant pigeon throat rumble ("hrrrr-ooooo")
      const puffPhrase: PigeonCooSyllable[] = [
        {
          offsetSec: 0,
          durationSec: 0.24,
          fStartHz: 222,
          fMidHz: 282,
          fEndHz: 248,
          trillHz: 36,
          trillFmDepthHz: 16,
          trillAmDepth: 0.44,
          gainScale: 0.94,
          breathLevel: 0.3,
        },
        {
          offsetSec: 0.26,
          durationSec: 0.36,
          fStartHz: 268,
          fMidHz: 294,
          fEndHz: 218,
          trillHz: 31,
          trillFmDepthHz: 13,
          trillAmDepth: 0.34,
          gainScale: 1.0,
          breathLevel: 0.26,
        },
      ];
      this.synthesizePigeonPhrase(ctx, out, now, puffPhrase, this.sfxGain(0.54), 0.86);
      return;
    }

    if (emote === 'dance') {
      // Playful rhythmic pigeon courtship coos + subtle wing flutter
      const dancePhrase = buildPigeonCooPhrase('classic', 1.07);
      this.synthesizePigeonPhrase(ctx, out, now, dancePhrase, this.sfxGain(0.48), 1.05);
      window.setTimeout(() => this.playWingFlap(0.18, false), 220);
      return;
    }

    // 'preen' or 'scratch': soft dry feather nibbles / light keratin taps
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.125;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(emote === 'preen' ? 840 : 620, t);
      osc.frequency.exponentialRampToValueAtTime(290, t + 0.028);
      const g = ctx.createGain();
      g.gain.setValueAtTime(this.sfxGain(0.18), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.036);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.042);
    }
  }

  public playDizzyPeckHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Sharp beak peck snap
    const snap = ctx.createOscillator();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(1180, now);
    snap.frequency.exponentialRampToValueAtTime(320, now + 0.045);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(this.sfxGain(0.42), now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    snap.connect(sg);
    sg.connect(out);
    snap.start(now);
    snap.stop(now + 0.06);

    // Wobbly cartoon dizzy warble
    const warble = ctx.createOscillator();
    warble.type = 'sine';
    warble.frequency.setValueAtTime(660, now + 0.04);
    warble.frequency.linearRampToValueAtTime(480, now + 0.22);
    warble.frequency.linearRampToValueAtTime(590, now + 0.42);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 14;
    const lfoG = ctx.createGain();
    lfoG.gain.value = 48;
    lfo.connect(lfoG);
    lfoG.connect(warble.frequency);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.001, now + 0.04);
    wg.gain.linearRampToValueAtTime(this.sfxGain(0.28), now + 0.09);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    warble.connect(wg);
    wg.connect(out);
    warble.start(now + 0.04);
    lfo.start(now + 0.04);
    warble.stop(now + 0.5);
    lfo.stop(now + 0.5);
  }

  public playCounterPeckBird(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    // Crisp keratin beak counter-peck snap
    const pop = ctx.createOscillator();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(1280, now);
    pop.frequency.exponentialRampToValueAtTime(380, now + 0.036);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(this.sfxGain(0.38), now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    pop.connect(pg);
    pg.connect(out);
    pop.start(now);
    pop.stop(now + 0.05);

    // Authentic startled Rock Pigeon nasal throat grunt ("oorr-uh!") + frantic wing clap
    const gruntPhrase = buildPigeonCooPhrase('grunt', 0.96 + Math.random() * 0.1);
    this.synthesizePigeonPhrase(ctx, out, now + 0.025, gruntPhrase, this.sfxGain(0.5), 0.94);
    this.playWingFlap(0.28, true);
  }

  public playRainPatter(intensity: number = 0.7): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || intensity <= 0.05) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1900 + Math.random() * 550, now);
    hp.Q.value = 0.7;

    const gain = ctx.createGain();
    const peak = this.ambGain(0.055 * Math.min(1, intensity));
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.16);
    gain.gain.linearRampToValueAtTime(peak * 0.85, now + 0.58);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.82);

    noise.connect(hp);
    hp.connect(gain);
    gain.connect(out);
    noise.start(now);
    noise.stop(now + 0.84);
  }
}



