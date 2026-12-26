import type { NeedsState, PhysicsBody } from './types';

export type MoodId =
  | 'calm'
  | 'curious'
  | 'playful'
  | 'focused'
  | 'proud'
  | 'alert'
  | 'sleepy'
  | 'affectionate';

export type NoirEventType =
  | 'reading_code'
  | 'llm_thinking'
  | 'llm_speaking'
  | 'publish_success'
  | 'save_success'
  | 'build_error'
  | 'api_error'
  | 'petting'
  | 'user_idle'
  | 'user_active';

export interface BodyLanguageFrame {
  mood: MoodId;
  /** Subtle ribcage breathing scale (1.00 .. 1.032) */
  breathScale: number;
  /** Physics-coupled tail counterbalance + mood sway in degrees */
  tailAngleDeg: number;
  /** Independent ear swivel in degrees (forward/perked vs relaxed vs alert-back) */
  earAngleDeg: number;
  /** True during a natural blink or affectionate slow-blink ("cat kiss") */
  eyesClosed: boolean;
  /** True specifically during a slow affectionate blink */
  isSlowBlink: boolean;
}

/**
 * Event-Driven Mood State Machine + Procedural Feline Body Language Controller.
 * Drives smooth 60 FPS secondary motion (breathing, tail counterbalance, ear swivels,
 * natural blinks & slow-blink affection) purely via lightweight CSS custom properties.
 */
export class BodyLanguageController {
  private mood: MoodId = 'calm';
  private overrideMood: MoodId | null = null;
  private overrideUntilTs = 0;
  private phase = 0;
  private smoothTail = 0;
  private smoothEar = 0;
  private nextBlinkAt = 3.6;
  private blinkRemaining = 0;
  private slowBlinkActive = false;

  getMood(): MoodId {
    return this.mood;
  }

  /** Trigger a temporary event-driven mood from real website or LLM events */
  onEvent(type: NoirEventType): { mood: MoodId; emote?: string; triggerAction?: 'stretch' | 'puff' | 'knead' | 'loaf' } {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    switch (type) {
      case 'publish_success':
        this.overrideMood = 'proud';
        this.overrideUntilTs = now + 7500;
        this.mood = 'proud';
        return { mood: 'proud', emote: '✨ published! *proud tail*', triggerAction: 'stretch' };
      case 'save_success':
        this.overrideMood = 'proud';
        this.overrideUntilTs = now + 3500;
        this.mood = 'proud';
        return { mood: 'proud', emote: '✓ saved! purr~' };
      case 'build_error':
      case 'api_error':
        this.overrideMood = 'alert';
        this.overrideUntilTs = now + 6500;
        this.mood = 'alert';
        return { mood: 'alert', emote: '?! *build alert!*', triggerAction: 'puff' };
      case 'llm_thinking':
        this.overrideMood = 'focused';
        this.overrideUntilTs = now + 12000;
        this.mood = 'focused';
        return { mood: 'focused' };
      case 'llm_speaking':
        this.overrideMood = 'curious';
        this.overrideUntilTs = now + 8000;
        this.mood = 'curious';
        return { mood: 'curious' };
      case 'reading_code':
        this.overrideMood = 'curious';
        this.overrideUntilTs = now + 5000;
        this.mood = 'curious';
        return { mood: 'curious' };
      case 'petting':
        this.overrideMood = 'affectionate';
        this.overrideUntilTs = now + 6500;
        this.mood = 'affectionate';
        this.triggerSlowBlink();
        return { mood: 'affectionate', emote: '◡ ◡ *slow blink~ ♥*' };
      case 'user_idle':
        if (!this.overrideMood) {
          this.overrideMood = 'sleepy';
          this.overrideUntilTs = now + 20000;
          this.mood = 'sleepy';
        }
        return { mood: 'sleepy', triggerAction: 'loaf' };
      case 'user_active':
        if (this.overrideMood === 'sleepy') {
          this.overrideMood = null;
          this.overrideUntilTs = 0;
        }
        return { mood: this.mood };
    }
  }

  /** Trigger an affectionate feline slow-blink ("I love/trust you" cat kiss!) */
  triggerSlowBlink(): void {
    this.blinkRemaining = 0.56;
    this.slowBlinkActive = true;
    this.nextBlinkAt = 4.2 + Math.random() * 2.5;
  }

