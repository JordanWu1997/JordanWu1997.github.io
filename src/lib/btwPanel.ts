/**
 * Ephemeral /btw Side-Discussion Panel
 * Quick read-only writing partner for brainstorming, checking wording, or querying vault notes
 * without polluting main Noir chat history or mutating any files.
 */

import { renderStudioMarkdown } from './markdownPreview';
import { attachVoiceController, type VoiceController } from './voiceInput';
import { acquireModalLock, releaseModalLock } from './modalLock';

export interface BtwContext {
  label: string;
  currentPath: string;
  currentContent: string;
  selectedCell: string;
  selectedText?: string;
  onReplace?: (text: string) => void;
  onAppend?: (text: string) => void;
  onInsertCellBelow?: (text: string) => void;
  onStatus?: (msg: string) => void;
}

interface BtwTurn {
  role: 'user' | 'assistant';
  content: string;
}

const BTW_STARTERS = [
  'Any logic or clarity gaps?',
  'Check grammar & wording',
  'Brainstorm 3 angles',
  'Related notes in vault?',
];

const threadsByPath = new Map<string, BtwTurn[]>();
let panelEl: HTMLElement | null = null;
let activeCtx: BtwContext | null = null;
let voiceCtrl: VoiceController | null = null;
let streamAc: AbortController | null = null;
let useVault = true;

function esc(s: string): string {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

function getThread(pathKey: string): BtwTurn[] {
  const k = pathKey || '__scratch__';
  let t = threadsByPath.get(k);
  if (!t) {
    t = [];
    threadsByPath.set(k, t);
  }
  return t;
}

let panelLocked = false;
export function closeBtwPanel() {
  streamAc?.abort();
  streamAc = null;
  voiceCtrl?.stop();
  voiceCtrl = null;
  if (panelEl) {
    panelEl.remove();
    panelEl = null;
  }
  if (panelLocked) {
    panelLocked = false;
    releaseModalLock();
  }
}

function renderMessages(listEl: HTMLElement, ctx: BtwContext) {
  const turns = getThread(ctx.currentPath);
  if (!turns.length) {
    listEl.innerHTML = `
      <div class="space-y-2 py-2">
        <p class="text-xs text-[var(--muted)] leading-relaxed">
          Quick read-only side chat for <strong>${esc(ctx.label)}</strong>. Nothing here saves or alters Noir chat history — insert anything you like in one tap.
        </p>
        <div class="grid grid-cols-1 gap-1.5">
          ${BTW_STARTERS.map(
            (s) => `<button type="button" data-btw-starter="${esc(s)}" class="text-left justify-start px-3 py-2 rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)] text-xs text-[var(--ink)] cursor-pointer transition-colors">→ ${esc(s)}</button>`
          ).join('')}
        </div>
      </div>
    `;
    listEl.querySelectorAll<HTMLButtonElement>('[data-btw-starter]').forEach((b) => {
      b.addEventListener('click', () => {
        const q = b.dataset.btwStarter || '';
        if (q) sendBtwQuestion(q);
      });
    });
    return;
  }

  listEl.innerHTML = '';
  turns.forEach((turn, idx) => {
    const bubble = document.createElement('div');
    if (turn.role === 'user') {
      bubble.className = 'ml-6 rounded-2xl rounded-br-sm bg-[var(--accent-tint)] border border-[var(--accent-soft)] px-3 py-2 text-xs text-[var(--ink)] whitespace-pre-wrap break-words';
      bubble.textContent = turn.content;
      listEl.append(bubble);
      return;
    }

    bubble.className = 'mr-1 rounded-2xl rounded-bl-sm bg-[var(--surface)] border border-[var(--line)] p-3 space-y-2 text-xs text-[var(--ink)]';
    const prose = document.createElement('div');
    prose.className = 'prose-editorial max-w-none text-xs leading-relaxed break-words';
    prose.innerHTML = renderStudioMarkdown(turn.content);
    bubble.append(prose);

    if (turn.content.trim()) {
      const actions = document.createElement('div');
      actions.className = 'flex flex-wrap items-center gap-1 pt-2 border-t border-[var(--line)]';
      const mkChip = (label: string, fn: () => void) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = label;
        btn.className = 'min-h-[2rem] sm:min-h-[1.5rem] px-2 py-0.5 rounded-full border border-[var(--line-strong)] bg-[var(--card)] hover:border-[var(--accent)] text-[10.5px] font-medium text-[var(--ink)] cursor-pointer transition-colors';
        btn.addEventListener('click', fn);
        return btn;
      };
      if (ctx.onAppend) {
        actions.append(mkChip('+ Append', () => {
          ctx.onAppend?.(turn.content);
          ctx.onStatus?.('Appended /btw reply ✓');
        }));
      }
      if (ctx.onInsertCellBelow) {
        actions.append(mkChip('+ New Cell', () => {
          ctx.onInsertCellBelow?.(turn.content);
          ctx.onStatus?.('Inserted /btw reply as new cell ✓');
        }));
      }
      if (ctx.onReplace) {
        actions.append(mkChip(ctx.selectedText ? '⇄ Replace Sel' : '⇄ Replace', () => {
          ctx.onReplace?.(turn.content);
          ctx.onStatus?.('Replaced with /btw reply ✓');
        }));
      }
      actions.append(mkChip('🔖 Spark', async () => {
        try {
          const r = await fetch('/api/edit/sparks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: turn.content.slice(0, 1200),
              tags: ['btw', ctx.currentPath.split('/').pop()?.replace('.md', '') || 'note'].filter(Boolean),
            }),
          });
          ctx.onStatus?.(r.ok ? 'Saved /btw reply to Sparks ✓' : 'Could not save Spark');
        } catch {
          ctx.onStatus?.('Network error saving Spark');
        }
      }));
      const copyBtn = mkChip('📋 Copy', async () => {
        try {
          await navigator.clipboard.writeText(turn.content);
          copyBtn.textContent = '✓ Copied';
          setTimeout(() => { copyBtn.textContent = '📋 Copy'; }, 1400);
        } catch {}
      });
      actions.append(copyBtn);
      actions.setAttribute('data-btw-turn-actions', String(idx));
      bubble.append(actions);
    }
    listEl.append(bubble);
  });
  listEl.scrollTop = listEl.scrollHeight;
}

