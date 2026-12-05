/**
 * Real Recorded Acoustic Sound Effects + Automatic BGM Ducking Engine
 * Uses 100% real microphone-recorded public-domain audio files (./audio/sfx/*.mp3):
 *   - champion_fireworks_cheer.mp3 : Real fireworks finale bursts + roaring crowd cheers & applause
 *   - winner_applause.mp3          : Real crash cymbal shimmer + auditorium applause & cheering
 *   - drumroll_build.mp3           : Real US Air Force Concert Band snare drumroll crescendo
 *   - lantern_bell.mp3             : Real acoustic chiming little bells
 *   - card_flip.mp3                : Real microphone-recorded crisp card/page flip
 */

export type SfxKey =
  | 'card_flip'
  | 'lantern_bell'
  | 'drumroll_build'
  | 'winner_applause'
  | 'champion_fireworks_cheer';

const SFX_PATHS: Record<SfxKey, string> = {
  card_flip: './audio/sfx/card_flip.mp3',
  lantern_bell: './audio/sfx/lantern_bell.mp3',
  drumroll_build: './audio/sfx/drumroll_build.mp3',
  winner_applause: './audio/sfx/winner_applause.mp3',
  champion_fireworks_cheer: './audio/sfx/champion_fireworks_cheer.mp3',
};

class RealBroadcastSoundEngine {
  private ctx: AudioContext | null = null;
  private buffers = new Map<SfxKey, AudioBuffer>();
  private loadingStarted = false;
  private activeDrumrollSource: AudioBufferSourceNode | null = null;
  private lastOvertakeMs = 0;

  // BGM Ducking State (1.0 = normal BGM volume, 0.15 = ducked during loud SFX)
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

  /** Preload & decode all real recorded SFX MP3s when BroadcastProjectorView mounts */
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
        // Fast attack down to ducked level (~80ms) so SFX punches right through!
        this.duckFactor += (this.duckTarget - this.duckFactor) * 0.32;
      } else {
        // Smooth musical recovery back to 1.0 (~850ms) after SFX finishes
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
    gainBoost = 1.2,
    playbackRate = 1.0
  ): AudioBufferSourceNode | null {
    if (volume <= 0) return null;
    const ctx = this.ensureCtx();
    if (!ctx) return null;

    const buf = this.buffers.get(key);
    if (!buf) {
      // Fallback HTMLAudioElement if clicked in the first 100ms before decode finishes
      const fallback = new Audio(SFX_PATHS[key]);
      fallback.volume = Math.min(1, volume);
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

  /** Cue left/right navigation transition */
  playCueTransition(volume = 0.75, direction: 'NEXT' | 'PREV' = 'NEXT') {
    if (volume <= 0) return;
    this.triggerDuck(0.55, 280);
    this.playBuffer('card_flip', volume, 1.35, direction === 'NEXT' ? 1.04 : 0.92);
  }

  /** Lantern panorama page flip */
  playCardFlip(volume = 0.75) {
    if (volume <= 0) return;
    this.triggerDuck(0.6, 260);
    this.playBuffer('card_flip', volume, 1.25, 1.0);
  }

  /** New 5-second lantern arrival: real acoustic chiming bells */
  playLanternArrival(volume = 0.75) {
    if (volume <= 0) return;
    this.triggerDuck(0.32, 1350);
    this.playBuffer('lantern_bell', volume, 1.45, 1.0);
  }

  /** Start real USAF Concert Band snare drumroll crescendo during 2.04s slot draw */
  startSlotDrumroll(volume = 0.75) {
    if (volume <= 0) return;
    this.stopDrumroll();
    this.triggerDuck(0.18, 2100);
    this.activeDrumrollSource = this.playBuffer('drumroll_build', volume, 1.25, 1.0);
  }

  /** Winner reveal (2nd/3rd place, Race Spotlight): real cymbal + auditorium applause & cheering */
  playWinnerApplause(volume = 0.75) {
    if (volume <= 0) return;
    this.stopDrumroll();
    this.triggerDuck(0.16, 3300);
    this.playBuffer('winner_applause', volume, 1.45, 1.0);
  }

  /** 1st-Place Explosion & Race 100% Finale: real fireworks finale bursts + roaring crowd cheers! */
  playChampionFireworksAndCheer(volume = 0.75) {
    if (volume <= 0) return;
    this.stopDrumroll();
    this.triggerDuck(0.12, 5400);
    this.playBuffer('champion_fireworks_cheer', volume, 1.5, 1.0);
  }

  /** Live ranking race lead-swap overtake: crisp fast card snap */
  playRankOvertake(volume = 0.75) {
    if (volume <= 0) return;
    const nowMs = performance.now();
    if (nowMs - this.lastOvertakeMs < 480) return;
    this.lastOvertakeMs = nowMs;
    this.triggerDuck(0.45, 250);
    this.playBuffer('card_flip', volume, 1.3, 1.18);
  }
}

export const broadcastSfx = new RealBroadcastSoundEngine();
