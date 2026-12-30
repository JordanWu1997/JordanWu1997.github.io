/**
 * Native Universal Phone Keyboard Accessory Bar
 * Single keyboard-row experience across ALL editable fields (Studio cells, Document Mode,
 * Frontmatter inputs, Inline Editor Markdown blocks):
 *   1. Predictive Suggestion Strip (replaces floating /slash & [[wikilink]] / ![image] popups on phone)
 *   2. Inline ✦ AI Tray (all 10 writing actions + inline custom voice/text prompt — zero dark modal popup!)
 *   3. Main 1-Row Keyboard Bar (AI ↔ Format Aa, Undo, Fix, BTW, Image AI, AI Tray, Voice, Dismiss)
 */

import { CELL_AI_OPTIONS, type CellAiAction } from './cellAiHelper';
import { attachVoiceController, type VoiceController } from './voiceInput';

export interface MobileKbSuggestion {
  label: string;
  detail?: string;
  icon?: string;
  thumb?: string;
  onSelect: () => void;
}

export interface MobileKbTargetOpts {
  onFix: () => void;
  onBtw?: () => void;
  onImage?: () => void;
  onRunAiAction?: (action: CellAiAction, label: string, instruction?: string) => void;
  onMoreAi?: () => void;
  onUndo?: () => void;
  onSave?: () => void;
  onVoiceToggle?: () => void;
  onInsertSnippet?: (snippet: string) => void;
  onInsertMedia?: () => void;
}

type EditableEl = HTMLTextAreaElement | HTMLInputElement;

const FORMAT_SNIPPETS: { label: string; snippet: string; title: string }[] = [
  { label: 'H2', snippet: '## ', title: 'Insert Heading 2' },
  { label: '•', snippet: '- ', title: 'Insert Bullet Item' },
  { label: '☐', snippet: '- [ ] ', title: 'Insert Checkbox Task' },
  { label: '>', snippet: '> ', title: 'Insert Blockquote' },
  { label: '<>', snippet: '```\n\n```', title: 'Insert Code Block' },
  { label: '[[]]', snippet: '[[slug]]', title: 'Insert Wikilink' },
  { label: '繁中', snippet: '<div lang="zh-Hant">\n\n</div>', title: 'Insert Traditional Chinese Block' },
];

let barEl: HTMLElement | null = null;
let mode: 'ai' | 'format' = 'ai';
let aiTrayOpen = false;
let suggestions: MobileKbSuggestion[] = [];
let suggestionsTitle = '';
let activeEl: EditableEl | null = null;
let activeOpts: MobileKbTargetOpts | null = null;
let trayVoiceCtrl: VoiceController | null = null;
let hideTimer: number | null = null;
const registeredTargets = new WeakMap<EditableEl, MobileKbTargetOpts>();

function isPhone(): boolean {
  return window.innerWidth < 768;
}

function preventBlur(btn: HTMLButtonElement) {
  const stop = (e: Event) => e.preventDefault();
  btn.addEventListener('pointerdown', stop);
  btn.addEventListener('mousedown', stop);
}

const KB_ICONS = {
  undo: '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>',
  save: '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>',
  fix: '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
  btw: '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
  image: '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
  ai: '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7L12 3z"/></svg>',
  mic: '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>',
  kbDown: '<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="12" rx="2"/><path d="m8 20 4 3 4-3"/></svg>',
};

function mkBtn(label: string, title: string, onClick: () => void, cls = '', isHtml = false): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  if (isHtml) btn.innerHTML = label;
  else btn.textContent = label;
  btn.title = title;
  btn.setAttribute('aria-label', title);
  btn.className =
    `kb-acc-btn shrink-0 h-9 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center justify-center whitespace-nowrap cursor-pointer transition-colors ${cls}`;
  preventBlur(btn);
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    onClick();
  });
  return btn;
}

function closeTrayInternal() {
  aiTrayOpen = false;
  trayVoiceCtrl?.stop();
  trayVoiceCtrl = null;
}

