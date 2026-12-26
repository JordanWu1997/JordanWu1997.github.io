/**
 * Shared In-Cell AI Streaming, Slash Commands & Non-Destructive Unified Diff Helper
 * Used by BOTH Co-Work Studio (Cells + Document Mode) AND On-Page Notion Inline Editor!
 */

export type CellAiAction = 'fix_typos' | 'summarize' | 'polish' | 'translate' | 'draft' | 'cite' | 'chat';

export interface CellAiOption {
  action: CellAiAction;
  slash: string;
  icon: string;
  label: string;
  shortDesc: string;
}

export const CELL_AI_OPTIONS: CellAiOption[] = [
  { action: 'fix_typos', slash: '/fix', icon: '✓', label: 'Fix Typos', shortDesc: 'Clean typing & voice STT errors' },
  { action: 'summarize', slash: '/summarize', icon: '✨', label: 'Summarize', shortDesc: 'Distill into crisp key points' },
  { action: 'polish', slash: '/polish', icon: '🪄', label: 'Polish', shortDesc: 'Sharper flow & editorial tone' },
  { action: 'translate', slash: '/translate', icon: '🌐', label: 'EN↔繁中', shortDesc: 'Add natural bilingual block' },
  { action: 'draft', slash: '/expand', icon: '📝', label: 'Expand', shortDesc: 'Flesh out rough notes/bullets' },
  { action: 'cite', slash: '/cite', icon: '🔗', label: 'Auto-Link', shortDesc: 'Insert real [[wikilinks]]' },
];

function escHtml(s: string): string {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

/**
 * Clean line-by-line LCS diff HTML (red removed / green added / muted context)
 * Zero external dependencies, works crisply in both Atelier Paper & Observatory Night themes.
 */
export function buildLineDiffHtml(before: string, after: string): string {
  const a = (before || '').replace(/\r\n/g, '\n').split('\n');
  const b = (after || '').replace(/\r\n/g, '\n').split('\n');
  const m = a.length;
  const n = b.length;

  // For very long documents, fall back to a concise side-by-side summary to stay fast
  if (m * n > 24000) {
    return `
      <div class="px-2.5 py-1.5 bg-red-500/10 text-red-600 dark:text-red-400 border-b border-[var(--line)]">- Original (${m} lines)</div>
      <div class="px-2.5 py-1.5 bg-[var(--ok-tint)] text-[var(--ok)] whitespace-pre-wrap">${escHtml(after.slice(0, 1800))}${after.length > 1800 ? '\n…' : ''}</div>
    `;
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const ops: { type: 'eq' | 'del' | 'add'; line: string }[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      ops.push({ type: 'eq', line: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'del', line: a[i] });
      i++;
    } else {
      ops.push({ type: 'add', line: b[j] });
      j++;
    }
  }
  while (i < m) ops.push({ type: 'del', line: a[i++] });
  while (j < n) ops.push({ type: 'add', line: b[j++] });

  const hasChanges = ops.some((o) => o.type !== 'eq');
  if (!hasChanges) {
    return `<div class="px-2.5 py-2 text-[var(--muted)]">No changes needed — text already looks clean!</div>`;
  }

  return ops
    .map((o) => {
      const safe = escHtml(o.line || ' ');
      if (o.type === 'del') {
        return `<div class="px-2.5 py-0.5 bg-red-500/12 text-red-600 dark:text-red-400 whitespace-pre-wrap break-words">- ${safe}</div>`;
      }
      if (o.type === 'add') {
        return `<div class="px-2.5 py-0.5 bg-[var(--ok-tint)] text-[var(--ok)] whitespace-pre-wrap break-words">+ ${safe}</div>`;
      }
      return `<div class="px-2.5 py-0.5 text-[var(--muted)] whitespace-pre-wrap break-words">  ${safe}</div>`;
    })
    .join('');
}

export async function streamCellAiAssist(opts: {
  action: CellAiAction;
  cellText: string;
  currentPath: string;
  currentContent?: string;
  instruction?: string;
  signal?: AbortSignal;
  onStatus?: (msg: string) => void;
  onToken?: (accumulated: string) => void;
}): Promise<{ ok: boolean; text: string; error?: string }> {
  try {
    const res = await fetch('/api/edit/ai-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: opts.action,
        instruction: opts.instruction || '',
        currentPath: opts.currentPath || '',
        currentContent: (opts.currentContent || opts.cellText || '').slice(0, 6000),
        selectedCell: (opts.cellText || '').slice(0, 4000),
        stream: true,
      }),
      signal: opts.signal,
    });
    if (!res.ok || !res.body) {
      const err = await res.json().catch(() => ({ error: 'Local AI is currently offline.' }));
      return { ok: false, text: '', error: err.error || 'Local AI is currently offline.' };
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    let acc = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const parts = buf.split('\n\n');
      buf = parts.pop() || '';
      for (const part of parts) {
        const line = part.trim();
        if (!line.startsWith('data:')) continue;
        try {
          const ev = JSON.parse(line.slice(5).trim());
          if (ev.type === 'start') {
            opts.onStatus?.(`Connected (${ev.model || 'Local LLM'})…`);
          } else if (ev.type === 'thinking') {
            opts.onStatus?.('Thinking…');
          } else if (ev.type === 'token' && ev.text) {
            acc += ev.text;
            opts.onToken?.(acc);
          } else if (ev.type === 'error') {
            return { ok: false, text: '', error: ev.error || 'AI error' };
          }
        } catch {}
      }
    }
    const cleaned = acc.trim();
    if (!cleaned) return { ok: false, text: '', error: 'No suggestion returned.' };
    return { ok: true, text: cleaned };
  } catch (err: any) {
    if (err?.name === 'AbortError') return { ok: false, text: '', error: 'Cancelled' };
    return { ok: false, text: '', error: 'Could not reach local AI.' };
  }
}

