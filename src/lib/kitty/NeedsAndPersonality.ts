import type { MemoryState, NeedsState, PersonalityTraits, UtilityIntent } from './types';

const MEMORY_KEY = 'noir_sim_memory_v1';

const DEFAULT_TRAITS: PersonalityTraits = {
  curiosity: 0.82,
  courage: 0.72,
  sociability: 0.65,
  independence: 0.68,
  playfulness: 0.78,
  laziness: 0.42,
  mischievousness: 0.74,
  sensitivity: 0.50,
};

const DEFAULT_NEEDS: NeedsState = {
  energy: 86,
  hunger: 20,
  thirst: 20,
  curiosity: 62,
  playfulness: 66,
  boredom: 28,
  comfort: 74,
  stress: 10,
  trust: 72,
  affection: 68,
};

function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Unified NeedsSystem + PersonalitySystem + MemorySystem + Utility AI Brain.
 * Produces motivated, independent feline decisions with cooldowns & hysteresis
 * while persisting learned preferences gently across visits (never punishing absence).
 */
export class KittyBrain {
  readonly memory: MemoryState;
  private cooldowns = new Map<UtilityIntent, number>();
  private lastIntent: UtilityIntent = 'idle';
  private lastPersistTs = 0;

  constructor() {
    this.memory = this.loadMemory();
  }

  get needs(): NeedsState {
    return this.memory.needs;
  }

  get traits(): PersonalityTraits {
    return this.memory.traits;
  }

  /** Track G1: Circadian time-of-day rhythm (real domestic cat crepuscular/circadian energy curve) */
  getCircadianPhase(): 'dawn' | 'day' | 'dusk' | 'night' {
    const h = new Date().getHours();
    if (h >= 5 && h < 10) return 'dawn';
    if (h >= 10 && h < 17) return 'day';
    if (h >= 17 && h < 23) return 'dusk';
    return 'night';
  }

  getFavoriteSpotSummary(): string[] {
    return Object.entries(this.memory.favoriteSpots || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([sig, cnt]) => `${sig} (${cnt}×)`);
  }

  private loadMemory(): MemoryState {
    const now = Date.now();
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(MEMORY_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        const elapsedHours = Math.min(24, Math.max(0, (now - Number(parsed.lastSeenMs || now)) / 3600000));
        // Gentle, non-punishing elapsed-time drift on return
        const needs: NeedsState = {
          energy: clamp(Number(parsed.needs?.energy ?? DEFAULT_NEEDS.energy) + elapsedHours * 4, 40, 100),
          hunger: clamp(Number(parsed.needs?.hunger ?? DEFAULT_NEEDS.hunger) + elapsedHours * 2.5, 10, 62),
          thirst: clamp(Number(parsed.needs?.thirst ?? DEFAULT_NEEDS.thirst) + elapsedHours * 2.5, 10, 62),
          curiosity: clamp(Number(parsed.needs?.curiosity ?? DEFAULT_NEEDS.curiosity) + elapsedHours * 3, 35, 85),
          playfulness: clamp(Number(parsed.needs?.playfulness ?? DEFAULT_NEEDS.playfulness) + elapsedHours * 2, 30, 85),
          boredom: clamp(Number(parsed.needs?.boredom ?? DEFAULT_NEEDS.boredom) + elapsedHours * 2, 15, 70),
          comfort: clamp(Number(parsed.needs?.comfort ?? DEFAULT_NEEDS.comfort), 45, 95),
          stress: clamp(Number(parsed.needs?.stress ?? DEFAULT_NEEDS.stress) - elapsedHours * 4, 0, 35),
          trust: clamp(Number(parsed.needs?.trust ?? DEFAULT_NEEDS.trust), 25, 100),
          affection: clamp(Number(parsed.needs?.affection ?? DEFAULT_NEEDS.affection), 25, 100),
        };
        return {
          traits: { ...DEFAULT_TRAITS, ...(parsed.traits || {}) },
          needs,
          favoriteSpots: typeof parsed.favoriteSpots === 'object' && parsed.favoriteSpots ? parsed.favoriteSpots : {},
          petCount: Number(parsed.petCount || 0),
          playCount: Number(parsed.playCount || 0),
          lastSeenMs: now,
        };
      }
    } catch {}