function renderBar() {
  if (!barEl || !activeOpts) return;
  const opts = activeOpts;
  trayVoiceCtrl?.stop();
  trayVoiceCtrl = null;
  barEl.innerHTML = '';

  // 1. Predictive Suggestion Strip (replaces floating /slash & [[wiki]] / ![image] popups on phone)
  if (suggestions.length > 0 && !aiTrayOpen) {
    const strip = document.createElement('div');
    strip.id = 'mobile-kb-suggestions';
    strip.className = 'flex items-center gap-1.5 px-2 py-1.5 border-b border-[var(--line)] bg-[var(--surface)]/95 overflow-x-auto no-scrollbar';
    if (suggestionsTitle) {
      const tag = document.createElement('span');
      tag.className = 'shrink-0 font-mono text-[10px] uppercase tracking-wider text-[var(--muted)] pr-0.5';
      tag.textContent = suggestionsTitle;
      strip.append(tag);
    }
    for (const s of suggestions) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className =
        'kb-acc-btn shrink-0 min-h-[34px] max-w-[200px] px-2.5 rounded-full border border-[var(--line-strong)] bg-[var(--card)] hover:border-[var(--accent)] text-xs text-[var(--ink)] inline-flex items-center gap-1.5 cursor-pointer';
      if (s.thumb) {
        const img = document.createElement('img');
        img.src = s.thumb;
        img.alt = '';
        img.className = 'w-5 h-5 rounded object-cover shrink-0 border border-[var(--line)]';
        chip.append(img);
      } else if (s.icon) {
        const ic = document.createElement('span');
        ic.className = 'shrink-0';
        ic.textContent = s.icon;
        chip.append(ic);
      }
      const lbl = document.createElement('span');
      lbl.className = 'truncate font-medium';
      lbl.textContent = s.label;
      chip.append(lbl);
      preventBlur(chip);
      chip.addEventListener('click', (e) => {
        e.preventDefault();
        s.onSelect();
      });
      strip.append(chip);
    }
    barEl.append(strip);
  }

  // 2. Inline ✦ AI Keyboard Tray (non-blocking, right above main keyboard row!)
  if (aiTrayOpen && opts.onRunAiAction) {
    const tray = document.createElement('div');
    tray.id = 'mobile-kb-ai-tray';
    tray.className = 'px-2 py-2 border-b border-[var(--line)] bg-[var(--surface)]/95 space-y-2';

    // Row A: Scrollable 1-tap chips for all 10 writing actions
    const chipRow = document.createElement('div');
    chipRow.className = 'flex items-center gap-1.5 overflow-x-auto no-scrollbar';
    for (const o of CELL_AI_OPTIONS) {
      const isFix = o.action === 'fix_typos';
      chipRow.append(
        mkBtn(
          `${o.icon} ${o.label}`,
          o.shortDesc,
          () => {
            const targetEl = activeEl;
            closeTrayInternal();
            renderBar();
            opts.onRunAiAction?.(o.action, `${o.icon} ${o.label}`);
            if (targetEl && document.activeElement !== targetEl) {
              // diff panel handles blur/scroll cleanly
            }
          },
          isFix
            ? 'min-h-[36px] rounded-full border-[var(--accent-soft)] bg-[var(--accent-tint)] text-[var(--ink)] font-semibold'
            : 'min-h-[36px] rounded-full border-[var(--line-strong)] bg-[var(--card)] text-[var(--ink)]'
        )
      );
    }
    tray.append(chipRow);

    // Row B: Compact inline custom instruction bar with voice
    const form = document.createElement('form');
    form.className = 'flex items-center gap-1.5';

    const micBtn = document.createElement('button');
    micBtn.type = 'button';
    micBtn.textContent = '🎤';
    micBtn.title = 'Dictate custom instruction';
    micBtn.setAttribute('aria-label', 'Dictate custom instruction');
    micBtn.className = 'kb-acc-btn shrink-0 min-h-[38px] min-w-[38px] rounded-lg border border-[var(--line-strong)] bg-[var(--card)] text-xs inline-flex items-center justify-center cursor-pointer';

    const inp = document.createElement('input');
    inp.type = 'text';
    inp.enterKeyhint = 'send';
    inp.placeholder = 'Tell AI how to edit this block…';
    inp.className = 'flex-1 min-w-0 min-h-[38px] rounded-lg border border-[var(--line-strong)] bg-[var(--card)] px-2.5 text-base text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none';
    inp.addEventListener('blur', () => {
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        const next = document.activeElement;
        if (next && (barEl?.contains(next) || (next instanceof HTMLElement && registeredTargets.has(next as EditableEl)))) {
          return;
        }
        hideBar();
      }, 150);
    });

    const runBtn = document.createElement('button');
    runBtn.type = 'submit';
    runBtn.textContent = 'Run ✦';
    runBtn.className = 'kb-acc-btn btn btn-primary shrink-0 min-h-[38px] px-3 rounded-lg text-xs inline-flex items-center justify-center cursor-pointer';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.setAttribute('aria-label', 'Close AI tray');
    closeBtn.className = 'kb-acc-btn shrink-0 min-h-[38px] min-w-[34px] rounded-lg border border-[var(--line)] bg-[var(--card)] text-[var(--muted)] text-xs inline-flex items-center justify-center cursor-pointer';
    preventBlur(closeBtn);
    closeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      closeTrayInternal();
      renderBar();
      activeEl?.focus();
    });

    form.append(micBtn, inp, runBtn, closeBtn);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = inp.value.trim();
      if (!q) return;
      closeTrayInternal();
      renderBar();
      opts.onRunAiAction?.('chat', `Custom: ${q.slice(0, 28)}`, q);
    });
    trayVoiceCtrl = attachVoiceController({
      micBtn,
      input: inp,
      storageKey: 'floating_agent_voice_lang',
    });

    tray.append(form);
    barEl.append(tray);
  }

  // 3. Main 1-Row Keyboard Bar (48px tall)
  const row = document.createElement('div');
  row.className = 'h-12 flex items-center gap-1 px-1.5';

  const rail = document.createElement('div');
  rail.className = 'flex-1 min-w-0 flex items-center gap-1 overflow-x-auto no-scrollbar';

  if (mode === 'ai') {
    if (opts.onInsertSnippet) {
      rail.append(
        mkBtn('Aa', 'Switch to Markdown formatting tools', () => { mode = 'format'; closeTrayInternal(); renderBar(); }, 'w-9 px-0 border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] font-serif font-semibold')
      );
    }
    if (opts.onUndo) {
      rail.append(
        mkBtn(KB_ICONS.undo, 'Undo last edit', () => opts.onUndo?.(), 'w-9 px-0 border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]', true)
      );
    }
    if (opts.onSave) {
      rail.append(
        mkBtn(KB_ICONS.save, 'Save changes', () => opts.onSave?.(), 'w-9 px-0 border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]', true)
      );
    }
    rail.append(
      mkBtn(KB_ICONS.fix, 'Fix typos & voice errors', () => { closeTrayInternal(); opts.onFix(); }, 'w-9 px-0 border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]', true)
    );
    if (opts.onBtw) {
      rail.append(
        mkBtn(KB_ICONS.btw, 'Quick /btw side discussion', () => { closeTrayInternal(); opts.onBtw?.(); }, 'w-9 px-0 border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]', true)
      );
    }
    if (opts.onImage) {
      rail.append(
        mkBtn(KB_ICONS.image, 'Write from image', () => { closeTrayInternal(); opts.onImage?.(); }, 'w-9 px-0 border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]', true)
      );
    }
    if (opts.onRunAiAction || opts.onMoreAi) {
      rail.append(
        mkBtn(
          KB_ICONS.ai,
          'All writing assistant tools',
          () => {
            if (opts.onRunAiAction) {
              aiTrayOpen = !aiTrayOpen;
              renderBar();
            } else {
              opts.onMoreAi?.();
            }
          },
          aiTrayOpen
            ? 'w-9 px-0 border-[var(--accent)] bg-[var(--accent)] text-white dark:text-[#141413]'
            : 'w-9 px-0 border-[var(--line-strong)] bg-[var(--surface)] text-[var(--accent)]',
          true
        )
      );
    }
  } else {
    rail.append(
      mkBtn(KB_ICONS.ai, 'Switch back to AI writing tools', () => { mode = 'ai'; renderBar(); }, 'w-9 px-0 border-[var(--line-strong)] bg-[var(--surface)] text-[var(--accent)]', true)
    );
    for (const s of FORMAT_SNIPPETS) {
      rail.append(
        mkBtn(s.label, s.title, () => opts.onInsertSnippet?.(s.snippet), 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)] font-mono')
      );
    }
    if (opts.onInsertMedia) {
      rail.append(
        mkBtn(KB_ICONS.image, 'Insert image from Media Library', () => opts.onInsertMedia?.(), 'w-9 px-0 border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]', true)
      );
    }
  }

  const rightDock = document.createElement('div');
  rightDock.className = 'flex items-center gap-1 shrink-0 pl-1 border-l border-[var(--line)]';
  if (opts.onVoiceToggle) {
    rightDock.append(
      mkBtn(KB_ICONS.mic, 'Dictate into this block', () => opts.onVoiceToggle?.(), 'w-9 px-0 border-[var(--line-strong)] bg-[var(--surface)] text-[var(--ink)]', true)
    );
  }
  const dismissBtn = document.createElement('button');
  dismissBtn.type = 'button';
  dismissBtn.innerHTML = KB_ICONS.kbDown;
  dismissBtn.title = 'Hide keyboard';
  dismissBtn.setAttribute('aria-label', 'Hide keyboard');
  dismissBtn.className = 'kb-acc-btn shrink-0 h-9 w-9 rounded-lg border border-[var(--line)] bg-[var(--bg)] text-[var(--muted)] hover:text-[var(--ink)] inline-flex items-center justify-center whitespace-nowrap cursor-pointer';
  dismissBtn.addEventListener('click', () => {
    const el = activeEl;
    hideBar();
    el?.blur();
    if (document.activeElement instanceof HTMLElement && barEl?.contains(document.activeElement)) {
      document.activeElement.blur();
    }
  });
  rightDock.append(dismissBtn);

  row.append(rail, rightDock);
  barEl.append(row);
}

