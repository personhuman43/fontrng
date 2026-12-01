import type { RarityTier } from '../game/types';

class GameAudio {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playSlotTick(progress: number = 0.5) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = 260 + progress * 220 + (Math.random() - 0.5) * 20;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.035);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playRollReveal(rarity: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = rarity >= 100 ? [523.25, 659.25, 783.99] : [440, 554.37];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.08, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.055 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.3);
    });
  }

  playCoinPickup() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1318.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.07, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.22);
    });
  }

  playPotionDrink() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.22);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playCraft() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [330, 495, 660, 990].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.05);
      gain.gain.setValueAtTime(0.07, now + idx * 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.05 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.05);
      osc.stop(now + idx * 0.05 + 0.38);
    });
  }

  /**
   * Escalating cinematic 3D cutscene soundscape keyed to rarity tier and font seed.
   */
  playCutsceneAudio(tier: RarityTier, seed: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const rootOffsets = [0, 2, 3, 5, 7, 9, 10];
    const semitone = rootOffsets[seed % rootOffsets.length];
    const baseHz = 110 * Math.pow(2, semitone / 12);

    const tierIntensity: Record<RarityTier, number> = {
      Common: 0.4,
      Uncommon: 0.5,
      Rare: 0.65,
      Epic: 0.8,
      Legendary: 0.95,
      Mythic: 1.15,
      Transcendent: 1.35,
      Apex: 1.6,
    };
    const intensity = tierIntensity[tier];
    const dropTime = tier === 'Apex' ? 2.4 : tier === 'Transcendent' ? 2.1 : tier === 'Mythic' ? 1.8 : 1.3;

    // 1. Sub-bass riser swell
    const riser = ctx.createOscillator();
    const riserGain = ctx.createGain();
    riser.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(140, now);
    filter.frequency.exponentialRampToValueAtTime(1400 * intensity, now + dropTime);
    riser.frequency.setValueAtTime(baseHz * 0.5, now);
    riser.frequency.exponentialRampToValueAtTime(baseHz * 2, now + dropTime);
    riserGain.gain.setValueAtTime(0.001, now);
    riserGain.gain.linearRampToValueAtTime(0.08, now + dropTime - 0.05);
    riserGain.gain.exponentialRampToValueAtTime(0.0001, now + dropTime + 0.25);
    riser.connect(filter);
    filter.connect(riserGain);
    riserGain.connect(ctx.destination);
    riser.start(now);
    riser.stop(now + dropTime + 0.3);

    // 2. Impact bass drop + harmonic chord bloom at reveal
    const chordRatios =
      tier === 'Apex'
        ? [0.5, 1, 1.5, 2, 2.5, 3, 4]
        : tier === 'Transcendent' || tier === 'Mythic'
        ? [0.5, 1, 1.25, 1.5, 2, 3]
        : [0.5, 1, 1.5, 2];

    chordRatios.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sine' : idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(baseHz * ratio * (idx === 0 ? 1 : 2), now + dropTime);
      if (idx === 0) {
        osc.frequency.exponentialRampToValueAtTime(baseHz * 0.35, now + dropTime + 1.1);
      }
      const vol = (idx === 0 ? 0.14 : 0.045) * Math.min(1.2, intensity);
      gain.gain.setValueAtTime(0.0001, now + dropTime);
      gain.gain.linearRampToValueAtTime(vol, now + dropTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dropTime + 2.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + dropTime);
      osc.stop(now + dropTime + 2.4);
    });
  }
}

export const gameAudio = new GameAudio();
