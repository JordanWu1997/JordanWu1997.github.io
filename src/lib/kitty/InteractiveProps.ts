import { PHYSICS } from './PhysicsEngine';
import type { PlaygroundSurface } from './types';

export interface BoxPropState {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  width: number;
  height: number;
  onGround: boolean;
  occupied: boolean;
}

export interface FeatherPropState {
  active: boolean;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  swayPhase: number;
}

export interface CatnipPropState {
  active: boolean;
  x: number;
  y: number;
  expiresAt: number;
}

export interface FallingCupProp {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  expiresAt: number;
}

/**
 * Interactive 2.5D Playground Props for Noir — all governed by the same downward gravity (+1650 px/s^2):
 * 1) Cardboard Box Trap ("If I fits, I sits")
 * 2) Spring-Physics Feather Wand (pendulum arc above cursor for high-jump acrobatics)
 * 3) Catnip Pinch (temporary euphoric rolling, bleps & zoomies)
 * 4) Knock-Off Desk Cup Prop (Noir stares you dead in the eye & bats a cup off a card!)
 */
export class InteractiveProps {
  readonly box: BoxPropState = {
    active: false,
    x: 240,
    y: 180,
    vy: 0,
    width: 74,
    height: 44,
    onGround: false,
    occupied: false,
  };

  readonly feather: FeatherPropState = {
    active: false,
    x: 320,
    y: 220,
    targetX: 320,
    targetY: 220,
    swayPhase: 0,
  };

  readonly catnip: CatnipPropState = {
    active: false,
    x: 280,
    y: 420,
    expiresAt: 0,
  };

  readonly cup: FallingCupProp = {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    vrot: 0,
    expiresAt: 0,
  };

  private boxEl: HTMLElement | null = null;
  private featherEl: HTMLElement | null = null;
  private catnipEl: HTMLElement | null = null;
  private cupEl: HTMLElement | null = null;

  mount(els: {
    box: HTMLElement | null;
    feather: HTMLElement | null;
    catnip: HTMLElement | null;
    cup: HTMLElement | null;
  }): void {
    this.boxEl = els.box;
    this.featherEl = els.feather;
    this.catnipEl = els.catnip;
    this.cupEl = els.cup;
  }

  toggleBox(on?: boolean): boolean {
    const next = on !== undefined ? on : !this.box.active;
    this.box.active = next;
    this.box.occupied = false;
    if (next && typeof window !== 'undefined') {
      this.box.x = Math.max(70, Math.min(window.innerWidth - 130, window.innerWidth * 0.48));
      this.box.y = Math.max(100, window.innerHeight * 0.35);
      this.box.vy = 0;
      this.box.onGround = false;
      this.boxEl?.classList.remove('hidden');
      this.renderBox();
    } else {
      this.boxEl?.classList.add('hidden');
    }
    return this.box.active;
  }

  toggleFeather(on?: boolean): boolean {
    const next = on !== undefined ? on : !this.feather.active;
    this.feather.active = next;
    if (next && typeof window !== 'undefined') {
      this.feather.x = window.innerWidth * 0.5;
      this.feather.y = Math.max(120, window.innerHeight * 0.45);
      this.feather.targetX = this.feather.x;
      this.feather.targetY = this.feather.y;
      this.featherEl?.classList.remove('hidden');
      this.renderFeather();
    } else {
      this.featherEl?.classList.add('hidden');
    }
    return this.feather.active;
  }

  aimFeather(mx: number, my: number): void {
    if (!this.feather.active) return;
    this.feather.targetX = mx;
    this.feather.targetY = Math.max(74, my - 26);
  }

