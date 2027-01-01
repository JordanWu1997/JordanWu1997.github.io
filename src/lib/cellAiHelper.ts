/**
 * Shared Universal Writing Assistant, Slash Commands, Selection-Aware Diffs & Flexible Apply Actions
 * Used by BOTH Co-Work Studio (Cells, Document Mode, Preview & Media Strip) AND On-Page Notion Inline Editor!
 */

import { renderStudioMarkdown } from './markdownPreview';
import { attachVoiceController, type VoiceController } from './voiceInput';
import { acquireModalLock, releaseModalLock } from './modalLock';

export type CellAiAction =
  | 'fix_typos'
  | 'grammar'
  | 'grammar_notes'
  | 'organize'
  | 'summarize'
  | 'continue'
  | 'draft'
  | 'polish'
  | 'translate'
  | 'cite'
  | 'refine'
  | 'frontmatter'
  | 'chat';

export type DefaultApplyMode = 'replace' | 'append' | 'copy';

export interface CellAiOption {
  action: CellAiAction;
  slash: string;
  icon: string;
  label: string;
  shortDesc: string;
  defaultApply: DefaultApplyMode;
}

export const CELL_AI_OPTIONS: CellAiOption[] = [
  { action: 'fix_typos', slash: '/fix', icon: '✓', label: 'Fix Typos', shortDesc: 'Clean typing & voice STT errors', defaultApply: 'replace' },
  { action: 'grammar', slash: '/grammar', icon: '🔍', label: 'Grammar & Style', shortDesc: 'Fix grammar, tone & phrasing', defaultApply: 'replace' },
  { action: 'grammar_notes', slash: '/check', icon: '📋', label: 'Grammar Notes', shortDesc: 'Before → After review bullets', defaultApply: 'copy' },
  { action: 'organize', slash: '/organize', icon: '🗂', label: 'Organize', shortDesc: 'Structure rough thoughts cleanly', defaultApply: 'replace' },
  { action: 'summarize', slash: '/summarize', icon: '✨', label: 'Summarize', shortDesc: 'Distill into crisp key points', defaultApply: 'append' },
  { action: 'continue', slash: '/continue', icon: '➜', label: 'Continue', shortDesc: 'Keep writing from the end', defaultApply: 'append' },
  { action: 'draft', slash: '/expand', icon: '📝', label: 'Expand', shortDesc: 'Flesh out rough notes/bullets', defaultApply: 'replace' },
  { action: 'polish', slash: '/polish', icon: '🪄', label: 'Polish', shortDesc: 'Sharper flow & editorial tone', defaultApply: 'replace' },
  { action: 'translate', slash: '/translate', icon: '🌐', label: 'EN↔繁中', shortDesc: 'Add natural bilingual block', defaultApply: 'append' },
  { action: 'cite', slash: '/cite', icon: '🔗', label: 'Auto-Link', shortDesc: 'Insert real [[wikilinks]]', defaultApply: 'replace' },
];

const QUICK_REFINE_CHIPS: { label: string; prompt: string }[] = [
  { label: 'Shorter', prompt: 'Make this noticeably shorter and tighter while keeping key facts.' },
  { label: 'Detailed', prompt: 'Add slightly more clarity and concrete detail while staying crisp.' },
  { label: 'Casual', prompt: 'Use a warmer, more conversational personal-note tone.' },
  { label: '繁中', prompt: 'Rewrite naturally in Traditional Chinese (繁體中文).' },
  { label: 'EN', prompt: 'Rewrite naturally in clean, idiomatic English.' },
];

