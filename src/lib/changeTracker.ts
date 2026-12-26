/**
 * Unified Website-Wide Change Visualization, Undo/Redo Stack & Review Diff Modal
 *
 * Shared across:
 *  - Co-Work Studio (Cells, Frontmatter & Document Mode)
 *  - On-Page Notion Inline Editor (Copy blocks, Frontmatter & Markdown article cells)
 *  - Noir Composer & Quick Spark (multi-step text/AI Undo)
 */

import { buildLineDiffHtml } from './cellAiHelper';

export interface HistoryEntry<T> {
  state: T;
  label: string;
  ts: number;
}

export class ChangeHistory<T> {
  private past: HistoryEntry<T>[] = [];
  private future: HistoryEntry<T>[] = [];
  private current: HistoryEntry<T> | null = null;
  private maxDepth: number;
  private serialize: (v: T) => string;

  constructor(maxDepth = 40, serialize: (v: T) => string = (v) => JSON.stringify(v)) {
    this.maxDepth = maxDepth;
    this.serialize = serialize;
  }

  reset(initial: T, label = 'Initial') {
    this.past = [];
    this.future = [];
    this.current = { state: initial, label, ts: Date.now() };
  }

  /**
   * Push a new snapshot. If `coalesceMs > 0` and the last snapshot had the same label within
   * `coalesceMs`, replaces the top snapshot so continuous typing forms clean undo steps.
   */
  push(next: T, label = 'Edit', coalesceMs = 0) {
    const now = Date.now();
    if (!this.current) {
      this.current = { state: next, label, ts: now };
      return;
    }
    const nextSig = this.serialize(next);
    const curSig = this.serialize(this.current.state);
    if (nextSig === curSig) return;

    if (coalesceMs > 0 && this.current.label === label && now - this.current.ts <= coalesceMs && this.past.length > 0) {
      this.current = { state: next, label, ts: now };
      this.future = [];
      return;
    }

    this.past.push(this.current);
    if (this.past.length > this.maxDepth) this.past.shift();
    this.current = { state: next, label, ts: now };
    this.future = [];
  }

  undo(): HistoryEntry<T> | null {
    if (!this.past.length || !this.current) return null;
    this.future.push(this.current);
    this.current = this.past.pop()!;
    return this.current;
  }

  redo(): HistoryEntry<T> | null {
    if (!this.future.length || !this.current) return null;
    this.past.push(this.current);
    this.current = this.future.pop()!;
    return this.current;
  }

  canUndo(): boolean {
    return this.past.length > 0;
  }

  canRedo(): boolean {
    return this.future.length > 0;
  }

  undoCount(): number {
    return this.past.length;
  }

  redoCount(): number {
    return this.future.length;
  }

  getCurrent(): T | null {
    return this.current ? this.current.state : null;
  }
}

export interface ReviewDiffItem {
  label: string;
  before: string;
  after: string;
  onRevert?: () => void;
}

