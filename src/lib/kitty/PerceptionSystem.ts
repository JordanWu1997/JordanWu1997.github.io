import type { PhysicsBody, PlaygroundSurface } from './types';

export interface PerceivedStimulus {
  id: string;
  kind: 'cursor' | 'poi' | 'dom_change' | 'code' | 'image';
  x: number;
  y: number;
  distance: number;
  inVisionCone: boolean;
  behindButAudible: boolean;
  novelty: number; // 0..1
  label: string;
}

const VISION_RANGE_PX = 500;
const HEARING_RADIUS_PX = 160;
const HALF_FOV_RAD = (78 * Math.PI) / 180; // ~156 deg feline forward vision cone
const MEMORY_DECAY_MS = 14000;

/**
 * Simulated Feline Perception System.
 * Noir does not have omniscient knowledge of the DOM:
 * - Forward vision cone (~156 deg, 500px range) + close 360 deg whisker/hearing radius (160px)
 * - Short-term spatial memory (14s) so Noir notices NEW stimuli instead of repeating the same card
 * - Head-turn attention selection so Noir looks at an interesting object before approaching it
 */
export class PerceptionSystem {
  private seenAt = new Map<string, number>();
  private currentFocus: PerceivedStimulus | null = null;
  private focusUntilTs = 0;

  /** Evaluate whether a viewport coordinate is visible in Noir's FOV or audible nearby */
  sensePoint(body: PhysicsBody, tx: number, ty: number): { inVisionCone: boolean; behindButAudible: boolean; distance: number } {
    const eyeX = body.x + body.width * (body.facingLeft ? 0.35 : 0.65);
    const eyeY = body.y + body.height * 0.35;
    const dx = tx - eyeX;
    const dy = ty - eyeY;
    const distance = Math.hypot(dx, dy);

    if (distance > VISION_RANGE_PX) {
      return { inVisionCone: false, behindButAudible: false, distance };
    }

    const forwardX = body.facingLeft ? -1 : 1;
    const cosAngle = distance > 0.01 ? (dx * forwardX) / distance : 1;
    const angle = Math.acos(Math.max(-1, Math.min(1, cosAngle)));
    const inVisionCone = angle <= HALF_FOV_RAD;
    const behindButAudible = !inVisionCone && distance <= HEARING_RADIUS_PX;

    return { inVisionCone, behindButAudible, distance };
  }

  /** Remember a noticed stimulus so novelty drops temporarily */
  remember(id: string, now = performance.now()): void {
    this.seenAt.set(id, now);
    if (this.seenAt.size > 32) {
      for (const [k, ts] of this.seenAt) {
        if (now - ts > MEMORY_DECAY_MS) this.seenAt.delete(k);
      }
    }
  }

  private noveltyOf(id: string, now: number): number {
    const prev = this.seenAt.get(id);
    if (!prev) return 1;
    const age = now - prev;
    if (age >= MEMORY_DECAY_MS) return 1;
    return Math.max(0.12, age / MEMORY_DECAY_MS);
  }

  /**
   * Select the most interesting currently perceived stimulus for head-tracking & curiosity.
   * Holds focus gently for a short window to avoid jittery head snapping.
   */
  sampleAttention(
    body: PhysicsBody,
    surfaces: PlaygroundSurface[],
    opts: {
      mouseX: number;
      mouseY: number;
      mouseFresh: boolean;
      curiosityTrait: number;
      recentDomChange: boolean;
    }
  ): PerceivedStimulus | null {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (this.currentFocus && now < this.focusUntilTs) {
      return this.currentFocus;
    }

    const candidates: { stim: PerceivedStimulus; score: number }[] = [];

    // 1. Fresh mouse cursor stimulus (subject to FOV / hearing cone!)
    if (opts.mouseFresh && opts.mouseX > 0 && opts.mouseY > 0) {
      const s = this.sensePoint(body, opts.mouseX, opts.mouseY);
      if (s.inVisionCone || s.behindButAudible) {
        const stim: PerceivedStimulus = {
          id: 'cursor',
          kind: 'cursor',
          x: opts.mouseX,
          y: opts.mouseY,
          distance: s.distance,
          inVisionCone: s.inVisionCone,
          behindButAudible: s.behindButAudible,
          novelty: 0.9,
          label: 'cursor',
        };
        const score = (s.inVisionCone ? 1.15 : 0.72) * (1 - s.distance / (VISION_RANGE_PX * 1.25));
        candidates.push({ stim, score });
      }
    }

    // 2. Visible webpage POIs (images, code blocks, headings, cards)
    for (const surf of surfaces) {
      if (body.support && surf.id === body.support.id && surf.semantic !== 'code') continue;
      const cx = (surf.rawLeft + surf.rawRight) * 0.5;
      const cy = surf.top + Math.min(48, surf.height * 0.35);
      const s = this.sensePoint(body, cx, cy);
      if (!s.inVisionCone && !s.behindButAudible) continue;

      const novelty = this.noveltyOf(surf.signature, now);
      const semanticBoost =
        surf.semantic === 'image' ? 0.45 : surf.semantic === 'code' ? 0.38 : surf.kind === 'poi' ? 0.28 : 0.14;
      const domBoost = opts.recentDomChange ? 0.35 : 0;
      const score =
        (novelty * 0.8 + semanticBoost + domBoost) *
        (0.55 + opts.curiosityTrait * 0.5) *
        (1 - s.distance / (VISION_RANGE_PX * 1.3));

      candidates.push({
        stim: {
          id: surf.signature,
          kind: surf.semantic === 'image' ? 'image' : surf.semantic === 'code' ? 'code' : opts.recentDomChange ? 'dom_change' : 'poi',
          x: cx,
          y: cy,
          distance: s.distance,
          inVisionCone: s.inVisionCone,
          behindButAudible: s.behindButAudible,
          novelty,
          label: surf.semantic,
        },
        score,
      });
    }

    if (!candidates.length) {
      this.currentFocus = null;
      return null;
    }

    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0].stim;
    this.currentFocus = best;
    this.focusUntilTs = now + (best.kind === 'cursor' ? 700 : 2100);
    if (best.kind !== 'cursor') this.remember(best.id, now);
    return best;
  }

  clearFocus(): void {
    this.currentFocus = null;
    this.focusUntilTs = 0;
  }
}