async function sendBtwQuestion(question: string) {
  if (!panelEl || !activeCtx) return;
  const ctx = activeCtx;
  const q = question.trim();
  if (!q) return;

  const listEl = panelEl.querySelector<HTMLElement>('[data-btw-list]');
  const statusEl = panelEl.querySelector<HTMLElement>('[data-btw-status]');
  const sendBtn = panelEl.querySelector<HTMLButtonElement>('[data-btw-send]');
  const turns = getThread(ctx.currentPath);
  const historyBefore = turns.slice(-8).map((t) => ({ role: t.role, content: t.content }));

  turns.push({ role: 'user', content: q });
  const assistantTurn: BtwTurn = { role: 'assistant', content: '' };
  turns.push(assistantTurn);

  if (listEl) renderMessages(listEl, ctx);
  if (statusEl) statusEl.textContent = 'Thinking…';
  if (sendBtn) sendBtn.disabled = true;

  streamAc?.abort();
  streamAc = new AbortController();

  try {
    const res = await fetch('/api/edit/btw', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: q,
        history: historyBefore,
        currentPath: ctx.currentPath,
        currentContent: (ctx.currentContent || '').slice(0, 6000),
        selectedCell: (ctx.selectedCell || '').slice(0, 4000),
        selectedText: (ctx.selectedText || '').slice(0, 3000),
        useVaultSearch: useVault,
        stream: true,
      }),
      signal: streamAc.signal,
    });
    if (!res.ok || !res.body) {
      const err = await res.json().catch(() => ({ error: 'Local AI is offline.' }));
      assistantTurn.content = `_${err.error || 'Local AI is offline.'}_`;
      if (statusEl) statusEl.textContent = 'Offline';
    } else {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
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
            if (ev.type === 'start' && statusEl) statusEl.textContent = ev.model || 'Connected';
            else if (ev.type === 'token' && ev.text) {
              assistantTurn.content += ev.text;
              if (statusEl) statusEl.textContent = 'Streaming…';
              if (listEl) renderMessages(listEl, ctx);
            } else if (ev.type === 'error') {
              assistantTurn.content = `_${ev.error || 'Error generating reply.'}_`;
            }
          } catch {}
        }
      }
      if (!assistantTurn.content.trim()) {
        assistantTurn.content = '_No reply returned._';
      }
      if (statusEl) statusEl.textContent = 'Ready';
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      if (!assistantTurn.content.trim()) assistantTurn.content = '_Stopped._';
    } else {
      assistantTurn.content = '_Could not reach local AI._';
      if (statusEl) statusEl.textContent = 'Offline';
    }
  } finally {
    if (sendBtn) sendBtn.disabled = false;
    if (listEl) renderMessages(listEl, ctx);
  }
}

