export type SurfaceKind = 'platform' | 'resting_spot' | 'poi' | 'climbable';

export interface PlaygroundSurface {
  id: string;
  el: HTMLElement;
  kind: SurfaceKind;
  semantic: 'navbar' | 'card' | 'image' | 'text' | 'panel' | 'code';
  /** Top edge of the solid element in viewport px */
  top: number;
  bottom: number;
  /** Usable horizontal left/right range for cat top-left X */
  left: number;
  right: number;
  /** Raw element bounding box left/right for collision & edge checks */
  rawLeft: number;
  rawRight: number;
  width: number;
  height: number;
  /** Standing cat top-left Y when paws rest cleanly on this surface */
  standY: number;
  /** Stable signature for favorite-spot memory */
  signature: string;
}

export interface PhysicsBody {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  /** Visual depth layer: -1 (peeking behind), 0 (standard foreground), 1 (close foreground) */
  z: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  mass: number;
  onGround: boolean;
  /** Currently supporting DOM surface, or null when standing on viewport floor / airborne */
  support: PlaygroundSurface | null;
  /** Surface normal of current support (always (0, -1) on flat horizontal platforms) */
  normalX: number;
  normalY: number;
  fallStartY: number;
  facingLeft: boolean;
}

export interface JumpPlan {
  target: PlaygroundSurface | null;
  destX: number;
  destY: number;
  vx: number;
  vy: number;
  flightTime: number;
  peakY: number;
}

export interface NavStep {
  surface: PlaygroundSurface;
  plan: JumpPlan;
}

export interface NeedsState {
  energy: number;      // 0..100
  hunger: number;      // 0..100 (higher = hungrier)
  thirst: number;      // 0..100 (higher = thirstier)
  curiosity: number;   // 0..100
  playfulness: number; // 0..100
  boredom: number;     // 0..100
  comfort: number;     // 0..100
  stress: number;      // 0..100
  trust: number;       // 0..100
  affection: number;   // 0..100
}

export interface PersonalityTraits {
  curiosity: number;       // 0..1
  courage: number;         // 0..1
  sociability: number;     // 0..1
  independence: number;    // 0..1
  playfulness: number;     // 0..1
  laziness: number;        // 0..1
  mischievousness: number; // 0..1
  sensitivity: number;     // 0..1
}

export interface MemoryState {
  traits: PersonalityTraits;
  needs: NeedsState;
  favoriteSpots: Record<string, number>;
  petCount: number;
  playCount: number;
  lastSeenMs: number;
}

export type UtilityIntent =
  | 'walk'
  | 'zoomie'
  | 'hop_platform'
  | 'stair_step'
  | 'peek_hide'
  | 'climb'
  | 'hop_down'
  | 'stalk'
  | 'crouch'
  | 'tail_chase'
  | 'scratch_post'
  | 'sniff_inspect'
  | 'sunbeam_nap'
  | 'startle'
  | 'chase_yarn_toy'
  | 'blep'
  | 'thinking'
  | 'show_beans'
  | 'screen_tap'
  | 'airplane_ears'
  | 'radar_ears'
  | 'yawn'
  | 'lip_lick'
  | 'ekekek'
  | 'head_shake'
  | 'chin_rub'
  | 'sneeze'
  | 'spready_toes'
  | 'belly_trap'
  | 'bunny_kick'
  | 'slow_poke'
  | 'air_biscuits'
  | 'ear_wash'
  | 'box_trap'
  | 'tail_dangle'
  | 'liquid_cat'
  | 'tightrope'
  | 'curtain_peek'
  | 'scroll_ride'
  | 'greebles'
  | 'crab_walk'
  | 'croissant_nap'
  | 'reading_buddy'
  | 'chase_feather'
  | 'catnip_rush'
  | 'eat'
  | 'drink'
  | 'use_litter'
  | 'nap'
  | 'loaf'
  | 'groom'
  | 'knead'
  | 'stretch'
  | 'back_sit'
  | 'yarn_play'
  | 'idle';