  /** Advance procedural breathing, tail counterbalance, ear swivels & blinking */
  step(
    dt: number,
    body: PhysicsBody,
    needs: NeedsState,
    behavior: string,
    isHovered: boolean
  ): BodyLanguageFrame {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();

    // 1. Resolve current mood (temporary event override > physiological baseline)
    if (this.overrideMood && now < this.overrideUntilTs) {
      this.mood = this.overrideMood;
    } else {
      this.overrideMood = null;
      if (behavior === 'nap' || needs.energy < 28) this.mood = 'sleepy';
      else if (needs.stress > 58 || behavior === 'hiss' || behavior === 'puff' || behavior === 'mad_demand') this.mood = 'alert';
      else if (isHovered && needs.trust > 55) this.mood = 'affectionate';
      else if (behavior === 'zoomie' || behavior === 'chase_laser' || behavior === 'sprint_attack' || behavior === 'yarn_play') this.mood = 'playful';
      else if (behavior === 'predator_stare' || behavior === 'stalk' || behavior === 'jump_prepare') this.mood = 'focused';
      else if (needs.curiosity > 68) this.mood = 'curious';
      else this.mood = 'calm';
    }

    this.phase += dt;

    // 2. Subtle organic breathing (faster during play/sprint, deep & slow when sleepy/napping)
    const breathFreq =
      this.mood === 'sleepy' ? 1.45 : this.mood === 'playful' || this.mood === 'alert' ? 3.8 : 2.25;
    const breathAmp = this.mood === 'sleepy' ? 0.024 : 0.014;
    const breathScale = 1 + Math.sin(this.phase * breathFreq) * breathAmp;

    // 3. Physics-coupled tail counterbalance + emotional sway
    const velocityCounter = Math.max(-16, Math.min(16, -body.vx * 0.04 + (!body.onGround ? body.vy * 0.022 : 0)));
    let moodBase = 0;
    let swayFreq = 1.9;
    let swayAmp = 6;
    if (this.mood === 'proud' || this.mood === 'affectionate') {
      moodBase = -11; // Upright happy question-mark tail
      swayFreq = 2.4;
      swayAmp = 5;
    } else if (this.mood === 'focused' || this.mood === 'curious') {
      moodBase = 2;
      swayFreq = 4.6; // Rapid hunting/curious tip twitch
      swayAmp = 7.5;
    } else if (this.mood === 'alert') {
      moodBase = 14; // Tucked / tense tail
      swayFreq = 5.5;
      swayAmp = 4;
    } else if (this.mood === 'sleepy') {
      moodBase = 8;
      swayFreq = 0.8;
      swayAmp = 2.2;
    } else if (this.mood === 'playful') {
      moodBase = -6;
      swayFreq = 4.2;
      swayAmp = 10;
    }
    const targetTail = Math.max(-24, Math.min(24, velocityCounter + moodBase + Math.sin(this.phase * swayFreq) * swayAmp));
    this.smoothTail += (targetTail - this.smoothTail) * Math.min(1, dt * 8.5);

    // 4. Independent subtle ear swivels
    const targetEar =
      this.mood === 'alert'
        ? -14
        : this.mood === 'curious' || this.mood === 'focused'
          ? 7 + Math.sin(this.phase * 1.3) * 3
          : this.mood === 'sleepy'
            ? -5
            : Math.sin(this.phase * 0.7) * 2.5;
    this.smoothEar += (targetEar - this.smoothEar) * Math.min(1, dt * 7);

    // 5. Natural blinking + occasional affectionate slow-blink
    if (behavior === 'nap') {
      this.blinkRemaining = 0;
      this.slowBlinkActive = false;
    } else if (this.blinkRemaining > 0) {
      this.blinkRemaining = Math.max(0, this.blinkRemaining - dt);
      if (this.blinkRemaining === 0) this.slowBlinkActive = false;
    } else {
      this.nextBlinkAt -= dt;
      if (this.nextBlinkAt <= 0) {
        if ((this.mood === 'affectionate' || (isHovered && needs.trust > 62)) && Math.random() < 0.65) {
          this.triggerSlowBlink();
        } else {
          this.blinkRemaining = 0.13;
          this.slowBlinkActive = false;
          this.nextBlinkAt = 3.2 + Math.random() * 3.8;
        }
      }
    }

    return {
      mood: this.mood,
      breathScale,
      tailAngleDeg: this.smoothTail,
      earAngleDeg: this.smoothEar,
      eyesClosed: behavior === 'nap' || this.blinkRemaining > 0,
      isSlowBlink: this.slowBlinkActive && this.blinkRemaining > 0,
    };
  }
}
