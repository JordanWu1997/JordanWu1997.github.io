const SOUND_KEY = 'noir_sound_on_v1';

/**
 * Tactile Micro-Responses & Opt-In Web Audio Cat Soundscape (MUTED BY DEFAULT).
 * Zero external audio files — synthesizes gentle warm purrs, soft chirps, and subtle meows
 * purely via Web Audio API when explicitly unmuted by the user in Settings.
 */
export class SoundAndTactile {
  private enabled = false;
  private ctx: AudioContext | null = null;
  private petStreak = 0;
  private lastPetTs = 0;
  private lastSoundTs = 0;

  constructor() {
    try {
      this.enabled = typeof localStorage !== 'undefined' && localStorage.getItem(SOUND_KEY) === '1';
    } catch {
      this.enabled = false;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(on: boolean): boolean {
    this.enabled = Boolean(on);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SOUND_KEY, this.enabled ? '1' : '0');
      }
    } catch {}
    if (this.enabled) this.playChirp();
    return this.enabled;
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    const AudioCtx = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Record a pet interaction, returning current streak & triggering gentle haptics + purr */
  onPet(): { streak: number; emote: string } {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastPetTs < 12000) this.petStreak = Math.min(10, this.petStreak + 1);
    else this.petStreak = 1;
    this.lastPetTs = now;

    this.vibrate(this.petStreak >= 3 ? [12, 45, 16] : 12);
    this.playPurr();

    if (this.petStreak >= 4) return { streak: this.petStreak, emote: '♥ purrrrrr~ ♥' };
    if (this.petStreak >= 2) return { streak: this.petStreak, emote: '◡ ◡ *happy purr~*' };
    return { streak: this.petStreak, emote: '◡ ◡ *slow blink~ ♥*' };
  }

  vibrate(pattern: number | number[]): void {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {}
  }

  /** Soft rising feline trill/chirp ("mrrp?") */
  playChirp(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastSoundTs < 550) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    this.lastSoundTs = nowMs;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(840, t + 0.14);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.045, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.17);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  /** Gentle warm cat purr (amplitude-modulated 26 Hz low-frequency rumble) */
  playPurr(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastSoundTs < 900) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    this.lastSoundTs = nowMs;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const master = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(56, t);
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, t);
    lfoGain.gain.setValueAtTime(0.018, t);

    master.gain.setValueAtTime(0.001, t);
    master.gain.linearRampToValueAtTime(0.032, t + 0.15);
    master.gain.linearRampToValueAtTime(0.001, t + 0.72);

    lfo.connect(lfoGain);
    lfoGain.connect(master.gain);
    osc.connect(master);
    master.connect(ctx.destination);

    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.75);
    lfo.stop(t + 0.75);
  }

  /** Soft gentle meow for publish celebrations or friendly calls */
  playMeow(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastSoundTs < 900) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    this.lastSoundTs = nowMs;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(560, t);
    osc.frequency.exponentialRampToValueAtTime(760, t + 0.12);
    osc.frequency.exponentialRampToValueAtTime(490, t + 0.36);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.042, t + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.38);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  }
}
