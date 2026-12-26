import { PHYSICS } from './PhysicsEngine';
import type { PlaygroundSurface, SurfaceKind } from './types';

const SURFACE_SELECTORS = [
  '.site-header',
  '.card',
  'article',
  '.surface-panel',
  'figure',
  'main img',
  'main pre',
  'main blockquote',
  'main h1',
  'main h2',
  'main h3',
].join(', ');

/**
 * Semantic DOM Playground Scanner.
 * Uses ResizeObserver, MutationObserver, and debounced scroll/resize events
 * to map visible webpage geometry into clean, deduplicated physical surfaces
 * without layout thrashing inside requestAnimationFrame.
 */
export class EnvironmentScanner {
  private surfaces: PlaygroundSurface[] = [];
  private dirty = true;
  private lastScanTs = 0;
  private resizeObs: ResizeObserver | null = null;
  private mutationObs: MutationObserver | null = null;
  private recentPoi: PlaygroundSurface | null = null;
  private recentPoiTs = 0;

  constructor(private getCatSize: () => { w: number; h: number; floorY: number }) {}

  attach(): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    window.addEventListener(
      'scroll',
      () => {
        this.dirty = true;
      },
      { passive: true }
    );
    window.addEventListener(
      'resize',
      () => {
        this.dirty = true;
      },
      { passive: true }
    );

    if (typeof ResizeObserver !== 'undefined' && document.body) {
      try {
        this.resizeObs = new ResizeObserver(() => {
          this.dirty = true;
        });
        this.resizeObs.observe(document.body);
      } catch {}
    }

    if (typeof MutationObserver !== 'undefined' && document.body) {
      try {
        this.mutationObs = new MutationObserver((mutations) => {
          for (const m of mutations) {
            const target = m.target as HTMLElement | null;
            if (target?.closest?.('#floating-agent-root')) continue;
            if (m.addedNodes && m.addedNodes.length > 0) {
              this.dirty = true;
              this.recentPoiTs = performance.now();
              break;
            }
          }
        });
        this.mutationObs.observe(document.body, { childList: true, subtree: true });
      } catch {}
    }
  }

  markDirty(): void {
    this.dirty = true;
  }

  /** Fast read of current surfaces, refreshing at most once every 280ms unless forced */
  getSurfaces(force = false): PlaygroundSurface[] {
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    if (!force && !this.dirty && now - this.lastScanTs < 420) {
      return this.surfaces;
    }
    this.lastScanTs = now;
    this.dirty = false;
    this.surfaces = this.scanNow();
    return this.surfaces;
  }

  /** Re-measure only the active support surface cleanly on scroll */
  refreshSingleSurface(surface: PlaygroundSurface): PlaygroundSurface | null {
    if (typeof document === 'undefined' || !document.body.contains(surface.el)) return null;
    const { w: catW, h: catH, floorY } = this.getCatSize();
    const r = surface.el.getBoundingClientRect();
    const standY = r.top - catH + PHYSICS.PAW_OFFSET;
    if (standY < PHYSICS.CEILING_Y || standY > floorY - 18 || r.right < 32 || r.left > window.innerWidth - 32 || r.width < 48) {
      return null;
    }
    const left = Math.max(8, r.left + 4);
    const right = Math.min(window.innerWidth - catW - 8, r.right - catW - 4);
    if (right < left) return null;
    return {
      ...surface,
      top: r.top,
      bottom: r.bottom,
      rawLeft: r.left,
      rawRight: r.right,
      left,
      right,
      width: r.width,
      height: r.height,
      standY,
    };
  }

  hasRecentDomChange(): boolean {
    if (!this.recentPoiTs) return false;
    return performance.now() - this.recentPoiTs < 4000;
  }

  getInterestingPoi(): PlaygroundSurface | null {
    const all = this.getSurfaces(false);
    const pois = all.filter((s) => s.kind === 'poi' || s.semantic === 'image');
    if (!pois.length) return this.recentPoi;
    this.recentPoi = pois[Math.floor(Math.random() * pois.length)];
    return this.recentPoi;
  }

  private classifyElement(el: HTMLElement, r: DOMRect): { kind: SurfaceKind; semantic: PlaygroundSurface['semantic'] } {
    const tag = el.tagName.toLowerCase();
    if (el.classList.contains('site-header')) {
      return { kind: 'platform', semantic: 'navbar' };
    }
    if (tag === 'img' || tag === 'figure') {
      return { kind: 'poi', semantic: 'image' };
    }
    if (tag === 'pre') {
      return { kind: 'platform', semantic: 'code' };
    }
    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'blockquote') {
      return { kind: 'poi', semantic: 'text' };
    }
    if (r.height >= 135 && r.width >= 150) {
      return { kind: 'resting_spot', semantic: el.classList.contains('surface-panel') ? 'panel' : 'card' };
    }
    return { kind: 'platform', semantic: 'card' };
  }

  private signatureFor(el: HTMLElement, semantic: string): string {
    const id = el.id ? `#${el.id}` : '';
    const txt = (el.textContent || '').trim().slice(0, 24).replace(/\s+/g, ' ');
    return `${window.location.pathname}:${semantic}:${id || txt || el.tagName.toLowerCase()}`;
  }

  private scanNow(): PlaygroundSurface[] {
    if (typeof document === 'undefined' || typeof window === 'undefined') return [];
    const { w: catW, h: catH, floorY } = this.getCatSize();
    const out: PlaygroundSurface[] = [];
    const candidates = document.querySelectorAll<HTMLElement>(SURFACE_SELECTORS);
    let idx = 0;

    candidates.forEach((el) => {
      if (out.length >= 26) return;
      if (el.closest('#floating-agent-root, #command-palette, #quick-spark-modal, #inline-edit-banner')) return;

      const r = el.getBoundingClientRect();
      if (r.width < Math.max(66, catW * 0.85) || r.height < 16) return;
      if (r.right < 40 || r.left > window.innerWidth - 40) return;

      // Skip invisible / display:none / opacity:0 elements
      try {
        const cs = window.getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.08) return;
      } catch {}

      const standY = r.top - catH + PHYSICS.PAW_OFFSET;
      if (standY < PHYSICS.CEILING_Y || standY > floorY - 22) return;

      const left = Math.max(8, r.left + 4);
      const right = Math.min(window.innerWidth - catW - 8, r.right - catW - 4);
      if (right - left < 12) return;

      // Prevent nested/overlapping bounding boxes from creating ghost collisions
      const duplicate = out.some(
        (existing) =>
          Math.abs(existing.standY - standY) < 16 &&
          existing.rawLeft <= r.left + 16 &&
          existing.rawRight >= r.right - 16
      );
      if (duplicate) return;

      const { kind, semantic } = this.classifyElement(el, r);
      out.push({
        id: `surf_${idx++}`,
        el,
        kind,
        semantic,
        top: r.top,
        bottom: r.bottom,
        left,
        right,
        rawLeft: r.left,
        rawRight: r.right,
        width: r.width,
        height: r.height,
        standY,
        signature: this.signatureFor(el, semantic),
      });
    });

    out.sort((a, b) => a.standY - b.standY);
    return out;
  }
}