  dropCatnip(x: number, y: number): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.catnip.active = true;
    this.catnip.x = x;
    this.catnip.y = y;
    this.catnip.expiresAt = now + 14000;
    if (this.catnipEl) {
      this.catnipEl.classList.remove('hidden');
      this.catnipEl.style.transform = `translate3d(${Math.round(x - 18)}px, ${Math.round(y - 12)}px, 0)`;
    }
  }

  spawnKnockedCup(x: number, y: number, dirX: number): void {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.cup.active = true;
    this.cup.x = x;
    this.cup.y = y;
    this.cup.vx = (dirX >= 0 ? 1 : -1) * (135 + Math.random() * 65);
    this.cup.vy = -125;
    this.cup.rot = 0;
    this.cup.vrot = (dirX >= 0 ? 1 : -1) * 420;
    this.cup.expiresAt = now + 4200;
    this.cupEl?.classList.remove('hidden');
    this.renderCup();
  }

  step(dt: number, surfaces: PlaygroundSurface[]): void {
    if (typeof window === 'undefined') return;
    const now = performance.now();

    // 1. Cardboard Box gravity & solid landing
    if (this.box.active && !this.box.onGround) {
      const prevBottom = this.box.y + this.box.height;
      this.box.vy = Math.min(PHYSICS.TERMINAL_VY, this.box.vy + PHYSICS.GRAVITY * dt);
      this.box.y += this.box.vy * dt;
      const cx = this.box.x + this.box.width * 0.5;
      for (const s of surfaces) {
        if (cx >= s.rawLeft && cx <= s.rawRight && prevBottom <= s.top + 10 && this.box.y + this.box.height >= s.top) {
          this.box.y = s.top - this.box.height;
          this.box.vy = 0;
          this.box.onGround = true;
          break;
        }
      }
      const floor = window.innerHeight - this.box.height - 6;
      if (!this.box.onGround && this.box.y >= floor) {
        this.box.y = floor;
        this.box.vy = 0;
        this.box.onGround = true;
      }
      this.renderBox();
    }

    // 2. Spring-damped Feather Wand pendulum sway
    if (this.feather.active) {
      this.feather.swayPhase += dt * 5.2;
      const swayX = Math.sin(this.feather.swayPhase) * 18;
      const swayY = Math.cos(this.feather.swayPhase * 0.85) * 9;
      this.feather.x += (this.feather.targetX + swayX - this.feather.x) * Math.min(1, dt * 8.5);
      this.feather.y += (this.feather.targetY + swayY - this.feather.y) * Math.min(1, dt * 8.5);
      this.renderFeather();
    }

    // 3. Catnip expiration
    if (this.catnip.active && now > this.catnip.expiresAt) {
      this.catnip.active = false;
      this.catnipEl?.classList.add('hidden');
    }

    // 4. Knocked-off Cup parabolic tumble & floor bounce
    if (this.cup.active) {
      if (now > this.cup.expiresAt) {
        this.cup.active = false;
        this.cupEl?.classList.add('hidden');
      } else {
        this.cup.vy = Math.min(PHYSICS.TERMINAL_VY, this.cup.vy + PHYSICS.GRAVITY * dt);
        this.cup.x += this.cup.vx * dt;
        this.cup.y += this.cup.vy * dt;
        this.cup.rot += this.cup.vrot * dt;
        const floor = window.innerHeight - 22;
        if (this.cup.y >= floor) {
          this.cup.y = floor;
          if (Math.abs(this.cup.vy) > 90) {
            this.cup.vy = -this.cup.vy * 0.38;
            this.cup.vx *= 0.65;
            this.cup.vrot *= 0.55;
          } else {
            this.cup.vy = 0;
            this.cup.vx *= Math.exp(-5 * dt);
            this.cup.vrot *= Math.exp(-6 * dt);
          }
        }
        this.renderCup();
      }
    }
  }

  private renderBox(): void {
    if (!this.boxEl) return;
    this.boxEl.style.transform = `translate3d(${Math.round(this.box.x)}px, ${Math.round(this.box.y)}px, 0)`;
  }

  private renderFeather(): void {
    if (!this.featherEl) return;
    const swayDeg = Math.round(Math.sin(this.feather.swayPhase) * 16);
    this.featherEl.style.transform = `translate3d(${Math.round(this.feather.x - 16)}px, ${Math.round(this.feather.y - 16)}px, 0) rotate(${swayDeg}deg)`;
  }

  private renderCup(): void {
    if (!this.cupEl) return;
    this.cupEl.style.transform = `translate3d(${Math.round(this.cup.x - 12)}px, ${Math.round(this.cup.y - 12)}px, 0) rotate(${Math.round(this.cup.rot)}deg)`;
  }
}
