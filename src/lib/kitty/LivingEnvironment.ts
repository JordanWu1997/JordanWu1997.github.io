import { PHYSICS } from './PhysicsEngine';
import type { PlaygroundSurface } from './types';

export interface YarnBallState {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rot: number;
  dragging: boolean;
}

export interface CozySpot {
  x: number;
  y: number;
  width: number;
  mode: 'sunbeam' | 'starry';
  surface: PlaygroundSurface | null;
}

/**
 * Interactive 2.5D Living Environment for Noir:
 * 1) Physics-governed draggable & tossable Yarn Ball toy (obeys same downward gravity + card/floor bounces!)
 * 2) Theme-synced Cozy Resting Spot (warm golden Sunbeam in Atelier Paper vs subtle Starry Perch in Observatory Night)
 */
export class LivingEnvironment {
  readonly yarn: YarnBallState = {
    active: false,
    x: 240,
    y: 260,
    vx: 0,
    vy: 0,
    radius: 14,
    rot: 0,
    dragging: false,
  };

  private yarnEl: HTMLElement | null = null;
  private spotEl: HTMLElement | null = null;
  private lastDragX = 0;
  private lastDragY = 0;
  private lastDragTs = 0;
  private activeSpot: CozySpot | null = null;
  private spotRefreshTs = 0;

