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
      const length = Math.floor(this.ctx.sampleRate * 0.85);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  public playAudioTest(): void {
    this.userActivated = true;
    this.forceUnlockNow();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(this.sfxGain(0.32), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.17);
    });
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

  public playPigeonCoo(volume: number = 0.18): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;
    const base = 380 + Math.random() * 85;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 1.18, now + 0.08);
    osc.frequency.linearRampToValueAtTime(base * 0.94, now + 0.22);

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 26;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 18;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(this.ambGain(volume * 1.8), now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.26);
    lfo.stop(now + 0.26);
  }

  public playWingFlap(volume: number = 0.28): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const out = this.getOutputNode(ctx);
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.linearRampToValueAtTime(760, now + 0.06);
    filter.frequency.linearRampToValueAtTime(300, now + 0.14);
    filter.Q.value = 1.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(this.sfxGain(volume * 1.85), now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);
    noise.stop(now + 0.17);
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
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(360, now + 0.028);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(this.sfxGain(0.22), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.036);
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
      // Classic 3-syllable pigeon "coo-roo-coo" warble
      const phrases = [
        { offset: 0, dur: 0.22, f0: 410, f1: 470 },
        { offset: 0.26, dur: 0.16, f0: 380, f1: 430 },
        { offset: 0.46, dur: 0.34, f0: 440, f1: 350 },
      ];
      for (const p of phrases) {
        const t = now + p.offset;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.f0, t);
        osc.frequency.linearRampToValueAtTime(p.f1, t + p.dur);

        const lfo = ctx.createOscillator();
        lfo.frequency.value = 28;
        const lfoG = ctx.createGain();
        lfoG.gain.value = 22;
        lfo.connect(lfoG);
        lfoG.connect(osc.frequency);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(this.sfxGain(0.32), t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.001, t + p.dur);

        osc.connect(g);
        g.connect(out);
        osc.start(t);
        lfo.start(t);
        osc.stop(t + p.dur + 0.02);
        lfo.stop(t + p.dur + 0.02);
      }
      return;
    }

    if (emote === 'flap') {
      this.playWingFlap(0.32);
      window.setTimeout(() => this.playWingFlap(0.28), 180);
      window.setTimeout(() => this.playWingFlap(0.3), 380);
      return;
    }

    if (emote === 'shake' && this.noiseBuffer) {
      // Rapid feather-ruffle flutter bursts
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.11;
        const noise = ctx.createBufferSource();
        noise.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(920 + i * 110, t);
        bp.Q.value = 1.4;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(this.sfxGain(0.34), t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
        noise.connect(bp);
        bp.connect(g);
        g.connect(out);
        noise.start(t);
        noise.stop(t + 0.11);
      }
      return;
    }

    if (emote === 'puff_up') {
      // Deep proud throat puff
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.linearRampToValueAtTime(340, now + 0.24);
      osc.frequency.linearRampToValueAtTime(260, now + 0.45);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(this.sfxGain(0.34), now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.5);
      return;
    }

    if (emote === 'dance') {
      // Cheerful rhythmic pigeon dance trills
      const notes = [440, 523.25, 493.88, 587.33];
      notes.forEach((f, i) => {
        const t = now + i * 0.14;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.linearRampToValueAtTime(f * 1.1, t + 0.09);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(this.sfxGain(0.24), t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.13);
      });
      return;
    }

    // 'preen' or 'scratch': soft feather nibbles / light taps
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.13;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(emote === 'preen' ? 760 : 540, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.035);
      const g = ctx.createGain();
      g.gain.setValueAtTime(this.sfxGain(0.18), t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.05);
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

    // Crisp counter-peck pop
    const pop = ctx.createOscillator();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(1320, now);
    pop.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    const pg = ctx.createGain();
    pg.gain.setValueAtTime(this.sfxGain(0.4), now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    pop.connect(pg);
    pg.connect(out);
    pop.start(now);
    pop.stop(now + 0.06);

    // Startled pigeon squawk/trill
    const sq = ctx.createOscillator();
    sq.type = 'sine';
    sq.frequency.setValueAtTime(540, now + 0.03);
    sq.frequency.linearRampToValueAtTime(790, now + 0.12);
    sq.frequency.linearRampToValueAtTime(480, now + 0.24);
    const sqg = ctx.createGain();
    sqg.gain.setValueAtTime(0.001, now + 0.03);
    sqg.gain.linearRampToValueAtTime(this.sfxGain(0.26), now + 0.06);
    sqg.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    sq.connect(sqg);
    sqg.connect(out);
    sq.start(now + 0.03);
    sq.stop(now + 0.26);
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