    return {
      traits: { ...DEFAULT_TRAITS },
      needs: { ...DEFAULT_NEEDS },
      favoriteSpots: {},
      petCount: 0,
      playCount: 0,
      lastSeenMs: now,
    };
  }

  saveMemory(force = false): void {
    const now = Date.now();
    if (!force && now - this.lastPersistTs < 8000) return;
    this.lastPersistTs = now;
    this.memory.lastSeenMs = now;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MEMORY_KEY, JSON.stringify(this.memory));
      }
    } catch {}
  }

  /** Advance continuous needs at dt seconds based on current behavior & care dock levels */
  tickNeeds(
    dt: number,
    currentAction: string,
    careLevels: { food: number; water: number; litter: number; dockOn: boolean }
  ): void {
    const n = this.needs;
    const t = this.traits;

    // Natural baseline drift
    n.hunger = clamp(n.hunger + 0.55 * dt);
    n.thirst = clamp(n.thirst + 0.6 * dt);
    n.boredom = clamp(n.boredom + (0.45 + (1 - t.laziness) * 0.35) * dt);
    n.curiosity = clamp(n.curiosity + (0.35 + t.curiosity * 0.4) * dt);
    n.playfulness = clamp(n.playfulness + (n.energy > 45 ? 0.45 * t.playfulness : -0.3) * dt);
    n.stress = clamp(n.stress - 0.8 * dt);

    // Sync care dock pressure gently
    if (careLevels.dockOn) {
      if (careLevels.food < 20) n.hunger = Math.max(n.hunger, 78);
      if (careLevels.water < 20) n.thirst = Math.max(n.thirst, 78);
      if (careLevels.litter < 25) n.stress = clamp(n.stress + 2.2 * dt);
    }

    // Action-specific physiological effects
    if (currentAction === 'nap' || currentAction === 'loaf') {
      n.energy = clamp(n.energy + (currentAction === 'nap' ? 9.5 : 4.2) * dt);
      n.comfort = clamp(n.comfort + 4.5 * dt);
      n.stress = clamp(n.stress - 3.5 * dt);
    } else if (currentAction === 'eat') {
      n.energy = clamp(n.energy + 12 * dt);
      n.hunger = clamp(n.hunger - 22 * dt);
      n.comfort = clamp(n.comfort + 3 * dt);
    } else if (currentAction === 'drink') {
      n.energy = clamp(n.energy + 11 * dt);
      n.thirst = clamp(n.thirst - 24 * dt);
    } else if (currentAction === 'groom' || currentAction === 'knead' || currentAction === 'stretch') {
      n.comfort = clamp(n.comfort + 5 * dt);
      n.stress = clamp(n.stress - 3 * dt);
    } else if (currentAction === 'zoomie' || currentAction === 'chase_laser' || currentAction === 'chase_mouse' || currentAction === 'yarn_play' || currentAction === 'tail_chase' || currentAction === 'chase_yarn_toy') {
      n.energy = clamp(n.energy - 3.8 * dt);
      n.boredom = clamp(n.boredom - 12 * dt);
      n.playfulness = clamp(n.playfulness - 6 * dt);
    } else if (currentAction === 'scratch_post') {
      n.stress = clamp(n.stress - 10 * dt);
      n.boredom = clamp(n.boredom - 8 * dt);
      n.comfort = clamp(n.comfort + 4 * dt);
    } else if (currentAction === 'sunbeam_nap') {
      n.energy = clamp(n.energy + 11 * dt);
      n.comfort = clamp(n.comfort + 7 * dt);
      n.stress = clamp(n.stress - 5 * dt);
    } else if (currentAction === 'sniff_inspect') {
      n.curiosity = clamp(n.curiosity - 9 * dt);
      n.boredom = clamp(n.boredom - 4 * dt);
    } else if (currentAction === 'walk' || currentAction === 'stalk' || currentAction === 'climb' || currentAction === 'jump_ledge' || currentAction === 'stair_step') {
      n.energy = clamp(n.energy - 1.7 * dt);
      n.curiosity = clamp(n.curiosity - 4.5 * dt);
      n.boredom = clamp(n.boredom - 5 * dt);
    }

    this.saveMemory(false);
  }

  recordPetting(): void {
    this.memory.petCount++;
    this.needs.trust = clamp(this.needs.trust + 2.5);
    this.needs.affection = clamp(this.needs.affection + 5.5);
    this.needs.comfort = clamp(this.needs.comfort + 4);
    this.needs.stress = clamp(this.needs.stress - 8);
    this.saveMemory(true);
  }

  recordPlay(): void {
    this.memory.playCount++;
    this.needs.trust = clamp(this.needs.trust + 1.5);
    this.needs.boredom = clamp(this.needs.boredom - 14);
    this.saveMemory(false);
  }

  recordRestingSpot(signature: string): void {
    if (!signature) return;
    this.memory.favoriteSpots[signature] = Math.min(10, (this.memory.favoriteSpots[signature] || 0) + 1);
    // Cap stored spots to 16 most-visited
    const entries = Object.entries(this.memory.favoriteSpots);
    if (entries.length > 16) {
      entries.sort((a, b) => b[1] - a[1]);
      this.memory.favoriteSpots = Object.fromEntries(entries.slice(0, 16));
    }
    this.saveMemory(false);
  }

  /**
   * Independent feline check: decide whether Noir bothers chasing a moving cursor right now.
   * Sometimes cats simply ignore the cursor when sleepy, comfy, or feeling independent!
   */
  shouldReactToCursor(distancePx: number): boolean {
    if (this.needs.energy < 22) return false;
    if (this.needs.stress > 68) return false;
    const interest =
      (this.needs.playfulness / 100) * 0.55 +
      (this.needs.curiosity / 100) * 0.35 +
      this.traits.playfulness * 0.25 -
      this.traits.independence * 0.25 -
      (distancePx > 420 ? 0.22 : 0);
    return interest > 0.38;
  }

  /**
   * Utility-based autonomous decision selector with cooldowns & hysteresis.
   * Every chosen intent arises from internal needs, personality traits & environment!
   */
  chooseIntent(ctx: {
    hasPlatforms: boolean;
    hasImages: boolean;
    isElevated: boolean;
    hasYarnGraph: boolean;
    hasYarnToy?: boolean;
    hasBoxProp?: boolean;
    hasFeatherProp?: boolean;
    hasCatnipProp?: boolean;
    hasCozySpot?: boolean;
    careEmergency: 'food' | 'water' | 'litter' | null;
    recentDomChange: boolean;
  }): UtilityIntent {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const n = this.needs;
    const t = this.traits;
    const phase = this.getCircadianPhase();
    const nightNapBoost = phase === 'night' ? 0.55 : phase === 'day' ? 0.12 : 0;
    const duskPlayBoost = phase === 'dusk' || phase === 'dawn' ? 0.28 : 0;

    const candidates: { intent: UtilityIntent; score: number; cooldownMs: number }[] = [
      {
        intent: 'nap',
        score: ((100 - n.energy) / 100) * 1.45 + (n.comfort / 100) * 0.25 + t.laziness * 0.3 + nightNapBoost,
        cooldownMs: 16000,
      },
      {
        intent: 'eat',
        score: (n.hunger / 100) * 1.35 + ((100 - n.energy) / 100) * 0.35 + (phase === 'dawn' ? 0.18 : 0),
        cooldownMs: 14000,
      },
      {
        intent: 'drink',
        score: (n.thirst / 100) * 1.3 + ((100 - n.energy) / 100) * 0.25,
        cooldownMs: 14000,
      },
      {
        intent: 'walk',
        score: 0.45 + (n.curiosity / 100) * 0.42 + (n.boredom / 100) * 0.35 + duskPlayBoost * 0.6,
        cooldownMs: 4500,
      },
      {
        intent: 'hop_platform',
        score: ctx.hasPlatforms
          ? 0.42 + (n.curiosity / 100) * 0.55 + t.curiosity * 0.32 + (ctx.recentDomChange ? 0.45 : 0)
          : -1,
        cooldownMs: 7000,
      },
      {
        intent: 'stair_step',
        score: ctx.hasPlatforms ? 0.35 + (n.curiosity / 100) * 0.45 + t.mischievousness * 0.22 : -1,
        cooldownMs: 10000,
      },
      {
        intent: 'peek_hide',
        score:
          ctx.hasImages || ctx.hasPlatforms
            ? 0.32 + (n.stress / 100) * 0.55 + t.mischievousness * 0.3 + (n.playfulness / 100) * 0.25
            : -1,
        cooldownMs: 13000,
      },
      {
        intent: 'climb',
        score: ctx.hasPlatforms && !ctx.isElevated ? 0.28 + (n.curiosity / 100) * 0.45 + t.courage * 0.25 : -1,
        cooldownMs: 14000,
      },
      {
        intent: 'hop_down',
        score: ctx.isElevated ? 0.38 + (n.boredom / 100) * 0.45 + (n.hunger > 55 || n.thirst > 55 ? 0.65 : 0) : -1,
        cooldownMs: 6500,
      },
      {
        intent: 'tail_chase',
        score: n.energy > 38 ? 0.35 + (n.playfulness / 100) * 0.65 + (n.boredom / 100) * 0.4 + t.mischievousness * 0.25 : -1,
        cooldownMs: 16000,
      },
      {
        intent: 'blep',
        score: (n.comfort / 100) * 0.65 + t.laziness * 0.3 + t.mischievousness * 0.18,
        cooldownMs: 18000,
      },
      {
        intent: 'thinking',
        score: (n.curiosity / 100) * 0.68 + t.curiosity * 0.25 + t.independence * 0.15,
        cooldownMs: 15000,
      },
      {
        intent: 'show_beans',
        score: (n.comfort / 100) * 0.58 + (n.trust / 100) * 0.38 + (n.affection / 100) * 0.25,
        cooldownMs: 18000,
      },
      {
        intent: 'screen_tap',
        score: (n.curiosity / 100) * 0.52 + (n.affection / 100) * 0.38 + t.sociability * 0.25,
        cooldownMs: 20000,
      },
      {
        intent: 'airplane_ears',
        score: (n.stress / 100) * 0.65 + t.independence * 0.28 + t.sensitivity * 0.22,
        cooldownMs: 20000,
      },
      {
        intent: 'radar_ears',
        score: (n.curiosity / 100) * 0.62 + t.sensitivity * 0.25 + (ctx.recentDomChange ? 0.45 : 0),
        cooldownMs: 15000,
      },
      {
        intent: 'yawn',
        score: ((100 - n.energy) / 100) * 0.9 + (n.comfort / 100) * 0.3 + t.laziness * 0.2,
        cooldownMs: 18000,
      },
      {
        intent: 'lip_lick',
        score: (n.comfort / 100) * 0.55 + (1 - n.hunger / 100) * 0.35,
        cooldownMs: 16000,
      },
      {
        intent: 'ekekek',
        score: (n.playfulness / 100) * 0.65 + (n.curiosity / 100) * 0.4 + t.playfulness * 0.15,
        cooldownMs: 18000,
      },
      {
        intent: 'head_shake',
        score: 0.35 + t.sensitivity * 0.25 + (n.boredom / 100) * 0.25,
        cooldownMs: 20000,
      },
      {
        intent: 'chin_rub',
        score: ctx.hasPlatforms ? (n.affection / 100) * 0.55 + (n.comfort / 100) * 0.42 + t.sociability * 0.2 : -1,
        cooldownMs: 18000,
      },
      {
        intent: 'sneeze',
        score: 0.3 + t.sensitivity * 0.3,
        cooldownMs: 28000,
      },
      {
        intent: 'spready_toes',
        score: (n.comfort / 100) * 0.68 + t.laziness * 0.25,
        cooldownMs: 16000,
      },
      {
        intent: 'belly_trap',
        score: (n.trust / 100) * 0.55 + (n.comfort / 100) * 0.45 + t.mischievousness * 0.2,
        cooldownMs: 20000,
      },
      {
        intent: 'bunny_kick',
        score: n.energy > 36 ? (n.playfulness / 100) * 0.68 + t.mischievousness * 0.25 : -1,
        cooldownMs: 18000,
      },
      {
        intent: 'slow_poke',
        score: ctx.hasPlatforms || ctx.recentDomChange ? (n.curiosity / 100) * 0.65 + t.courage * 0.2 : -1,
        cooldownMs: 16000,
      },
      {
        intent: 'air_biscuits',
        score: (n.comfort / 100) * 0.58 + (n.affection / 100) * 0.42,
        cooldownMs: 18000,
      },
      {
        intent: 'ear_wash',
        score: (n.comfort / 100) * 0.66 + t.independence * 0.22,
        cooldownMs: 16000,
      },
      {
        intent: 'tail_dangle',
        score: ctx.isElevated ? (n.comfort / 100) * 0.65 + t.laziness * 0.35 : -1,
        cooldownMs: 18000,
      },
      {
        intent: 'liquid_cat',
        score: (n.comfort / 100) * 0.62 + t.laziness * 0.4,
        cooldownMs: 20000,
      },
      {
        intent: 'tightrope',
        score: ctx.isElevated ? 0.45 + (n.curiosity / 100) * 0.45 + t.courage * 0.25 : -1,
        cooldownMs: 18000,
      },
      {
        intent: 'curtain_peek',
        score: 0.38 + (n.curiosity / 100) * 0.42 + t.mischievousness * 0.25,
        cooldownMs: 24000,
      },
      {
        intent: 'greebles',
        score: n.energy > 45 ? (n.boredom / 100) * 0.65 + t.mischievousness * 0.35 + (n.playfulness / 100) * 0.3 : -1,
        cooldownMs: 24000,
      },
      {
        intent: 'crab_walk',
        score: n.energy > 45 ? (n.playfulness / 100) * 0.72 + t.mischievousness * 0.32 : -1,
        cooldownMs: 20000,
      },
      {
        intent: 'croissant_nap',
        score: ((100 - n.energy) / 100) * 1.15 + (n.comfort / 100) * 0.4 + t.laziness * 0.3,
        cooldownMs: 22000,
      },
      {
        intent: 'box_trap',
        score: ctx.hasBoxProp ? 1.55 + t.curiosity * 0.35 : -1,
        cooldownMs: 6000,
      },
      {
        intent: 'chase_feather',
        score: ctx.hasFeatherProp && n.energy > 20 ? 1.5 + (n.playfulness / 100) * 0.4 : -1,
        cooldownMs: 3000,
      },
      {
        intent: 'catnip_rush',
        score: ctx.hasCatnipProp ? 1.7 : -1,
        cooldownMs: 5000,
      },
      {
        intent: 'scratch_post',
        score: ctx.hasPlatforms || n.stress > 20 ? 0.34 + (n.stress / 100) * 0.65 + (n.boredom / 100) * 0.35 + t.independence * 0.15 : -1,
        cooldownMs: 18000,
      },
      {
        intent: 'sniff_inspect',
        score: ctx.hasPlatforms || ctx.hasImages ? 0.36 + (n.curiosity / 100) * 0.6 + (ctx.recentDomChange ? 0.55 : 0) + t.curiosity * 0.22 : -1,
        cooldownMs: 12000,
      },
      {
        intent: 'sunbeam_nap',
        score: ctx.hasCozySpot ? ((100 - n.energy) / 100) * 1.15 + (n.comfort / 100) * 0.55 + t.laziness * 0.35 : -1,
        cooldownMs: 20000,
      },
      {
        intent: 'chase_yarn_toy',
        score: ctx.hasYarnToy && n.energy > 22 ? 1.25 + (n.playfulness / 100) * 0.55 : -1,
        cooldownMs: 4000,
      },
      {
        intent: 'zoomie',
        score: n.energy > 62 ? (n.playfulness / 100) * 0.72 + (n.boredom / 100) * 0.5 + t.mischievousness * 0.25 - 0.32 : -1,
        cooldownMs: 22000,
      },
      {
        intent: 'stalk',
        score: n.energy > 40 ? (n.playfulness / 100) * 0.6 + t.curiosity * 0.2 : -1,
        cooldownMs: 12000,
      },
      {
        intent: 'crouch',
        score: n.energy > 42 ? (n.playfulness / 100) * 0.55 + t.mischievousness * 0.22 : -1,
        cooldownMs: 14000,
      },
      {
        intent: 'groom',
        score: (n.comfort / 100) * 0.68 + t.independence * 0.22,
        cooldownMs: 15000,
      },
      {
        intent: 'loaf',
        score: (n.comfort / 100) * 0.62 + t.laziness * 0.35 + (ctx.isElevated ? 0.22 : 0),
        cooldownMs: 15000,
      },
      {
        intent: 'knead',
        score: (n.comfort / 100) * 0.48 + (n.affection / 100) * 0.32,
        cooldownMs: 18000,
      },
      {
        intent: 'stretch',
        score: 0.36 + (n.comfort / 100) * 0.32,
        cooldownMs: 16000,
      },
      {
        intent: 'back_sit',
        score: ctx.isElevated ? 0.44 + (n.curiosity / 100) * 0.32 : 0.18,
        cooldownMs: 15000,
      },
      {
        intent: 'yarn_play',
        score: ctx.hasYarnGraph && n.energy > 18 ? 1.55 + (n.playfulness / 100) * 0.65 : -1,
        cooldownMs: 3500,
      },
      {
        intent: 'idle',
        score: 0.4 + t.independence * 0.25,
        cooldownMs: 5000,
      },
    ];

    // Apply cooldown penalties & hysteresis (avoid jittering back to the exact same action)
    const viable = candidates
      .filter((c) => c.score > 0)
      .map((c) => {
        const until = this.cooldowns.get(c.intent) || 0;
        const onCd = now < until;
        const penalty = (onCd ? 0.55 : 0) + (c.intent === this.lastIntent ? 0.25 : 0);
        const jitter = (Math.random() - 0.5) * 0.18;
        return { ...c, finalScore: c.score - penalty + jitter };
      })
      .sort((a, b) => b.finalScore - a.finalScore);

    const chosen = viable[0] || { intent: 'idle' as UtilityIntent, cooldownMs: 5000 };
    this.lastIntent = chosen.intent;
    this.cooldowns.set(chosen.intent, now + chosen.cooldownMs);
    return chosen.intent;
  }
}
