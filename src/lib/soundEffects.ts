/**
 * Broadcast Motion-Design Sound Effects Engine (Web Audio API)
 * Pure physical-transient & cinematic UI/stage SFX (air whooshes, tactile card ticks,
 * sub-bass impacts, realistic firework crackles, rank-overtake swooshes, crystal chimes)
 * — ZERO cheesy MIDI/brass tones!
 */

class BroadcastSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private lastOvertakeMs = 0;

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuf && this.ctx) {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-ish tilt for smooth cinematic air textures
        b0 = 0.99765 * b0 + white * 0.099046;
        b1 = 0.96300 * b1 + white * 0.2965164;
        b2 = 0.57000 * b2 + white * 1.0526913;
        data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.22;
      }
      this.noiseBuf = buf;
    }
    return this.ctx;
  }

  /** Cue transition sleek air-whoosh + subtle sub tap */
  playCueTransition(volume = 0.75, direction: 'NEXT' | 'PREV' = 'NEXT') {
    if (volume <= 0) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuf) return;
    const now = ctx.currentTime;

    // 1. Filtered air swoosh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    const fStart = direction === 'NEXT' ? 260 : 980;
    const fPeak = direction === 'NEXT' ? 1250 : 340;
    filter.frequency.setValueAtTime(fStart, now);
    filter.frequency.exponentialRampToValueAtTime(fPeak, now + 0.11);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.22);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.24 * volume, now + 0.055);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.25);

    // 2. Soft low tactile thud
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(46, now + 0.09);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.18 * volume, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    osc.connect(subGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /** Soft tactile card-flip swoosh when lantern panorama flips page */
  playCardFlip(volume = 0.75) {
    if (volume <= 0) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuf) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + 0.08);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.15 * volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.13);
  }

  /** Warm crystal starlight chime when a new 5-second lantern card arrives */
  playLanternArrival(volume = 0.75) {
    if (volume <= 0) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const freqs = [698.46, 1046.5, 1318.51, 1567.98]; // F5 - C6 - E6 - G6 warm lydian sparkle
    freqs.forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);

      const overtone = ctx.createOscillator();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(f * 2, t);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11 * volume, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.03 * volume, t);
      g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);

      osc.connect(g).connect(ctx.destination);
      overtone.connect(g2).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.8);
      overtone.start(t);
      overtone.stop(t + 0.28);
    });
  }

  /** Crisp mechanical roulette / card-slot tick during winner draw rolling */
  playSlotTick(step: number, totalSteps: number, volume = 0.75) {
    if (volume <= 0) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const progress = Math.min(1, step / Math.max(1, totalSteps));

    // Pitch rises subtly as roulette nears lock-in
    const baseFreq = 780 + progress * 520;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 1.4, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.022);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.19 * volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);

    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.032);
  }

  /** Cinematic sub-impact + crystal lock-in chime when winner card reveals */
  playWinnerReveal(volume = 0.75, grand = false) {
    if (volume <= 0) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuf) return;
    const now = ctx.currentTime;

    // Cinematic sub drop
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(grand ? 135 : 110, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + (grand ? 0.65 : 0.42));
    const subG = ctx.createGain();
    subG.gain.setValueAtTime((grand ? 0.42 : 0.3) * volume, now);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + (grand ? 0.7 : 0.45));
    sub.connect(subG).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.72);

    // Crisp transient shimmer burst
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.2 * volume, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);
    src.connect(hp).connect(ng).connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.38);

    // Pure crystal bell chord (zero cheesy brass!)
    const chord = grand
      ? [587.33, 880, 1174.66, 1479.98, 1760] // Bright D major9 crystal bell
      : [523.25, 783.99, 1046.5, 1318.51]; // C major9 bell
    chord.forEach((f, i) => {
      const t = now + i * 0.035;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime((grand ? 0.13 : 0.1) * volume, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (grand ? 1.35 : 0.9));
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.4);
    });
  }

  /** Full-screen 1st-Place Supernova Explosion: deep impact + multi-shell firework pops & crackles */
  playChampionExplosion(volume = 0.75) {
    if (volume <= 0) return;
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuf) return;
    const now = ctx.currentTime;

    // Initial supernova impact
    this.playWinnerReveal(volume, true);

    // 5 staggered firework shell bursts + high-frequency gold crackle grains across 2.2s
    const burstOffsets = [0.18, 0.52, 0.92, 1.35, 1.78];
    burstOffsets.forEach((offset) => {
      const t = now + offset;
      // Mortar thump
      const thump = ctx.createOscillator();
      thump.type = 'sine';
      thump.frequency.setValueAtTime(150, t);
      thump.frequency.exponentialRampToValueAtTime(42, t + 0.16);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.26 * volume, t);
      tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      thump.connect(tg).connect(ctx.destination);
      thump.start(t);
      thump.stop(t + 0.2);

      // Firework shell sizzle burst
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf!;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 0.9;
      bp.frequency.setValueAtTime(2600, t);
      bp.frequency.exponentialRampToValueAtTime(900, t + 0.42);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.22 * volume, t + 0.01);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);
      src.connect(bp).connect(sg).connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.48);
    });
  }

  /** Subtle digital telemetry pulse during live ranking race (0% -> 100%) */
  playRaceCountPulse(pct: number, volume = 0.75) {
    if (volume <= 0) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1150 + pct * 6.5, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.045 * volume, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.024);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.028);
  }

  /** Sleek upward swoosh-ping when ranking bars swap positions during live race */
  playRankOvertake(volume = 0.75) {
    if (volume <= 0) return;
    const nowMs = performance.now();
    if (nowMs - this.lastOvertakeMs < 460) return; // Prevent overlap spam
    this.lastOvertakeMs = nowMs;

    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.11);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.13 * volume, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }
}

export const broadcastSfx = new BroadcastSoundEngine();
