import type { JumpPlan, PhysicsBody, PlaygroundSurface } from './types';

export const PHYSICS = {
  FIXED_DT: 1 / 60,
  GRAVITY: 1650,          // px/s^2 strictly downward (+Y)
  TERMINAL_VY: 1280,      // px/s max fall speed
  MASS: 4.2,              // kg (domestic cat)
  GROUND_ACCEL: 1050,     // px/s^2 smooth acceleration ramp
  GROUND_FRICTION: 12.0,  // s^-1 braking & turn traction
  AIR_DRAG: 0.45,         // s^-1 gentle aerodynamic drag
  MAX_JUMP_HEIGHT: 270,   // px realistic single feline vertical leap
  MAX_JUMP_VX: 440,       // px/s realistic horizontal launch speed
  MIN_LANDING_SPAN: 46,   // px minimum platform width to land safely
  CEILING_Y: 58,          // px keep clear of top viewport edge
  PAW_OFFSET: 10,         // px SVG paw-baseline offset from sprite bottom
} as const;

export interface WorldBounds {
  minX: number;
  maxX: number;
  minY: number;
  floorY: number;
}

export interface StepResult {
  landed: boolean;
  landedSurface: PlaygroundSurface | null;
  fellFromHeight: number;
  detachedFromEdge: boolean;
  hitWall: boolean;
}

/**
 * Fixed-timestep 2.5D Physics Engine for Noir.
 * Gravity always pulls downward (+Y). Cats never teleport, float without support,
 * pass through solid platforms, or snap velocity instantaneously.
 */
export class PhysicsEngine {
  private accumulator = 0;

  createBody(x: number, y: number, width: number, height: number): PhysicsBody {
    return {
      x,
      y,
      prevX: x,
      prevY: y,
      z: 0,
      vx: 0,
      vy: 0,
      width,
      height,
      mass: PHYSICS.MASS,
      onGround: true,
      support: null,
      normalX: 0,
      normalY: -1,
      fallStartY: y,
      facingLeft: false,
    };
  }

  /**
   * Solve an exact ballistic jump trajectory from `body` to `(destX, destY)`.
   * Returns `null` if the jump violates feline jump height, horizontal launch speed,
   * landing space, or ceiling clearance — forcing Navigation to re-route or abandon.
   */
  solveJumpTrajectory(
    body: PhysicsBody,
    destX: number,
    destY: number,
    target: PlaygroundSurface | null,
    extraClearance = 34
  ): JumpPlan | null {
    if (target && target.width < PHYSICS.MIN_LANDING_SPAN) return null;

    const dy = destY - body.y; // negative = jumping UP, positive = jumping DOWN
    const climbNeeded = Math.max(0, -dy);
    if (climbNeeded > PHYSICS.MAX_JUMP_HEIGHT) return null;

    const rise = Math.min(PHYSICS.MAX_JUMP_HEIGHT + 24, Math.max(36, climbNeeded + extraClearance));
    const peakY = body.y - rise;
    if (peakY < PHYSICS.CEILING_Y - 22) return null;

    const vy = -Math.sqrt(2 * PHYSICS.GRAVITY * rise);
    const disc = vy * vy + 2 * PHYSICS.GRAVITY * dy;
    if (disc < 0) return null;

    const flightTime = (-vy + Math.sqrt(disc)) / PHYSICS.GRAVITY;
    if (flightTime < 0.14 || flightTime > 1.65) return null;

    const dx = destX - body.x;
    const vx = dx / flightTime;
    if (Math.abs(vx) > PHYSICS.MAX_JUMP_VX) return null;

    return {
      target,
      destX,
      destY,
      vx,
      vy,
      flightTime,
      peakY,
    };
  }

  /**
   * Apply smooth momentum-preserving horizontal steering while grounded.
   * Prevents instant snaps and creates believable start/turn/stop physics.
   */
  steerHorizontal(body: PhysicsBody, desiredVx: number, dt: number, accelScale = 1): void {
    const accel = PHYSICS.GROUND_ACCEL * accelScale;
    const diff = desiredVx - body.vx;
    const maxStep = accel * dt;
    if (Math.abs(diff) <= maxStep) {
      body.vx = desiredVx;
    } else {
      body.vx += Math.sign(diff) * maxStep;
    }
    if (Math.abs(body.vx) > 6) {
      body.facingLeft = body.vx < 0;
    }
  }