function ensureBar(): HTMLElement {
  if (barEl && document.body.contains(barEl)) return barEl;
  const el = document.createElement('div');
  el.id = 'mobile-kb-accessory-bar';
  el.className = 'hidden md:hidden fixed inset-x-0 z-40 border-t border-[var(--line-strong)] bg-[var(--card)]/97 backdrop-blur-md shadow-[var(--shadow-md)] no-print';
  el.style.bottom = 'var(--kb-offset, 0px)';
  el.setAttribute('role', 'toolbar');
  el.setAttribute('aria-label', 'Mobile writing keyboard bar');
  document.body.append(el);
  barEl = el;
  return el;
}

function showBar(el: EditableEl, opts: MobileKbTargetOpts) {
  if (!isPhone()) return;
  if (hideTimer !== null) {
    window.clearTimeout(hideTimer);
    hideTimer = null;
  }
  activeEl = el;
  activeOpts = opts;
  const bar = ensureBar();
  renderBar();
  bar.classList.remove('hidden');
  document.documentElement.classList.add('kb-bar-active');
}

function hideBar() {
  closeTrayInternal();
  suggestions = [];
  suggestionsTitle = '';
  activeEl = null;
  activeOpts = null;
  barEl?.classList.add('hidden');
  document.documentElement.classList.remove('kb-bar-active');
}