/**
 * Mounts a live streaming non-destructive Diff Preview Card inside any Studio cell or Inline Editor block!
 * Shows colored diff (Before -> After) + Accept ✓ / Retry ↻ / Discard ✕ buttons.
 */
export function runInlineCellDiff(opts: {
  hostEl: HTMLElement;
  action: CellAiAction;
  actionLabel: string;
  beforeText: string;
  currentPath: string;
  currentContent?: string;
  instruction?: string;
  onAccept: (nextText: string) => void;
  onClose?: () => void;
}) {
  // Remove any previous diff panel in the same host
  hostElCleanup(opts.hostEl);

  const panel = document.createElement('div');
  panel.className = 'cell-ai-diff-panel border-t-2 border-[var(--accent)]/60 bg-[var(--surface)]/95 p-3 space-y-2.5 text-xs';
  panel.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse shrink-0" data-diff-dot></span>
        <strong class="text-[var(--ink)] truncate" data-diff-title>✦ ${escHtml(opts.actionLabel)}</strong>
        <span class="text-[11px] text-[var(--muted)] truncate" data-diff-status>Connecting…</span>
      </div>
      <div class="flex items-center gap-1.5 shrink-0">
        <button type="button" data-diff-accept disabled class="hidden btn btn-primary min-h-[2.6rem] sm:min-h-[1.85rem] py-0.5 px-3.5 sm:px-3 text-xs">✓ Accept</button>
        <button type="button" data-diff-retry class="hidden btn btn-secondary min-h-[2.6rem] sm:min-h-[1.85rem] py-0.5 px-3 sm:px-2.5 text-xs">↻ Retry</button>
        <button type="button" data-diff-discard class="btn btn-secondary min-h-[2.6rem] sm:min-h-[1.85rem] py-0.5 px-3 sm:px-2.5 text-xs">✕ Discard</button>
      </div>
    </div>
    <div data-diff-body class="rounded-xl border border-[var(--line)] bg-[var(--card)] font-mono text-[11.5px] leading-relaxed max-h-60 overflow-auto p-2 text-[var(--muted)]">
      Streaming suggestion…
    </div>
  `;
  opts.hostEl.append(panel);

  const dotEl = panel.querySelector<HTMLElement>('[data-diff-dot]');
  const statusEl = panel.querySelector<HTMLElement>('[data-diff-status]');
  const bodyEl = panel.querySelector<HTMLElement>('[data-diff-body]');
  const acceptBtn = panel.querySelector<HTMLButtonElement>('[data-diff-accept]');
  const retryBtn = panel.querySelector<HTMLButtonElement>('[data-diff-retry]');
  const discardBtn = panel.querySelector<HTMLButtonElement>('[data-diff-discard]');

  let ac: AbortController | null = null;
  let latestResult = '';

  const closePanel = () => {
    ac?.abort();
    panel.remove();
    opts.onClose?.();
  };

  async function execute() {
    ac?.abort();
    ac = new AbortController();
    latestResult = '';
    dotEl?.classList.add('animate-pulse');
    acceptBtn?.classList.add('hidden');
    retryBtn?.classList.add('hidden');
    if (acceptBtn) acceptBtn.disabled = true;
    if (statusEl) statusEl.textContent = 'Waking local AI…';
    if (bodyEl) bodyEl.innerHTML = '<div class="px-2 py-1 text-[var(--muted)]">Streaming suggestion…</div>';

    const res = await streamCellAiAssist({
      action: opts.action,
      cellText: opts.beforeText,
      currentPath: opts.currentPath,
      currentContent: opts.currentContent,
      instruction: opts.instruction,
      signal: ac.signal,
      onStatus: (m) => { if (statusEl) statusEl.textContent = m; },
      onToken: (partial) => {
        latestResult = partial;
        if (statusEl) statusEl.textContent = 'Generating…';
        if (bodyEl) {
          bodyEl.innerHTML = `<div class="px-2 py-1 whitespace-pre-wrap break-words text-[var(--ink)]">${escHtml(partial)}</div>`;
          bodyEl.scrollTop = bodyEl.scrollHeight;
        }
      },
    });

    dotEl?.classList.remove('animate-pulse');
    if (res.ok) {
      latestResult = res.text;
      if (statusEl) statusEl.textContent = 'Ready — review diff & tap ✓ Accept';
      if (bodyEl) bodyEl.innerHTML = buildLineDiffHtml(opts.beforeText, res.text);
      if (acceptBtn) {
        acceptBtn.disabled = false;
        acceptBtn.classList.remove('hidden');
      }
      retryBtn?.classList.remove('hidden');
    } else {
      if (statusEl) statusEl.textContent = res.error || 'AI offline';
      if (bodyEl) {
        bodyEl.innerHTML = `<div class="px-2 py-1.5 text-red-600 dark:text-red-400">${escHtml(res.error || 'Local AI unavailable.')}</div>`;
      }
      retryBtn?.classList.remove('hidden');
    }
  }

  acceptBtn?.addEventListener('click', () => {
    if (!latestResult) return;
    const finalTxt = latestResult;
    closePanel();
    opts.onAccept(finalTxt);
  });
  retryBtn?.addEventListener('click', () => execute());
  discardBtn?.addEventListener('click', closePanel);

  execute();
}

function hostElCleanup(hostEl: HTMLElement) {
  hostEl.querySelectorAll('.cell-ai-diff-panel').forEach((n) => n.remove());
}