export function openBtwPanel(ctx: BtwContext) {
  closeBtwPanel();
  activeCtx = ctx;

  const isPhone = window.innerWidth < 640;
  const wrap = document.createElement('div');
  wrap.id = 'writing-btw-panel';
  wrap.className = isPhone
    ? 'kb-sheet-overlay fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end justify-center no-print'
    : 'fixed right-4 bottom-4 z-50 w-[390px] max-w-[94vw] no-print';
  if (isPhone) wrap.style.bottom = 'var(--kb-offset, 0px)';
  wrap.setAttribute('role', 'dialog');
  wrap.setAttribute('aria-label', 'Quick /btw Side Discussion');

  const fileSlug = ctx.currentPath ? ctx.currentPath.split('/').pop() || ctx.currentPath : 'untitled';
  const selTag = ctx.selectedText ? ` · ✂ ${ctx.selectedText.length} chars` : '';

  wrap.innerHTML = `
    <div class="w-full ${isPhone ? 'kb-sheet-card rounded-t-3xl rounded-b-none max-h-[82dvh]' : 'rounded-2xl max-h-[76vh]'} card flex flex-col overflow-hidden shadow-[var(--shadow-lg)] border-[var(--accent-soft)] bg-[var(--card)]" style="padding-bottom: max(0.5rem, env(safe-area-inset-bottom));">
      <div class="px-3.5 py-2.5 border-b border-[var(--line)] bg-[var(--surface)]/90 flex items-center justify-between gap-2 shrink-0">
        <div class="min-w-0">
          <div class="flex items-center gap-1.5">
            <span class="font-semibold text-sm text-[var(--ink)]">💬 /btw</span>
            <span data-btw-status class="text-[10.5px] font-mono text-[var(--muted)] truncate">Ready</span>
          </div>
          <div class="text-[10.5px] font-mono text-[var(--accent)] truncate">${esc(ctx.label)} · ${esc(fileSlug)}${esc(selTag)}</div>
        </div>
        <div class="flex items-center gap-1 shrink-0">
          <button type="button" data-btw-vault class="min-h-[2rem] sm:min-h-[1.6rem] px-2 rounded-full border text-[10.5px] font-medium cursor-pointer transition-colors ${useVault ? 'border-[var(--accent-soft)] bg-[var(--accent-tint)] text-[var(--accent)]' : 'border-[var(--line-strong)] bg-[var(--card)] text-[var(--muted)]'}" title="Toggle vault context lookup">🔍 Vault</button>
          <button type="button" data-btw-clear class="min-h-[2rem] sm:min-h-[1.6rem] px-2 rounded-lg border border-[var(--line)] bg-[var(--card)] hover:border-[var(--accent)] text-[10.5px] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer" title="Clear ephemeral /btw thread">↺ Clear</button>
          <button type="button" data-btw-close class="min-h-[2rem] min-w-[2rem] sm:min-h-[1.6rem] sm:min-w-[1.6rem] rounded-lg hover:bg-[var(--card)] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer" aria-label="Close /btw panel">✕</button>
        </div>
      </div>

      <div data-btw-list class="flex-1 overflow-y-auto p-3 space-y-2.5 min-h-[140px]"></div>

      <form data-btw-form class="px-3 py-2 border-t border-[var(--line)] bg-[var(--surface)]/70 flex items-end gap-1.5 shrink-0">
        <button type="button" data-btw-mic class="btn btn-secondary min-h-[2.6rem] sm:min-h-[2.1rem] px-2.5 text-xs rounded-xl shrink-0" title="Tap: quick voice · Hold: continuous">🎤</button>
        <textarea
          data-btw-input
          rows="1"
          enterkeyhint="send"
          placeholder="Ask /btw about this block or brainstorm…"
          class="flex-1 min-w-0 max-h-24 rounded-xl border border-[var(--line-strong)] bg-[var(--card)] px-3 py-2 text-base sm:text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none resize-none"
        ></textarea>
        <button type="submit" data-btw-send class="btn btn-primary min-h-[2.6rem] sm:min-h-[2.1rem] px-3 text-xs rounded-xl shrink-0">Send</button>
      </form>
    </div>
  `;

  document.body.append(wrap);
  if (isPhone && !panelLocked) {
    panelLocked = true;
    acquireModalLock();
  }
  panelEl = wrap;

  const listEl = wrap.querySelector<HTMLElement>('[data-btw-list]')!;
  const vaultBtn = wrap.querySelector<HTMLButtonElement>('[data-btw-vault]');
  const clearBtn = wrap.querySelector<HTMLButtonElement>('[data-btw-clear]');
  const closeBtn = wrap.querySelector<HTMLButtonElement>('[data-btw-close]');
  const form = wrap.querySelector<HTMLFormElement>('[data-btw-form]');
  const inp = wrap.querySelector<HTMLTextAreaElement>('[data-btw-input]')!;
  const micBtn = wrap.querySelector<HTMLButtonElement>('[data-btw-mic]')!;

  renderMessages(listEl, ctx);

  if (isPhone) {
    wrap.addEventListener('click', (e) => { if (e.target === wrap) closeBtwPanel(); });
  }
  closeBtn?.addEventListener('click', closeBtwPanel);
  vaultBtn?.addEventListener('click', () => {
    useVault = !useVault;
    vaultBtn.className = `min-h-[2rem] sm:min-h-[1.6rem] px-2 rounded-full border text-[10.5px] font-medium cursor-pointer transition-colors ${useVault ? 'border-[var(--accent-soft)] bg-[var(--accent-tint)] text-[var(--accent)]' : 'border-[var(--line-strong)] bg-[var(--card)] text-[var(--muted)]'}`;
  });
  clearBtn?.addEventListener('click', () => {
    threadsByPath.set(ctx.currentPath || '__scratch__', []);
    renderMessages(listEl, ctx);
  });

  voiceCtrl = attachVoiceController({
    micBtn,
    input: inp,
    storageKey: 'floating_agent_voice_lang',
  });

  inp.addEventListener('focus', () => {
    if (window.innerWidth < 768) {
      window.setTimeout(() => { listEl.scrollTop = listEl.scrollHeight; }, 180);
    }
  });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const q = inp.value.trim();
      if (q) {
        inp.value = '';
        sendBtwQuestion(q);
      }
    } else if (e.key === 'Escape') {
      closeBtwPanel();
    }
  });
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = inp.value.trim();
    if (q) {
      inp.value = '';
      sendBtwQuestion(q);
    }
  });

  setTimeout(() => inp.focus(), 40);
}