export function setMobileKbSuggestions(items: MobileKbSuggestion[], title = '') {
  if (!isPhone()) return;
  suggestions = items.slice(0, 12);
  suggestionsTitle = title;
  if (barEl && activeOpts) {
    renderBar();
  }
}

export function clearMobileKbSuggestions() {
  if (!suggestions.length) return;
  suggestions = [];
  suggestionsTitle = '';
  if (barEl && activeOpts && !barEl.classList.contains('hidden')) {
    renderBar();
  }
}

export function openMobileKbAiTray(el?: EditableEl | null) {
  if (!isPhone()) return;
  const target = el || activeEl;
  if (target) {
    const opts = registeredTargets.get(target);
    if (opts) {
      if (document.activeElement !== target) target.focus();
      mode = 'ai';
      aiTrayOpen = true;
      showBar(target, opts);
      return;
    }
  }
  if (activeOpts && activeEl) {
    mode = 'ai';
    aiTrayOpen = true;
    renderBar();
    barEl?.classList.remove('hidden');
    document.documentElement.classList.add('kb-bar-active');
  }
}

export function registerMobileKeyboardTarget(el: EditableEl, opts: MobileKbTargetOpts) {
  registeredTargets.set(el, opts);
  if (el.dataset.kbBarBound === '1') return;
  el.dataset.kbBarBound = '1';

  el.addEventListener('focus', () => {
    const latest = registeredTargets.get(el);
    if (!latest) return;
    showBar(el, latest);
    window.setTimeout(() => {
      if (document.activeElement === el && isPhone()) {
        try {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch {}
      }
    }, 220);
  });

  el.addEventListener('blur', () => {
    if (hideTimer !== null) window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => {
      const next = document.activeElement;
      if (next && barEl?.contains(next)) return;
      if (next instanceof HTMLElement && registeredTargets.has(next as EditableEl)) return;
      hideBar();
    }, 150);
  });
}

window.addEventListener('resize', () => {
  if (!isPhone() && barEl && !barEl.classList.contains('hidden')) {
    hideBar();
  }
});