function escHtml(s: string): string {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

/**
 * Clean line-by-line LCS diff HTML (red removed / green added / muted context).
 */
export function buildLineDiffHtml(before: string, after: string): string {
  const a = (before || '').replace(/\r\n/g, '\n').split('\n');
  const b = (after || '').replace(/\r\n/g, '\n').split('\n');
  const m = a.length;
  const n = b.length;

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

  if (!ops.some((o) => o.type !== 'eq')) {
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
  selectedText?: string;
  previousDraft?: string;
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
        selectedText: (opts.selectedText || '').slice(0, 4000),
        previousDraft: (opts.previousDraft || '').slice(0, 6000),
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

export interface InlineCellDiffOptions {
  hostEl: HTMLElement;
  action: CellAiAction;
  actionLabel: string;
  beforeText: string;
  currentPath: string;
  currentContent?: string;
  selectedText?: string;
  instruction?: string;
  initialText?: string;
  preferredApply?: DefaultApplyMode;
  transformOutput?: (raw: string) => string;
  onAccept?: (nextText: string) => void;
  onReplace?: (nextText: string) => void;
  onAppend?: (nextText: string) => void;
  onInsertCellBelow?: (nextText: string) => void;
  onClose?: () => void;
}

/**
 * Mounts a live streaming non-destructive Review & Apply Card inside any Studio cell, Document Mode, or Inline Editor block!
 * Offers flexible actions: Replace / Append / New Cell / Copy / Inline Refine / Retry / Discard + Diff/Preview toggle.
 */
export function runInlineCellDiff(opts: InlineCellDiffOptions) {
  hostElCleanup(opts.hostEl);

  const hasSelection = Boolean(opts.selectedText && opts.selectedText.length > 0);
  const diffBefore = hasSelection ? (opts.selectedText || '') : opts.beforeText;
  const optionMeta = CELL_AI_OPTIONS.find((o) => o.action === opts.action);
  const preferred: DefaultApplyMode = opts.preferredApply || optionMeta?.defaultApply || 'replace';
  const replaceHandler = opts.onReplace || opts.onAccept;
  // Strip any leading symbol/emoji from actionLabel so title doesn't show "✦ ✓ Fix Typos"
  const cleanTitle = opts.actionLabel.replace(/^[^\p{L}\p{N}]+/u, '').trim() || opts.actionLabel;

  const panel = document.createElement('div');
  panel.className = 'cell-ai-diff-panel mt-2 rounded-xl border-2 border-[var(--accent)]/60 bg-[var(--surface)]/95 p-3 space-y-2.5 text-xs shadow-xs';
  const selBadge = hasSelection
    ? `<span class="rounded-full border border-[var(--accent-soft)] bg-[var(--accent-tint)] px-2 py-0.5 text-[10px] font-mono text-[var(--accent)] shrink-0">Sel (${opts.selectedText!.length})</span>`
    : '';

  const svg = {
    diff: '<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="3" x2="12" y2="13"/><line x1="7" y1="8" x2="17" y2="8"/><line x1="7" y1="18" x2="17" y2="18"/></svg>',
    preview: '<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
    edit: '<svg class="h-3 w-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>',
    replace: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>',
    plus: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
    cell: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>',
    copy: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    retry: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
    mic: '<svg class="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>',
  };

  const btnCls = (isPrimary: boolean) =>
    isPrimary
      ? 'tool-btn tool-btn-primary h-9 sm:h-8 px-2.5 sm:px-3 text-xs'
      : 'tool-btn h-9 sm:h-8 px-2.5 text-xs';

  const applyButtons: { key: DefaultApplyMode | 'cell' | 'retry'; html: string; isPrimary: boolean }[] = [];
  applyButtons.push({
    key: 'retry',
    isPrimary: false,
    html: `<button type="button" data-diff-retry class="${btnCls(false)} w-9 px-0 sm:w-auto sm:px-2.5" title="Retry AI suggestion" aria-label="Retry">${svg.retry}<span class="hidden sm:inline">Retry</span></button>`,
  });
  if (opts.onInsertCellBelow) {
    applyButtons.push({
      key: 'cell',
      isPrimary: false,
      html: `<button type="button" data-diff-newcell class="${btnCls(false)}" title="Insert as new Markdown cell below">${svg.cell}<span><span class="hidden sm:inline">New </span>Cell</span></button>`,
    });
  }
  applyButtons.push({
    key: 'copy',
    isPrimary: preferred === 'copy',
    html: `<button type="button" data-diff-copy class="${btnCls(preferred === 'copy')} ${preferred === 'copy' ? '' : 'w-9 px-0 sm:w-auto sm:px-2.5'}" title="Copy proposal to clipboard" aria-label="Copy">${svg.copy}<span class="${preferred === 'copy' ? '' : 'hidden sm:inline'}">Copy</span></button>`,
  });
  if (opts.onAppend) {
    applyButtons.push({
      key: 'append',
      isPrimary: preferred === 'append',
      html: `<button type="button" data-diff-append class="${btnCls(preferred === 'append')}">${svg.plus}<span>Append</span></button>`,
    });
  }
  if (replaceHandler) {
    applyButtons.push({
      key: 'replace',
      isPrimary: preferred === 'replace',
      html: `<button type="button" data-diff-replace class="${btnCls(preferred === 'replace')}">${svg.replace}<span>${hasSelection ? 'Replace Sel' : 'Replace'}</span></button>`,
    });
  }
  // Always move the primary accent CTA to the FAR RIGHT for consistent visual grammar
  const orderedApplyHtml = [
    ...applyButtons.filter((b) => !b.isPrimary),
    ...applyButtons.filter((b) => b.isPrimary),
  ]
    .map((b) => b.html)
    .join('');

  panel.innerHTML = `
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex items-center gap-1.5 min-w-0 flex-wrap">
        <span class="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse shrink-0" data-diff-dot></span>
        <strong class="text-[var(--ink)] truncate" data-diff-title>✦ ${escHtml(cleanTitle)}</strong>
        ${selBadge}
        <span class="text-[11px] text-[var(--muted)] truncate" data-diff-status>Connecting…</span>
      </div>
      <div class="flex items-center gap-1.5 shrink-0 ml-auto">
        <div class="hidden items-center rounded-lg border border-[var(--line-strong)] bg-[var(--card)] p-0.5" data-view-toggle>
          <button type="button" data-mode="diff" class="inline-flex items-center gap-1 px-2 py-0.5 h-6 rounded-md text-[10.5px] font-medium bg-[var(--accent-tint)] text-[var(--accent)] cursor-pointer whitespace-nowrap">${svg.diff}<span>Diff</span></button>
          <button type="button" data-mode="preview" class="inline-flex items-center gap-1 px-2 py-0.5 h-6 rounded-md text-[10.5px] font-medium text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap">${svg.preview}<span>Preview</span></button>
          <button type="button" data-mode="edit" class="inline-flex items-center gap-1 px-2 py-0.5 h-6 rounded-md text-[10.5px] font-medium text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer whitespace-nowrap">${svg.edit}<span>Edit</span></button>
        </div>
        <button type="button" data-diff-discard class="h-7 w-7 rounded-lg border border-[var(--line)] bg-[var(--card)] text-[var(--muted)] hover:text-[var(--ink)] hover:border-[var(--accent-soft)] grid place-items-center cursor-pointer transition-colors" aria-label="Discard suggestion" title="Discard suggestion">✕</button>
      </div>
    </div>

    <div data-diff-body class="rounded-xl border border-[var(--line)] bg-[var(--card)] font-mono text-[11.5px] leading-relaxed max-h-64 overflow-auto p-2 text-[var(--muted)]">
      Streaming suggestion…
    </div>

    <div data-apply-row class="hidden flex-nowrap sm:flex-wrap items-center justify-end gap-1.5 overflow-x-auto no-scrollbar">
      ${orderedApplyHtml}
    </div>

    <div data-refine-wrap class="hidden space-y-1.5 pt-2 border-t border-[var(--line)]">
      <div class="flex flex-nowrap sm:flex-wrap items-center gap-1 overflow-x-auto no-scrollbar">
        <span class="text-[10px] font-mono uppercase tracking-wider text-[var(--muted)] mr-1 shrink-0">Refine:</span>
        ${QUICK_REFINE_CHIPS.map((c) => `<button type="button" data-refine-chip="${escHtml(c.prompt)}" class="h-7 sm:h-6 px-2.5 rounded-full border border-[var(--line-strong)] bg-[var(--card)] hover:border-[var(--accent)] text-[10.5px] text-[var(--ink)] cursor-pointer transition-colors whitespace-nowrap shrink-0">${escHtml(c.label)}</button>`).join('')}
      </div>
      <form data-refine-form class="flex items-center gap-1.5">
        <button
          type="button"
          data-refine-mic
          class="tool-btn h-9 w-9 sm:h-8 sm:w-8 px-0 shrink-0"
          title="Speak refinement instruction"
          aria-label="Speak refinement instruction"
        >
          ${svg.mic}
        </button>
        <input
          type="text"
          data-refine-input
          enterkeyhint="send"
          placeholder="Refine this draft (e.g., more concise, add bullets)…"
          class="flex-1 min-w-0 h-9 sm:h-8 rounded-lg border border-[var(--line-strong)] bg-[var(--card)] px-2.5 text-base sm:text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
        />
        <button type="submit" class="tool-btn h-9 sm:h-8 px-3 shrink-0">↵</button>
      </form>
    </div>

    <div data-error-retry class="hidden">
      <button type="button" data-diff-retry-err class="tool-btn h-9 sm:h-8 px-3">${svg.retry}<span>Retry</span></button>
    </div>
  `;
  opts.hostEl.append(panel);

  const dotEl = panel.querySelector<HTMLElement>('[data-diff-dot]');
  const statusEl = panel.querySelector<HTMLElement>('[data-diff-status]');
  const bodyEl = panel.querySelector<HTMLElement>('[data-diff-body]');
  const toggleWrap = panel.querySelector<HTMLElement>('[data-view-toggle]');
  const toggleBtns = panel.querySelectorAll<HTMLButtonElement>('[data-view-toggle] button');
  const applyRow = panel.querySelector<HTMLElement>('[data-apply-row]');
  const refineWrap = panel.querySelector<HTMLElement>('[data-refine-wrap]');
  const errRetryWrap = panel.querySelector<HTMLElement>('[data-error-retry]');
  const replaceBtn = panel.querySelector<HTMLButtonElement>('[data-diff-replace]');
  const appendBtn = panel.querySelector<HTMLButtonElement>('[data-diff-append]');
  const newCellBtn = panel.querySelector<HTMLButtonElement>('[data-diff-newcell]');
  const copyBtn = panel.querySelector<HTMLButtonElement>('[data-diff-copy]');
  const retryBtn = panel.querySelector<HTMLButtonElement>('[data-diff-retry]');
  const retryErrBtn = panel.querySelector<HTMLButtonElement>('[data-diff-retry-err]');
  const discardBtn = panel.querySelector<HTMLButtonElement>('[data-diff-discard]');
  const refineForm = panel.querySelector<HTMLFormElement>('[data-refine-form]');
  const refineMicBtn = panel.querySelector<HTMLButtonElement>('[data-refine-mic]');
  const refineInput = panel.querySelector<HTMLInputElement>('[data-refine-input]');

  let ac: AbortController | null = null;
  let editVoiceCtrl: VoiceController | null = null;
  const refineVoiceCtrl = refineMicBtn && refineInput
    ? attachVoiceController({
        micBtn: refineMicBtn,
        input: refineInput,
        storageKey: 'floating_agent_voice_lang',
      })
    : null;
  let latestResult = '';
  let viewMode: 'diff' | 'preview' | 'edit' = preferred === 'copy' || preferred === 'append' ? 'preview' : 'diff';

  const closePanel = () => {
    ac?.abort();
    refineVoiceCtrl?.stop();
    editVoiceCtrl?.stop();
    editVoiceCtrl = null;
    panel.remove();
    opts.onClose?.();
  };

  function renderResultView() {
    if (!bodyEl || !latestResult) return;
    editVoiceCtrl?.stop();
    editVoiceCtrl = null;
    toggleBtns.forEach((b) => {
      const active = b.dataset.mode === viewMode;
      b.classList.toggle('bg-[var(--accent-tint)]', active);
      b.classList.toggle('text-[var(--accent)]', active);
      b.classList.toggle('text-[var(--muted)]', !active);
    });
    if (viewMode === 'edit') {
      bodyEl.className = 'rounded-xl bg-transparent p-0 space-y-1.5';
      bodyEl.innerHTML = '';
      const bar = document.createElement('div');
      bar.className = 'flex items-center justify-between gap-2';
      const hint = document.createElement('span');
      hint.className = 'text-[10.5px] font-mono text-[var(--muted)]';
      hint.textContent = 'Edit proposal directly (original untouched)';
      const dictBtn = document.createElement('button');
      dictBtn.type = 'button';
      dictBtn.textContent = '🎤 Dictate into draft';
      dictBtn.className = 'min-h-[2rem] sm:min-h-[1.5rem] px-2.5 rounded-full border border-[var(--line-strong)] bg-[var(--card)] hover:border-[var(--accent)] text-[10.5px] font-medium text-[var(--ink)] cursor-pointer';
      bar.append(hint, dictBtn);

      const ta = document.createElement('textarea');
      ta.value = latestResult;
      ta.rows = Math.max(4, Math.min(12, latestResult.split('\n').length + 1));
      ta.className = 'w-full min-h-[96px] max-h-64 font-mono text-base sm:text-xs leading-relaxed bg-[var(--card)] text-[var(--ink)] p-2.5 rounded-xl border border-[var(--accent-soft)] focus:border-[var(--accent)] focus:outline-none resize-y';
      ta.addEventListener('input', () => {
        latestResult = ta.value;
      });
      editVoiceCtrl = attachVoiceController({
        micBtn: dictBtn,
        input: ta,
        storageKey: 'floating_agent_voice_lang',
        onTranscriptUpdate: () => {
          latestResult = ta.value;
        },
      });
      bodyEl.append(bar, ta);
    } else if (viewMode === 'preview') {
      bodyEl.className = 'rounded-xl border border-[var(--line)] bg-[var(--card)] prose-editorial max-w-none text-xs sm:text-sm leading-relaxed max-h-64 overflow-auto p-3 text-[var(--ink)]';
      bodyEl.innerHTML = renderStudioMarkdown(latestResult);
    } else {
      bodyEl.className = 'rounded-xl border border-[var(--line)] bg-[var(--card)] font-mono text-[11.5px] leading-relaxed max-h-64 overflow-auto p-2 text-[var(--muted)]';
      bodyEl.innerHTML = buildLineDiffHtml(diffBefore, latestResult);
    }
  }

  function showReady(text: string, msg = 'Ready — original untouched; pick an action') {
    const next = opts.transformOutput ? opts.transformOutput(text) : text;
    latestResult = next;
    dotEl?.classList.remove('animate-pulse');
    if (statusEl) statusEl.textContent = msg;
    toggleWrap?.classList.remove('hidden');
    toggleWrap?.classList.add('inline-flex');
    applyRow?.classList.remove('hidden');
    applyRow?.classList.add('flex');
    refineWrap?.classList.remove('hidden');
    errRetryWrap?.classList.add('hidden');
    renderResultView();
  }

  async function execute(runAction: CellAiAction = opts.action, runInstruction = opts.instruction || '', prevDraft = '') {
    ac?.abort();
    ac = new AbortController();
    dotEl?.classList.add('animate-pulse');
    toggleWrap?.classList.add('hidden');
    toggleWrap?.classList.remove('inline-flex');
    applyRow?.classList.add('hidden');
    applyRow?.classList.remove('flex');
    refineWrap?.classList.add('hidden');
    errRetryWrap?.classList.add('hidden');
    if (statusEl) statusEl.textContent = runAction === 'refine' ? 'Refining…' : 'Waking local AI…';
    if (bodyEl) {
      bodyEl.className = 'rounded-xl border border-[var(--line)] bg-[var(--card)] font-mono text-[11.5px] leading-relaxed max-h-64 overflow-auto p-2 text-[var(--muted)]';
      bodyEl.innerHTML = '<div class="px-2 py-1 text-[var(--muted)]">Streaming suggestion…</div>';
    }

    const res = await streamCellAiAssist({
      action: runAction,
      cellText: opts.beforeText,
      currentPath: opts.currentPath,
      currentContent: opts.currentContent,
      selectedText: opts.selectedText,
      previousDraft: prevDraft,
      instruction: runInstruction,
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
      showReady(res.text);
    } else {
      if (statusEl) statusEl.textContent = res.error || 'AI offline';
      if (bodyEl) {
        bodyEl.innerHTML = `<div class="px-2 py-1.5 text-red-600 dark:text-red-400">${escHtml(res.error || 'Local AI unavailable.')}</div>`;
      }
      errRetryWrap?.classList.remove('hidden');
    }
  }

  toggleBtns.forEach((b) => {
    b.addEventListener('click', () => {
      const m = b.dataset.mode;
      viewMode = m === 'preview' ? 'preview' : m === 'edit' ? 'edit' : 'diff';
      renderResultView();
    });
  });

  replaceBtn?.addEventListener('click', () => {
    if (!latestResult || !replaceHandler) return;
    const out = latestResult;
    closePanel();
    replaceHandler(out);
  });
  appendBtn?.addEventListener('click', () => {
    if (!latestResult || !opts.onAppend) return;
    const out = latestResult;
    closePanel();
    opts.onAppend(out);
  });
  newCellBtn?.addEventListener('click', () => {
    if (!latestResult || !opts.onInsertCellBelow) return;
    const out = latestResult;
    closePanel();
    opts.onInsertCellBelow(out);
  });
  copyBtn?.addEventListener('click', async () => {
    if (!latestResult) return;
    try {
      await navigator.clipboard.writeText(latestResult);
      const prev = copyBtn.textContent;
      copyBtn.textContent = '✓ Copied';
      setTimeout(() => { if (copyBtn) copyBtn.textContent = prev || '📋 Copy'; }, 1600);
    } catch {}
  });
  retryBtn?.addEventListener('click', () => execute(opts.action, opts.instruction || '', ''));
  retryErrBtn?.addEventListener('click', () => execute(opts.action, opts.instruction || '', ''));
  discardBtn?.addEventListener('click', closePanel);

  panel.querySelectorAll<HTMLButtonElement>('[data-refine-chip]').forEach((chip) => {
    chip.addEventListener('click', () => {
      if (!latestResult) return;
      execute('refine', chip.dataset.refineChip || '', latestResult);
    });
  });
  refineForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = (refineInput?.value || '').trim();
    if (!q || !latestResult) return;
    if (refineInput) refineInput.value = '';
    execute('refine', q, latestResult);
  });
  refineInput?.addEventListener('focus', () => {
    if (window.innerWidth < 768) {
      window.setTimeout(() => {
        try { refineInput.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch {}
      }, 220);
    }
  });

  if (window.innerWidth < 768) {
    const active = document.activeElement;
    if (active instanceof HTMLTextAreaElement) active.blur();
    window.setTimeout(() => {
      try { panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch {}
    }, 120);
  }

  if (opts.initialText) {
    showReady(opts.initialText, 'Generated — choose how to apply');
  } else {
    execute();
  }
}

function hostElCleanup(hostEl: HTMLElement) {
  hostEl.querySelectorAll('.cell-ai-diff-panel').forEach((n) => n.remove());
}

// ---------------------------------------------------------------------------
// Reusable Universal Writing Assistant Modal (for InlineEditor & outside Studio)
// ---------------------------------------------------------------------------
let sharedSheetEl: HTMLElement | null = null;
let sharedSheetVoice: VoiceController | null = null;

export interface WritingSheetModalOptions {
  title: string;
  selectionLabel?: string;
  isEmpty?: boolean;
  generatePrompt?: string;
  onAction: (action: CellAiAction, label: string, instruction?: string) => void;
  onOpenBtw?: () => void;
  onOpenImage?: () => void;
  onSpeakHere?: () => void;
}

export function openWritingSheetModal(opts: WritingSheetModalOptions) {
  if (sharedSheetEl) {
    sharedSheetVoice?.stop();
    sharedSheetEl.remove();
    sharedSheetEl = null;
    releaseModalLock();
  }

  const modal = document.createElement('div');
  modal.id = 'shared-writing-sheet';
  modal.className = 'kb-sheet-overlay fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 no-print';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', opts.title);

  const actionsHtml = CELL_AI_OPTIONS.map((o) => {
    const isFix = o.action === 'fix_typos';
    return `<button type="button" data-shared-ai="${o.action}" class="min-h-[2.85rem] px-3 py-2 rounded-xl border ${isFix ? 'border-[var(--accent-soft)] bg-[var(--accent-tint)]/75' : 'border-[var(--line-strong)] bg-[var(--surface)]'} hover:border-[var(--accent)] text-left cursor-pointer transition-colors">
      <div class="font-semibold text-[var(--ink)]">${escHtml(o.icon)} ${escHtml(o.label)}</div>
      <div class="text-[10.5px] text-[var(--muted)]">${escHtml(o.shortDesc)}</div>
    </button>`;
  }).join('');

  modal.innerHTML = `
    <div class="kb-sheet-card w-full sm:max-w-lg max-h-[86dvh] card rounded-b-none sm:rounded-2xl flex flex-col overflow-hidden shadow-[var(--shadow-lg)] border-[var(--line-strong)]">
      <div class="px-4 pt-4 pb-2.5 border-b border-[var(--line)] bg-[var(--surface)]/80 flex items-start justify-between gap-2 shrink-0">
        <div class="min-w-0">
          <p class="eyebrow">Writing Assistant · Replace / Append / Copy</p>
          <h3 class="text-base sm:text-lg font-semibold text-[var(--ink)] mt-0.5 truncate">✦ ${escHtml(opts.title)}</h3>
          ${opts.selectionLabel ? `<span class="inline-block mt-1 rounded-full border border-[var(--accent-soft)] bg-[var(--accent-tint)] px-2 py-0.5 text-[10.5px] font-mono text-[var(--accent)]">${escHtml(opts.selectionLabel)}</span>` : ''}
        </div>
        <button type="button" data-shared-close class="btn btn-ghost min-h-[2.2rem] px-2 text-sm shrink-0" aria-label="Close writing assistant">✕</button>
      </div>

      <div class="flex-1 overflow-y-auto min-h-0 p-4 space-y-3">
        ${opts.isEmpty
          ? `<button type="button" data-shared-generate class="w-full min-h-[2.85rem] px-3 py-2 rounded-xl border border-[var(--accent-soft)] bg-[var(--accent-tint)] hover:border-[var(--accent)] text-left text-xs cursor-pointer transition-colors">
              <div class="font-semibold text-[var(--ink)]">✦ Generate from Context / Scratch</div>
              <div class="text-[10.5px] text-[var(--muted)]">Draft text using page &amp; note context</div>
            </button>`
          : ''}
        <div class="grid grid-cols-2 gap-2 text-xs">
          ${actionsHtml}
        </div>

        <div class="grid grid-cols-2 gap-2 text-xs">
          ${opts.onOpenBtw ? `<button type="button" data-shared-btw class="min-h-[2.85rem] px-3 py-2 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)] text-left cursor-pointer transition-colors">
            <div class="font-semibold text-[var(--ink)]">💬 Quick Discuss</div>
            <div class="text-[10.5px] text-[var(--muted)]">Ephemeral /btw side chat</div>
          </button>` : ''}
          ${opts.onOpenImage ? `<button type="button" data-shared-image class="min-h-[2.85rem] px-3 py-2 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)] text-left cursor-pointer transition-colors">
            <div class="font-semibold text-[var(--ink)]">📷 Write from Image</div>
            <div class="text-[10.5px] text-[var(--muted)]">Caption, paragraph or OCR</div>
          </button>` : ''}
        </div>

        ${opts.onSpeakHere ? `<div class="pt-2 border-t border-[var(--line)]"><button type="button" data-shared-speak class="btn btn-secondary min-h-[2.3rem] sm:min-h-[2rem] px-3 text-xs rounded-xl whitespace-nowrap">Dictate Into Block</button></div>` : ''}
      </div>

      <form data-shared-form class="px-4 py-2.5 border-t border-[var(--line)] bg-[var(--surface)]/85 flex items-center gap-1.5 shrink-0" style="padding-bottom: max(0.75rem, env(safe-area-inset-bottom));">
        <button type="button" data-shared-mic class="tool-btn h-9 w-9 px-0 shrink-0" title="Dictate instruction" aria-label="Dictate instruction">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
        </button>
        <input type="text" data-shared-input enterkeyhint="send" placeholder="${opts.isEmpty ? 'Describe what to generate…' : 'Or tell AI how to edit…'}" class="flex-1 min-w-0 h-9 rounded-lg border border-[var(--line-strong)] bg-[var(--card)] px-3 text-base sm:text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none" />
        <button type="submit" class="tool-btn tool-btn-primary h-9 px-3.5 text-xs shrink-0">Run ✦</button>
      </form>
    </div>
  `;

  document.body.append(modal);
  acquireModalLock();
  sharedSheetEl = modal;

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    sharedSheetVoice?.stop();
    sharedSheetVoice = null;
    modal.remove();
    if (sharedSheetEl === modal) sharedSheetEl = null;
    releaseModalLock();
  };

  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  modal.querySelector('[data-shared-close]')?.addEventListener('click', close);
  modal.querySelectorAll<HTMLButtonElement>('[data-shared-ai]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = (btn.dataset.sharedAi || 'fix_typos') as CellAiAction;
      const opt = CELL_AI_OPTIONS.find((o) => o.action === act);
      close();
      opts.onAction(act, opt ? `${opt.icon} ${opt.label}` : act);
    });
  });
  modal.querySelector('[data-shared-btw]')?.addEventListener('click', () => { close(); opts.onOpenBtw?.(); });
  modal.querySelector('[data-shared-image]')?.addEventListener('click', () => { close(); opts.onOpenImage?.(); });
  modal.querySelector('[data-shared-speak]')?.addEventListener('click', () => { close(); opts.onSpeakHere?.(); });
  modal.querySelector('[data-shared-generate]')?.addEventListener('click', () => {
    close();
    opts.onAction('draft', 'AI Generate', opts.generatePrompt || `Generate concise, natural text for "${opts.title}".`);
  });

  const micBtn = modal.querySelector<HTMLButtonElement>('[data-shared-mic]');
  const inp = modal.querySelector<HTMLInputElement>('[data-shared-input]');
  if (inp && window.innerWidth >= 768) {
    window.setTimeout(() => inp.focus(), 40);
  }
  if (micBtn && inp) {
    sharedSheetVoice = attachVoiceController({
      micBtn,
      input: inp,
      storageKey: 'floating_agent_voice_lang',
    });
  }
  modal.querySelector<HTMLFormElement>('[data-shared-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = (inp?.value || '').trim();
    if (!q) return;
    close();
    opts.onAction('chat', `Custom: ${q.slice(0, 28)}`, q);
  });
}