function esc(s: string): string {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

/**
 * Opens a shared, consistent Unsaved Changes Diff Review modal (PC centered / Phone bottom-sheet).
 */
export function openChangesReviewModal(opts: {
  title: string;
  subtitle?: string;
  items: ReviewDiffItem[];
  onDiscardAll?: () => void;
}) {
  const existing = document.getElementById('unified-changes-modal');
  existing?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'unified-changes-modal';
  overlay.className =
    'fixed inset-0 z-[10002] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 no-print';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', opts.title);

  const count = opts.items.length;
  overlay.innerHTML = `
    <div
      class="w-full sm:max-w-2xl max-h-[86vh] card rounded-b-none sm:rounded-2xl flex flex-col overflow-hidden shadow-[var(--shadow-lg)] border-[var(--line-strong)]"
      style="padding-bottom: max(0.75rem, env(safe-area-inset-bottom));"
    >
      <div class="px-4 py-3 border-b border-[var(--line)] bg-[var(--surface)]/85 flex items-center justify-between gap-2 shrink-0">
        <div class="min-w-0">
          <p class="eyebrow text-[var(--accent)]">Unsaved Changes Review</p>
          <h3 class="text-base sm:text-lg font-semibold text-[var(--ink)] truncate">
            ${esc(opts.title)} <span class="font-mono text-xs text-[var(--accent)]">(${count})</span>
          </h3>
          ${opts.subtitle ? `<p class="text-[11px] text-[var(--muted)] truncate">${esc(opts.subtitle)}</p>` : ''}
        </div>
        <button type="button" data-ucm-close class="h-11 w-11 sm:h-8 sm:w-8 rounded-lg grid place-items-center text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--card)] cursor-pointer shrink-0" aria-label="Close changes review">✕</button>
      </div>
      <div data-ucm-body class="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 text-xs"></div>
      <div class="px-4 py-2.5 border-t border-[var(--line)] bg-[var(--surface)]/75 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <span class="text-[11px] text-[var(--muted)]">Red = removed · Green = added</span>
        <div class="flex items-center gap-2">
          ${opts.onDiscardAll ? '<button type="button" data-ucm-discard class="btn btn-secondary min-h-[2.75rem] sm:min-h-[2.1rem] px-3.5 text-xs text-red-600 dark:text-red-400 border-red-500/40">↩ Revert All</button>' : ''}
          <button type="button" data-ucm-done class="btn btn-primary min-h-[2.75rem] sm:min-h-[2.1rem] px-4 text-xs">Done</button>
        </div>
      </div>
    </div>
  `;

  const bodyEl = overlay.querySelector<HTMLElement>('[data-ucm-body]');
  const close = () => overlay.remove();

  if (bodyEl) {
    if (!opts.items.length) {
      bodyEl.innerHTML = '<p class="text-[var(--ok)] font-medium py-4 text-center">✓ No unsaved changes — everything matches saved state.</p>';
    } else {
      opts.items.forEach((item) => {
        const box = document.createElement('div');
        box.className = 'rounded-xl border border-[var(--line)] bg-[var(--card)] overflow-hidden';
        const head = document.createElement('div');
        head.className = 'px-3 py-2 bg-[var(--surface)]/75 border-b border-[var(--line)] flex items-center justify-between gap-2';
        head.innerHTML = `<span class="font-mono text-[11px] font-semibold text-[var(--ink)] truncate">${esc(item.label)}</span>`;
        if (item.onRevert) {
          const revBtn = document.createElement('button');
          revBtn.type = 'button';
          revBtn.textContent = '↩ Revert';
          revBtn.className =
            'min-h-[2.25rem] sm:min-h-[1.7rem] px-2.5 py-0.5 rounded-full border border-[var(--line-strong)] bg-[var(--card)] hover:border-[var(--accent)] text-[11px] font-medium text-[var(--ink)] cursor-pointer shrink-0';
          revBtn.addEventListener('click', () => {
            item.onRevert?.();
            box.remove();
            if (!bodyEl.children.length) close();
          });
          head.append(revBtn);
        }
        const diffDiv = document.createElement('div');
        diffDiv.className = 'font-mono text-[11.5px] leading-relaxed max-h-56 overflow-auto';
        diffDiv.innerHTML = buildLineDiffHtml(item.before, item.after);
        box.append(head, diffDiv);
        bodyEl.append(box);
      });
    }
  }

  overlay.querySelector('[data-ucm-close]')?.addEventListener('click', close);
  overlay.querySelector('[data-ucm-done]')?.addEventListener('click', close);
  overlay.querySelector('[data-ucm-discard]')?.addEventListener('click', () => {
    opts.onDiscardAll?.();
    close();
  });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  const onEsc = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      close();
      window.removeEventListener('keydown', onEsc);
    }
  };
  window.addEventListener('keydown', onEsc);
  document.body.append(overlay);
}
