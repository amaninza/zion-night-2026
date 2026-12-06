/**
 * Broadcast Sound Effects + Automatic BGM Ducking Engine
 * Uses studio-clean YouTube-style real audio files (./audio/sfx/*.mp3):
 *   - champion_fireworks_cheer.mp3 : YouTube Kids '예~~~!' + clean studio applause + gentle festive firework pops
 *   - winner_applause.mp3          : YouTube Kids '예~~~!' cheering + clean studio clapping
 *   - fireworks_pop.mp3            : Gentle, non-cannon festive firework pops
 *   - drumroll_build.mp3           : Crisp studio snare drumroll crescendo
 *   - race_running.mp3             : Referee start whistle ('삐리리익!') + fast game-show tally ticks
 *   - race_whoosh.mp3              : Crisp overtake swoosh ('휙!') on ranking lead swap
 *   - race_finish.mp3              : Game-show finish bell ('땡땡땡땡!') + Kids '예~~~!' + applause
 *   - lantern_bell.mp3             : Ultra-light warm bubble pop ('톡~', 0.26s) for newly arrived lantern card
 */

export type SfxKey =
  | 'lantern_bell'
  | 'drumroll_build'
  | 'winner_applause'
  | 'fireworks_pop'
  | 'champion_fireworks_cheer'
  | 'race_running'
  | 'race_whoosh'
  | 'race_finish';

const SFX_PATHS: Record<SfxKey, string> = {
  lantern_bell: './audio/sfx/lantern_bell.mp3',
  drumroll_build: './audio/sfx/drumroll_build.mp3',
  winner_applause: './audio/sfx/winner_applause.mp3',
  fireworks_pop: './audio/sfx/fireworks_pop.mp3',
  champion_fireworks_cheer: './audio/sfx/champion_fireworks_cheer.mp3',
  race_running: './audio/sfx/race_running.mp3',
  race_whoosh: './audio/sfx/race_whoosh.mp3',
  race_finish: './audio/sfx/race_finish.mp3',
};

class RealBroadcastSoundEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private loadingStarted = false;
  private activeDrumrollSource: AudioBufferSourceNode | null = null;
  private activeRaceSource: AudioBufferSourceNode | null = null;
  private lastOvertakeMs = 0;

  // BGM Ducking State (1.0 = normal BGM volume, 0.16 = ducked during SFX)
  private duckFactor = 1.0;
  private duckHoldUntilMs = 0;
  private duckTarget = 1.0;
  private duckRafId = 0;
  private onDuckChange: ((factor: number) => void) | null = null;

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Unlock Web Audio context synchronously inside user tap/click/keydown (crucial for iPadOS Safari!) */
  unlockAudio() {
    this.ensureCtx();
  }

  /** Route an HTMLAudioElement through a Web Audio GainNode so volume & BGM ducking work on iPadOS Safari! */
  attachBgmGain(audioEl: HTMLAudioElement): GainNode | null {
    const ctx = this.ensureCtx();
    if (!ctx) return null;
    try {
      const source = ctx.createMediaElementSource(audioEl);
      const gain = ctx.createGain();
      source.connect(gain).connect(ctx.destination);
      return gain;
    } catch {
      return null;
    }
  }

  /** Preload & decode all real SFX MP3s when BroadcastProjectorView mounts */
  preloadAll(onDuckFactorChange: (factor: number) => void) {
    this.onDuckChange = onDuckFactorChange;
    const ctx = this.ensureCtx();
    if (!ctx || this.loadingStarted) return;
    this.loadingStarted = true;

    (Object.keys(SFX_PATHS) as SfxKey[]).forEach((key) => {
      fetch(SFX_PATHS[key])
        .then((res) => res.arrayBuffer())
        .then((arr) => ctx.decodeAudioData(arr))
        .then((decoded) => {
          this.buffers.set(key, decoded);
        })
        .catch(() => {});
    });
  }

  dispose() {
    this.stopDrumroll();
    this.stopRaceRunning();
    if (this.duckRafId) cancelAnimationFrame(this.duckRafId);
    this.duckFactor = 1.0;
    this.onDuckChange = null;
  }

  private triggerDuck(targetDuck: number, holdMs: number) {
    const now = performance.now();
    this.duckHoldUntilMs = Math.max(this.duckHoldUntilMs, now + holdMs);
    this.duckTarget = Math.min(this.duckFactor, targetDuck);

    if (this.duckRafId) return;

    const step = () => {
      const t = performance.now();
      if (t < this.duckHoldUntilMs) {
        this.duckFactor += (this.duckTarget - this.duckFactor) * 0.32;
      } else {
        this.duckTarget = 1.0;
        this.duckFactor += (1.0 - this.duckFactor) * 0.065;
        if (Math.abs(1.0 - this.duckFactor) < 0.008) {
          this.duckFactor = 1.0;
          this.onDuckChange?.(1.0);
          this.duckRafId = 0;
          return;
        }
      }
      this.onDuckChange?.(this.duckFactor);
      this.duckRafId = requestAnimationFrame(step);
    };

    this.duckRafId = requestAnimationFrame(step);
  }

  private playBuffer(
    key: SfxKey,
    volume: number,
    gainBoost = 1.15,
    playbackRate = 1.0
  ): AudioBufferSourceNode | null {
    if (volume <= 0) return null;
    const ctx = this.ensureCtx();
    if (!ctx) return null;

    const buf = this.buffers.get(key);
    if (!buf) {
      const fallback = new Audio(SFX_PATHS[key]);
      fallback.volume = Math.min(1, volume * Math.min(1, gainBoost));
      fallback.playbackRate = playbackRate;
      fallback.play().catch(() => {});
      return null;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = playbackRate;

    const gain = ctx.createGain();
    gain.gain.value = volume * gainBoost;

    src.connect(gain).connect(ctx.destination);
    src.start(0);
    return src;
  }

  stopDrumroll() {
    if (this.activeDrumrollSource) {
      try {
        this.activeDrumrollSource.stop();
      } catch {
        // ignore
      }
      this.activeDrumrollSource = null;
    }
  }

  stopRaceRunning() {
    if (this.activeRaceSource) {
      try {
        this.activeRaceSource.stop();
      } catch {
        // ignore
      }
      this.activeRaceSource = null;
    }
  }

  /** New lantern arrival: whisper-light '톡~' bubble pop (zero BGM ducking so consecutive cards never feel intrusive) */
  playLanternArrival(volume = 0.75) {
    if (volume <= 0) return;
    const rate = 0.98 + Math.random() * 0.04;
    this.playBuffer('lantern_bell', volume, 0.48, rate);
  }

  /** Crisp studio snare drumroll crescendo during 2.04s slot draw */
  startSlotDrumroll(volume = 0.75) {
    if (volume <= 0) return;
    this.stopDrumroll();
    this.triggerDuck(0.2, 2100);
    this.activeDrumrollSource = this.playBuffer('drumroll_build', volume, 1.25, 1.0);
  }

  /** Winner reveal (2nd/3rd place, Race Spotlight): YouTube Kids '예~~~!' + clean studio clapping */
  playWinnerApplause(volume = 0.75) {
    if (volume <= 0) return;
    this.stopDrumroll();
    this.triggerDuck(0.18, 3800);
    this.playBuffer('winner_applause', volume, 1.25, 1.0);
  }

  /** 1st-Place Explosion: Kids '예~~~!' + studio applause + gentle non-cannon firework pops */
  playChampionFireworksAndCheer(volume = 0.75) {
    if (volume <= 0) return;
    this.stopDrumroll();
    this.stopRaceRunning();
    this.triggerDuck(0.16, 5200);
    this.playBuffer('champion_fireworks_cheer', volume, 1.05, 1.0);
  }

  /** Start Live Ranking Race (0% -> 100%): Referee whistle + fast game-show tally ticks */
  startRaceRunning(volume = 0.75) {
    if (volume <= 0) return;
    this.stopRaceRunning();
    this.triggerDuck(0.32, 8450);
    this.activeRaceSource = this.playBuffer('race_running', volume, 1.15, 1.0);
  }

  /** Live Ranking Race Overtake ('순위 대역전!'): subtle crisp swoosh */
  playRaceOvertake(volume = 0.75) {
    if (volume <= 0) return;
    const now = performance.now();
    if (now - this.lastOvertakeMs < 950) return;
    this.lastOvertakeMs = now;
    this.playBuffer('race_whoosh', volume, 0.95, 1.0);
  }

  /** Live Ranking Race 100% Finish: Game-show finish bell ('땡땡땡땡!') + Kids '예~~~!' + applause */
  playRaceFinish(volume = 0.75) {
    if (volume <= 0) return;
    this.stopRaceRunning();
    this.triggerDuck(0.16, 4300);
    this.playBuffer('race_finish', volume, 1.2, 1.0);
  }

  /** Grand Ending screen: soft background festive firework pops alongside '함께 달려간다' BGM */
  playEndingFireworks(volume = 0.75) {
    if (volume <= 0) return;
    this.stopDrumroll();
    this.stopRaceRunning();
    this.triggerDuck(0.62, 3600);
    this.playBuffer('fireworks_pop', volume, 0.75, 1.0);
  }
}

export const broadcastSfx = new RealBroadcastSoundEngine();
