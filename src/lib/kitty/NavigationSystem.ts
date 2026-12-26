import { PhysicsEngine } from './PhysicsEngine';
import type { JumpPlan, NavStep, PhysicsBody, PlaygroundSurface } from './types';

/**
 * Dynamic Platform Navigation & Reachability Planner.
 * Evaluates scanned webpage surfaces against PhysicsEngine's ballistic solver
 * to plan 1-hop or 2-hop reachable jumps and reject physically impossible leaps.
 */
export class NavigationSystem {
  constructor(private physics: PhysicsEngine) {}

  /** Choose a safe landing X inside a target surface, biased gently toward current X */
  private pickLandingX(body: PhysicsBody, surface: PlaygroundSurface): number {
    const clampedCurrent = Math.max(surface.left, Math.min(surface.right, body.x));
    const jitter = (Math.random() - 0.5) * Math.min(90, surface.right - surface.left);
    return Math.max(surface.left, Math.min(surface.right, clampedCurrent + jitter));
  }

  /** Find all physically reachable 1-hop surfaces from Noir's current position */
  findReachableTargets(
    body: PhysicsBody,
    surfaces: PlaygroundSurface[],
    filter?: (s: PlaygroundSurface) => boolean
  ): NavStep[] {
    const steps: NavStep[] = [];
    for (const s of surfaces) {
      if (body.support && s.id === body.support.id) continue;
      if (Math.abs(s.standY - body.y) < 22) continue;
      if (filter && !filter(s)) continue;

      const destX = this.pickLandingX(body, s);
      const plan = this.physics.solveJumpTrajectory(body, destX, s.standY, s, 32);
      if (plan) {
        steps.push({ surface: s, plan });
      }
    }
    return steps;
  }

  /**
   * Plan a physically reachable jump to a preferred surface kind (e.g. resting_spot, poi/image, or any platform).
   * If direct jump to a high surface is unreachable, tries a 2-hop intermediate stepping stone!
   */
  planPlatformHop(
    body: PhysicsBody,
    surfaces: PlaygroundSurface[],
    opts?: {
      preferKind?: PlaygroundSurface['kind'];
      preferSemantic?: PlaygroundSurface['semantic'];
      preferSignatures?: Record<string, number>;
      direction?: 'up' | 'down' | 'any';
    }
  ): NavStep[] | null {
    const dirFilter = (s: PlaygroundSurface) => {
      if (opts?.direction === 'up') return s.standY < body.y - 24;
      if (opts?.direction === 'down') return s.standY > body.y + 24;
      return true;
    };

    const direct = this.findReachableTargets(body, surfaces, dirFilter);
    if (!direct.length) return null;

    // Score reachable platforms by preference, favorite spot memory & moderate jump comfort
    const scored = direct.map((step) => {
      let score = 1 + Math.random() * 0.45;
      if (opts?.preferKind && step.surface.kind === opts.preferKind) score += 1.4;
      if (opts?.preferSemantic && step.surface.semantic === opts.preferSemantic) score += 1.5;
      const favBonus = opts?.preferSignatures?.[step.surface.signature] || 0;
      score += Math.min(1.8, favBonus * 0.35);
      // Prefer comfortable jumps over extreme edge-of-envelope leaps
      const dist = Math.hypot(step.plan.destX - body.x, step.plan.destY - body.y);
      score -= dist / 900;
      return { step, score };
    });

    scored.sort((a, b) => b.score - a.score);
    const first = scored[0].step;

    // Optional 2-hop stairway chain if climbing upward onto another reachable platform above `first`
    if (opts?.direction === 'up') {
      const ghost: PhysicsBody = {
        ...body,
        x: first.plan.destX,
        y: first.plan.destY,
        support: first.surface,
        onGround: true,
      };
      const secondHops = this.findReachableTargets(ghost, surfaces, (s) => s.standY < ghost.y - 28);
      if (secondHops.length && Math.random() < 0.55) {
        const second = secondHops[Math.floor(Math.random() * secondHops.length)];
        return [first, second];
      }
    }

    return [first];
  }

  /** Plan a clean safe drop/hop down to a lower platform or viewport floor */
  planDropDown(body: PhysicsBody, floorY: number, surfaces: PlaygroundSurface[]): JumpPlan {
    // Prefer stepping onto a lower platform if one exists below
    const lower = this.findReachableTargets(body, surfaces, (s) => s.standY > body.y + 28);
    if (lower.length && Math.random() < 0.6) {
      lower.sort((a, b) => a.surface.standY - b.surface.standY);
      return lower[0].plan;
    }

    const dir = body.x > window.innerWidth * 0.5 ? -1 : 1;
    const destX = Math.max(12, Math.min(window.innerWidth - body.width - 12, body.x + dir * (65 + Math.random() * 55)));
    const solved = this.physics.solveJumpTrajectory(body, destX, floorY, null, 28);
    if (solved) return solved;

    return {
      target: null,
      destX,
      destY: floorY,
      vx: dir * 90,
      vy: -190,
      flightTime: 0.7,
      peakY: body.y - 25,
    };
  }
}