  /** Apply natural ground friction braking when idle or recovering from a landing */
  applyGroundFriction(body: PhysicsBody, dt: number): void {
    const damping = Math.exp(-PHYSICS.GROUND_FRICTION * dt);
    body.vx *= damping;
    if (Math.abs(body.vx) < 2) body.vx = 0;
  }

  /** Launch body along a validated ballistic jump plan */
  launch(body: PhysicsBody, plan: JumpPlan): void {
    body.onGround = false;
    body.support = null;
    body.fallStartY = body.y;
    body.vx = plan.vx;
    body.vy = plan.vy;
    if (Math.abs(plan.vx) > 4) body.facingLeft = plan.vx < 0;
  }

  /** Advance fixed-timestep simulation and return interpolation alpha [0..1] */
  advance(
    frameDt: number,
    body: PhysicsBody,
    bounds: WorldBounds,
    surfaces: PlaygroundSurface[],
    opts: {
      ignoreGravity?: boolean;
      preferredSurfaceId?: string | null;
      allowDropThroughId?: string | null;
      desiredVx?: number | null;
      accelScale?: number;
      onSubStep?: (dt: number) => void;
    }
  ): { alpha: number; result: StepResult } {
    const clampedFrameDt = Math.min(0.05, Math.max(0, frameDt));
    this.accumulator += clampedFrameDt;

    const aggregate: StepResult = {
      landed: false,
      landedSurface: null,
      fellFromHeight: 0,
      detachedFromEdge: false,
      hitWall: false,
    };

    let steps = 0;
    while (this.accumulator >= PHYSICS.FIXED_DT && steps < 4) {
      this.accumulator -= PHYSICS.FIXED_DT;
      steps++;
      opts.onSubStep?.(PHYSICS.FIXED_DT);
      const r = this.stepOnce(PHYSICS.FIXED_DT, body, bounds, surfaces, opts);
      if (r.landed) {
        aggregate.landed = true;
        aggregate.landedSurface = r.landedSurface;
        aggregate.fellFromHeight = Math.max(aggregate.fellFromHeight, r.fellFromHeight);
      }
      if (r.detachedFromEdge) aggregate.detachedFromEdge = true;
      if (r.hitWall) aggregate.hitWall = true;
    }

    return {
      alpha: Math.max(0, Math.min(1, this.accumulator / PHYSICS.FIXED_DT)),
      result: aggregate,
    };
  }