  mount(yarnEl: HTMLElement | null, spotEl: HTMLElement | null): void {
    this.yarnEl = yarnEl;
    this.spotEl = spotEl;
    if (!yarnEl || typeof window === 'undefined') return;

    yarnEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      this.yarn.dragging = true;
      this.yarn.vx = 0;
      this.yarn.vy = 0;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.lastDragTs = performance.now();
      try {
        yarnEl.setPointerCapture(e.pointerId);
      } catch {}
    });

    yarnEl.addEventListener('pointermove', (e) => {
      if (!this.yarn.dragging) return;
      const now = performance.now();
      const dt = Math.max(0.008, (now - this.lastDragTs) / 1000);
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.yarn.x = Math.max(this.yarn.radius + 6, Math.min(window.innerWidth - this.yarn.radius - 6, e.clientX));
      this.yarn.y = Math.max(66, Math.min(window.innerHeight - this.yarn.radius - 8, e.clientY));
      this.yarn.vx = Math.max(-720, Math.min(720, (dx / dt) * 0.55));
      this.yarn.vy = Math.max(-720, Math.min(720, (dy / dt) * 0.55));
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.lastDragTs = now;
      this.renderYarn();
    });

    const release = (e: PointerEvent) => {
      if (!this.yarn.dragging) return;
      this.yarn.dragging = false;
      try {
        yarnEl.releasePointerCapture(e.pointerId);
      } catch {}
    };
    yarnEl.addEventListener('pointerup', release);
    yarnEl.addEventListener('pointercancel', release);
  }

  toggleYarn(on?: boolean): boolean {
    const next = on !== undefined ? on : !this.yarn.active;
    this.yarn.active = next;
    if (next && typeof window !== 'undefined') {
      this.yarn.x = Math.max(80, Math.min(window.innerWidth - 80, window.innerWidth * 0.55));
      this.yarn.y = Math.max(110, window.innerHeight * 0.35);
      this.yarn.vx = (Math.random() < 0.5 ? -1 : 1) * (120 + Math.random() * 90);
      this.yarn.vy = -120;
      this.yarn.dragging = false;
      this.yarnEl?.classList.remove('hidden');
      this.renderYarn();
    } else {
      this.yarn.dragging = false;
      this.yarnEl?.classList.add('hidden');
    }
    return this.yarn.active;
  }

  /** Noir bats the yarn ball with real impulse so it arcs & rolls across cards/floor! */
  batYarn(dirX: number, strength = 1): void {
    if (!this.yarn.active || this.yarn.dragging) return;
    const sign = dirX >= 0 ? 1 : -1;
    this.yarn.vx = sign * (240 + Math.random() * 160) * strength;
    this.yarn.vy = -(210 + Math.random() * 140) * strength;
  }

  /** Advance yarn ball physics (downward gravity, solid card landings, bounce & rolling friction) */
  stepYarn(dt: number, surfaces: PlaygroundSurface[]): void {
    if (!this.yarn.active || this.yarn.dragging || typeof window === 'undefined') return;
    const r = this.yarn.radius;
    const prevBottom = this.yarn.y + r;

    this.yarn.vy = Math.min(PHYSICS.TERMINAL_VY, this.yarn.vy + PHYSICS.GRAVITY * dt);
    this.yarn.x += this.yarn.vx * dt;
    this.yarn.y += this.yarn.vy * dt;
    this.yarn.rot += (this.yarn.vx * dt * 180) / (Math.PI * r);

    // Wall bounces
    if (this.yarn.x < r + 6) {
      this.yarn.x = r + 6;
      this.yarn.vx = Math.abs(this.yarn.vx) * 0.68;
    } else if (this.yarn.x > window.innerWidth - r - 6) {
      this.yarn.x = window.innerWidth - r - 6;
      this.yarn.vx = -Math.abs(this.yarn.vx) * 0.68;
    }

    // Solid DOM platform top bounces
    if (this.yarn.vy >= 0) {
      for (const s of surfaces) {
        if (this.yarn.x < s.rawLeft || this.yarn.x > s.rawRight) continue;
        if (prevBottom <= s.top + 10 && this.yarn.y + r >= s.top) {
          this.yarn.y = s.top - r;
          if (Math.abs(this.yarn.vy) > 95) {
            this.yarn.vy = -this.yarn.vy * 0.48;
          } else {
            this.yarn.vy = 0;
          }
          this.yarn.vx *= Math.exp(-2.4 * dt);
          if (Math.abs(this.yarn.vx) < 3) this.yarn.vx = 0;
          this.renderYarn();
          return;
        }
      }
    }

    // Floor bounce & rolling friction
    const floor = window.innerHeight - r - 8;
    if (this.yarn.y >= floor) {
      this.yarn.y = floor;
      if (Math.abs(this.yarn.vy) > 95) {
        this.yarn.vy = -this.yarn.vy * 0.52;
      } else {
        this.yarn.vy = 0;
      }
      this.yarn.vx *= Math.exp(-2.2 * dt);
      if (Math.abs(this.yarn.vx) < 3) this.yarn.vx = 0;
    }

    this.renderYarn();
  }

  private renderYarn(): void {
    if (!this.yarnEl) return;
    const x = Math.round(this.yarn.x - this.yarn.radius);
    const y = Math.round(this.yarn.y - this.yarn.radius);
    this.yarnEl.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${Math.round(this.yarn.rot)}deg)`;
  }

  /**
   * Maintain a subtle theme-synced cozy resting spot:
   * - Light mode (Atelier Paper): warm golden sunbeam patch
   * - Dark mode (Observatory Night): subtle starry moonlit perch shimmer
   */
  updateCozySpot(surfaces: PlaygroundSurface[], showVisual: boolean, isPhone: boolean): CozySpot | null {
    if (typeof document === 'undefined' || typeof window === 'undefined' || isPhone) {
      this.spotEl?.classList.add('hidden');
      this.activeSpot = null;
      return null;
    }
    const now = performance.now();
    const isDark = document.documentElement.classList.contains('dark');
    const mode: 'sunbeam' | 'starry' = isDark ? 'starry' : 'sunbeam';

    if (!this.activeSpot || this.activeSpot.mode !== mode || now - this.spotRefreshTs > 6000) {
      this.spotRefreshTs = now;
      const resting = surfaces.filter((s) => (s.kind === 'resting_spot' || s.semantic === 'card') && s.width >= 160);
      const chosen = resting.length ? resting[0] : null;
      if (chosen) {
        this.activeSpot = {
          x: Math.round((chosen.left + chosen.right) * 0.5),
          y: chosen.top,
          width: Math.min(130, Math.round(chosen.width * 0.45)),
          mode,
          surface: chosen,
        };
      } else {
        this.activeSpot = {
          x: Math.round(window.innerWidth * 0.72),
          y: window.innerHeight - 10,
          width: 118,
          mode,
          surface: null,
        };
      }
    }

    // Never render a floating visual halo/glow overlay on the page — keep only logical resting coordinates
    if (this.spotEl) {
      this.spotEl.classList.add('hidden');
    }
    return this.activeSpot;
  }

  getCozySpot(): CozySpot | null {
    return this.activeSpot;
  }
}