  private stepOnce(
    dt: number,
    body: PhysicsBody,
    bounds: WorldBounds,
    surfaces: PlaygroundSurface[],
    opts: {
      ignoreGravity?: boolean;
      preferredSurfaceId?: string | null;
      allowDropThroughId?: string | null;
      desiredVx?: number | null;
      accelScale?: number;
    }
  ): StepResult {
    body.prevX = body.x;
    body.prevY = body.y;

    const out: StepResult = {
      landed: false,
      landedSurface: null,
      fellFromHeight: 0,
      detachedFromEdge: false,
      hitWall: false,
    };

    if (opts.ignoreGravity) return out;

    if (body.onGround) {
      // Steering or ground friction
      if (opts.desiredVx !== undefined && opts.desiredVx !== null) {
        this.steerHorizontal(body, opts.desiredVx, dt, opts.accelScale ?? 1);
      } else {
        this.applyGroundFriction(body, dt);
      }

      body.x += body.vx * dt;

      // Keep inside viewport walls
      if (body.x < bounds.minX) {
        body.x = bounds.minX;
        body.vx = 0;
        out.hitWall = true;
      } else if (body.x > bounds.maxX) {
        body.x = bounds.maxX;
        body.vx = 0;
        out.hitWall = true;
      }

      // Validate current support surface — if walked off edge or surface vanished, gravity takes over!
      if (body.support) {
        const s = surfaces.find((item) => item.id === body.support?.id);
        const footCenter = body.x + body.width * 0.5;
        if (!s || footCenter < s.rawLeft - 4 || footCenter > s.rawRight + 4) {
          body.support = null;
          body.onGround = false;
          body.fallStartY = body.y;
          body.vy = 0;
          out.detachedFromEdge = true;
        } else {
          body.support = s;
          body.y = s.standY;
        }
      } else if (body.y < bounds.floorY - 6) {
        // Anti-teleport invariant: NEVER snap from elevated space to floor! Gravity must pull Noir down.
        body.onGround = false;
        body.fallStartY = body.y;
        body.vy = Math.max(0, body.vy);
        out.detachedFromEdge = true;
      } else {
        // Standing on viewport floor
        body.y = bounds.floorY;
      }
      return out;
    }

    // AIRBORNE: Strictly downward gravity + gentle air drag + terminal velocity!
    body.vy = Math.min(PHYSICS.TERMINAL_VY, body.vy + PHYSICS.GRAVITY * dt);
    body.vx *= Math.exp(-PHYSICS.AIR_DRAG * dt);

    body.x += body.vx * dt;
    body.y += body.vy * dt;

    // Wall bounce damping
    if (body.x <= bounds.minX) {
      body.x = bounds.minX;
      body.vx = Math.abs(body.vx) * 0.35;
      out.hitWall = true;
    } else if (body.x >= bounds.maxX) {
      body.x = bounds.maxX;
      body.vx = -Math.abs(body.vx) * 0.35;
      out.hitWall = true;
    }

    // Top ceiling clamp
    if (body.y < bounds.minY) {
      body.y = bounds.minY;
      if (body.vy < 0) body.vy = 0;
    }

    // Swept top-surface solid collision detection while descending (vy >= 0)
    if (body.vy >= 0) {
      const footCenter = body.x + body.width * 0.5;
      let hitSurface: PlaygroundSurface | null = null;

      for (const s of surfaces) {
        if (s.id === opts.allowDropThroughId) continue;
        if (footCenter < s.rawLeft - 6 || footCenter > s.rawRight + 6) continue;
        if (body.prevY <= s.standY + 12 && body.y >= s.standY) {
          if (!hitSurface || s.standY < hitSurface.standY || s.id === opts.preferredSurfaceId) {
            hitSurface = s;
            if (s.id === opts.preferredSurfaceId) break;
          }
        }
      }

      if (hitSurface) {
        const fell = Math.max(0, hitSurface.standY - body.fallStartY);
        body.y = hitSurface.standY;
        body.vy = 0;
        body.vx *= 0.35; // momentum carries slightly into landing friction
        body.onGround = true;
        body.support = hitSurface;
        body.normalX = 0;
        body.normalY = -1;
        out.landed = true;
        out.landedSurface = hitSurface;
        out.fellFromHeight = fell;
        return out;
      }
    }

    // Viewport floor collision
    if (body.y >= bounds.floorY) {
      const fell = Math.max(0, bounds.floorY - body.fallStartY);
      body.y = bounds.floorY;
      body.vy = 0;
      body.vx *= 0.35;
      body.onGround = true;
      body.support = null;
      body.normalX = 0;
      body.normalY = -1;
      out.landed = true;
      out.landedSurface = null;
      out.fellFromHeight = fell;
    }

    return out;
  }

  /**
   * Compute height above nearest solid surface directly beneath Noir's paws
   * for accurate 2.5D contact shadow scaling & softness.
   */
  heightAboveGround(body: PhysicsBody, floorY: number, surfaces: PlaygroundSurface[]): number {
    if (body.onGround) return 0;
    const footCenter = body.x + body.width * 0.5;
    let groundY = floorY;
    for (const s of surfaces) {
      if (footCenter >= s.rawLeft - 4 && footCenter <= s.rawRight + 4 && s.standY >= body.y - 4) {
        if (s.standY < groundY) groundY = s.standY;
      }
    }
    return Math.max(0, groundY - body.y);
  }
}
