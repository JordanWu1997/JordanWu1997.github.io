/**
 * Human-in-the-Loop Thought Crystallization Review Card
 *
 * Lets the owner speak/type rough thoughts or brainstorm with Noir, then:
 *  1. Organize, rephrase & refine via POST /api/edit/crystallize (zero disk writes yet!)
 *  2. Preview or edit Title, Type (Diary/Engineering/Movie/Book), Summary, Tags & Body
 *  3. Iteratively refine with 1-tap chips (More Concise, Bilingual, Warmer Tone, Custom) + Undo
 *  4. Explicitly approve: Save Draft (Git commit + Open Studio) OR Approve & Publish Live!
 */

import { renderStudioMarkdown } from './markdownPreview';
import { ChangeHistory } from './changeTracker';

export interface CrystallizedDraft {
  title: string;
  slug: string;
  type: 'diary' | 'engineering' | 'movie' | 'book';
  lang: 'en' | 'zh-Hant' | 'bilingual';
  summary: string;
  tags: string[];
  date: string;
  body: string;
  path: string;
  creator?: string;
  year?: number;
  rating?: number;
  status?: 'finished' | 'reading' | 'watching';
}

function esc(s: string): string {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

function buildMarkdownFile(d: CrystallizedDraft): string {
  const escQ = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ').trim();
  const tagsYaml = '[' + d.tags.map((t) => `"${escQ(t)}"`).join(', ') + ']';
  const lines = [
    '---',
    `title: "${escQ(d.title)}"`,
    `date: ${d.date}`,
    `type: "${d.type}"`,
    `lang: "${d.lang}"`,
    `summary: "${escQ(d.summary)}"`,
    `tags: ${tagsYaml}`,
  ];
  if (d.type === 'movie' || d.type === 'book') {
    if (d.creator && d.creator.trim()) lines.push(`creator: "${escQ(d.creator)}"`);
    if (d.year && d.year >= 1800 && d.year <= 2100) lines.push(`year: ${d.year}`);
    if (d.rating && d.rating >= 1 && d.rating <= 5) lines.push(`rating: ${d.rating}`);
    if (d.status && ['finished', 'reading', 'watching'].includes(d.status)) lines.push(`status: "${d.status}"`);
  }
  lines.push('---', '', d.body.trim(), '');
  return lines.join('\n');
}

function sanitizeSlug(raw: string, fallback: string): string {
  const s = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  return s || fallback;
}

export function mountCrystallizeCard(opts: {
  container: HTMLElement;
  scrollEl: HTMLElement | null;
  rawText: string;
  noteType?: 'auto' | 'diary' | 'engineering' | 'movie' | 'book';
  onNarrate?: (msg: string, mood: 'idle' | 'thinking' | 'speaking' | 'working' | 'happy' | 'alert') => void;
}) {
  const card = document.createElement('div');
  card.className =
    'mr-auto w-full rounded-2xl border-2 border-[var(--accent-soft)] bg-[var(--card)] p-3.5 space-y-3 text-xs shadow-sm';
  card.setAttribute('data-crystallize-card', '1');
  card.innerHTML = `
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <span class="h-2.5 w-2.5 rounded-full bg-[var(--accent)] animate-pulse shrink-0" data-cr-dot></span>
        <strong class="text-sm text-[var(--ink)] truncate">💎 Crystallizing Thoughts</strong>
      </div>
      <span class="text-[11px] font-mono text-[var(--muted)] shrink-0" data-cr-status>Organizing…</span>
    </div>
    <div data-cr-body class="text-[var(--muted)] py-2">
      Rephrasing, organizing &amp; finding [[wikilinks]] with your local LLM…
    </div>
  `;
  opts.container.append(card);
  if (opts.scrollEl) opts.scrollEl.scrollTop = opts.scrollEl.scrollHeight;

  const dotEl = card.querySelector<HTMLElement>('[data-cr-dot]');
  const statusEl = card.querySelector<HTMLElement>('[data-cr-status]');
  const bodyEl = card.querySelector<HTMLElement>('[data-cr-body]');

  const hist = new ChangeHistory<CrystallizedDraft>(15);
  let draft: CrystallizedDraft | null = null;
  let viewMode: 'preview' | 'edit' = 'preview';
  let busy = false;

  async function requestCrystallize(refineInstruction = '') {
    if (busy) return;
    busy = true;
    dotEl?.classList.add('animate-pulse');
    if (statusEl) statusEl.textContent = refineInstruction ? 'Refining…' : 'Crystallizing…';
    opts.onNarrate?.(
      refineInstruction ? `🐾 Refining draft (${refineInstruction.slice(0, 32)})…` : '🐾 Organizing & crystallizing your thoughts…',
      'thinking'
    );

    try {
      const res = await fetch('/api/edit/crystallize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: opts.rawText,
          noteType: draft ? draft.type : (opts.noteType || 'auto'),
          refineInstruction,
          previousDraft: draft ? { title: draft.title, summary: draft.summary, tags: draft.tags, body: draft.body, type: draft.type, lang: draft.lang } : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok || !data?.draft) {
        throw new Error(data?.error || 'Local AI is currently offline.');
      }
      draft = data.draft as CrystallizedDraft;
      if (hist.getCurrent() === null) hist.reset({ ...draft, tags: [...draft.tags] }, 'Initial');
      else hist.push({ ...draft, tags: [...draft.tags] }, refineInstruction || 'Regenerate', 0);

      dotEl?.classList.remove('animate-pulse');
      if (statusEl) statusEl.textContent = `Ready · ${Math.round((data.latencyMs || 0) / 100) / 10}s`;
      opts.onNarrate?.('🐾 Draft ready — review, refine, or approve to publish!', 'happy');
      renderReviewUI();
    } catch (err: any) {
      dotEl?.classList.remove('animate-pulse');
      if (statusEl) statusEl.textContent = 'Failed';
      opts.onNarrate?.('🐾 Could not crystallize right now — tap ↻ Retry.', 'alert');
      if (bodyEl) {
        bodyEl.innerHTML = `
          <div class="space-y-2.5">
            <p class="text-red-600 dark:text-red-400">${esc(err?.message || 'Local AI unavailable.')}</p>
            <div class="flex flex-wrap gap-2">
              <button type="button" data-cr-retry class="btn btn-primary min-h-[2.6rem] sm:min-h-[2rem] px-3.5 text-xs">↻ Retry</button>
              <button type="button" data-cr-discard class="btn btn-secondary min-h-[2.6rem] sm:min-h-[2rem] px-3 text-xs">✕ Dismiss</button>
            </div>
          </div>
        `;
        bodyEl.querySelector('[data-cr-retry]')?.addEventListener('click', () => requestCrystallize(refineInstruction));
        bodyEl.querySelector('[data-cr-discard]')?.addEventListener('click', () => card.remove());
      }
    } finally {
      busy = false;
      if (opts.scrollEl) opts.scrollEl.scrollTop = opts.scrollEl.scrollHeight;
    }
  }

  function syncDraftFromInputs() {
    if (!draft || !bodyEl) return;
    const tIn = bodyEl.querySelector<HTMLInputElement>('[data-cr-title]');
    const typeSel = bodyEl.querySelector<HTMLSelectElement>('[data-cr-type]');
    const sumIn = bodyEl.querySelector<HTMLInputElement>('[data-cr-summary]');
    const tagsIn = bodyEl.querySelector<HTMLInputElement>('[data-cr-tags]');
    const mdTa = bodyEl.querySelector<HTMLTextAreaElement>('[data-cr-md]');
    const creatorIn = bodyEl.querySelector<HTMLInputElement>('[data-cr-creator]');
    const yearIn = bodyEl.querySelector<HTMLInputElement>('[data-cr-year]');
    const ratingSel = bodyEl.querySelector<HTMLSelectElement>('[data-cr-rating]');
    const statusSel = bodyEl.querySelector<HTMLSelectElement>('[data-cr-status-sel]');
    if (tIn) draft.title = tIn.value.trim() || draft.title;
    if (typeSel) draft.type = (typeSel.value as any) || draft.type;
    if (sumIn) draft.summary = sumIn.value.trim() || draft.summary;
    if (tagsIn) {
      const parsed = tagsIn.value.split(',').map((s) => s.trim()).filter(Boolean);
      if (parsed.length) draft.tags = parsed;
    }
    if (mdTa) draft.body = mdTa.value;
    if (creatorIn) draft.creator = creatorIn.value.trim() || undefined;
    if (yearIn) {
      const y = parseInt(yearIn.value, 10);
      draft.year = Number.isFinite(y) && y >= 1800 && y <= 2100 ? y : undefined;
    }
    if (ratingSel) {
      const r = parseInt(ratingSel.value, 10);
      draft.rating = Number.isFinite(r) && r >= 1 && r <= 5 ? r : undefined;
    }
    if (statusSel) {
      const st = statusSel.value;
      draft.status = st === 'finished' || st === 'reading' || st === 'watching' ? st : undefined;
    }
    const baseSlug = sanitizeSlug(draft.slug || draft.title, `${draft.type}-${draft.date}`);
    draft.slug = baseSlug;
    draft.path = `src/content/notes/${baseSlug}.md`;
  }

  function renderReviewUI() {
    if (!bodyEl || !draft) return;
    const undoCount = hist.undoCount();
    bodyEl.innerHTML = `
      <div class="space-y-2.5 text-[var(--ink)]">
        <!-- Title & Type -->
        <div class="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2">
          <input
            type="text"
            data-cr-title
            value="${esc(draft.title)}"
            aria-label="Note title"
            class="w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-base sm:text-xs font-semibold text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
          />
          <select
            data-cr-type
            aria-label="Note type"
            class="rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-base sm:text-xs text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
          >
            <option value="diary" ${draft.type === 'diary' ? 'selected' : ''}>📔 Diary</option>
            <option value="engineering" ${draft.type === 'engineering' ? 'selected' : ''}>⚙ Engineering</option>
            <option value="movie" ${draft.type === 'movie' ? 'selected' : ''}>🎬 Movie</option>
            <option value="book" ${draft.type === 'book' ? 'selected' : ''}>📚 Book</option>
          </select>
        </div>

        <!-- Summary & Tags -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <input
            type="text"
            data-cr-summary
            value="${esc(draft.summary)}"
            placeholder="One-line summary…"
            aria-label="Summary"
            class="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)]/70 px-3 py-1.5 text-base sm:text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          />
          <input
            type="text"
            data-cr-tags
            value="${esc(draft.tags.join(', '))}"
            placeholder="tags, comma-separated"
            aria-label="Tags"
            class="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)]/70 px-3 py-1.5 text-base sm:text-xs font-mono text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        ${
          draft.type === 'movie' || draft.type === 'book'
            ? `<div class="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)]/45 p-2">
                <input
                  type="text"
                  data-cr-creator
                  value="${esc(draft.creator || '')}"
                  placeholder="${draft.type === 'movie' ? 'Director' : 'Author'}"
                  aria-label="Creator"
                  class="w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 py-1.5 text-base sm:text-xs text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                />
                <input
                  type="number"
                  data-cr-year
                  min="1880"
                  max="2100"
                  value="${draft.year ? String(draft.year) : ''}"
                  placeholder="Year"
                  aria-label="Release or publication year"
                  class="w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-2.5 py-1.5 text-base sm:text-xs font-mono text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                />
                <select
                  data-cr-rating
                  aria-label="Rating"
                  class="w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1.5 text-base sm:text-xs text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="" ${!draft.rating ? 'selected' : ''}>Rating —</option>
                  <option value="5" ${draft.rating === 5 ? 'selected' : ''}>★★★★★ (5)</option>
                  <option value="4" ${draft.rating === 4 ? 'selected' : ''}>★★★★☆ (4)</option>
                  <option value="3" ${draft.rating === 3 ? 'selected' : ''}>★★★☆☆ (3)</option>
                  <option value="2" ${draft.rating === 2 ? 'selected' : ''}>★★☆☆☆ (2)</option>
                  <option value="1" ${draft.rating === 1 ? 'selected' : ''}>★☆☆☆☆ (1)</option>
                </select>
                <select
                  data-cr-status-sel
                  aria-label="Status"
                  class="w-full rounded-lg border border-[var(--line)] bg-[var(--card)] px-2 py-1.5 text-base sm:text-xs text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="finished" ${(!draft.status || draft.status === 'finished') ? 'selected' : ''}>Finished</option>
                  <option value="watching" ${draft.status === 'watching' ? 'selected' : ''}>Watching</option>
                  <option value="reading" ${draft.status === 'reading' ? 'selected' : ''}>Reading</option>
                </select>
              </div>`
            : ''
        }

        <!-- Preview / Edit Toggle + Path -->
        <div class="flex items-center justify-between gap-2 text-[11px]">
          <span class="font-mono text-[var(--muted)] truncate">${esc(draft.path)}</span>
          <div class="inline-flex rounded-lg border border-[var(--line)] bg-[var(--surface)] p-0.5 shrink-0">
            <button type="button" data-cr-view="preview" class="min-h-[2rem] sm:min-h-0 px-2.5 py-0.5 rounded-md cursor-pointer ${viewMode === 'preview' ? 'bg-[var(--card)] text-[var(--ink)] font-semibold shadow-xs' : 'text-[var(--muted)]'}">Preview</button>
            <button type="button" data-cr-view="edit" class="min-h-[2rem] sm:min-h-0 px-2.5 py-0.5 rounded-md cursor-pointer ${viewMode === 'edit' ? 'bg-[var(--card)] text-[var(--ink)] font-semibold shadow-xs' : 'text-[var(--muted)]'}">Edit MD</button>
          </div>
        </div>

        <!-- Body Area -->
        ${
          viewMode === 'preview'
            ? `<div class="rounded-xl border border-[var(--line)] bg-[var(--surface)]/55 p-3 prose-editorial max-w-none text-xs sm:text-[13px] max-h-64 overflow-y-auto">${renderStudioMarkdown(draft.body)}</div>`
            : `<textarea data-cr-md rows="8" class="w-full rounded-xl border border-[var(--line-strong)] bg-[var(--surface)] p-3 font-mono text-base sm:text-xs leading-relaxed text-[var(--ink)] focus:border-[var(--accent)] focus:outline-none resize-y">${esc(draft.body)}</textarea>`
        }

        <!-- 1-Tap Iterative Refinement Strip -->
        <div class="flex flex-wrap items-center gap-1.5">
          <button type="button" data-cr-refine="Make it sharper and more concise while keeping the core insights." class="min-h-[2.45rem] sm:min-h-[1.8rem] px-3 sm:px-2.5 py-1 sm:py-0.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)] text-xs sm:text-[11px] cursor-pointer">✨ Concise</button>
          <button type="button" data-cr-refine="Make it bilingual: clean English first, followed by natural Traditional Chinese wrapped in <div lang=\\"zh-Hant\\">...</div>." class="min-h-[2.45rem] sm:min-h-[1.8rem] px-3 sm:px-2.5 py-1 sm:py-0.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)] text-xs sm:text-[11px] cursor-pointer">🌐 Bilingual</button>
          <button type="button" data-cr-refine="Rephrase in a warmer, reflective personal diary tone while preserving every real detail." class="min-h-[2.45rem] sm:min-h-[1.8rem] px-3 sm:px-2.5 py-1 sm:py-0.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)] text-xs sm:text-[11px] cursor-pointer">🪄 Warmer</button>
          <button type="button" data-cr-refine="Re-organize with clearer headings and bullet takeaways." class="min-h-[2.45rem] sm:min-h-[1.8rem] px-3 sm:px-2.5 py-1 sm:py-0.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--accent)] text-xs sm:text-[11px] cursor-pointer">↻ Re-organize</button>
          ${undoCount > 0 ? `<button type="button" data-cr-undo class="min-h-[2.45rem] sm:min-h-[1.8rem] px-3 sm:px-2.5 py-1 sm:py-0.5 rounded-full border border-[var(--accent-soft)] bg-[var(--accent-tint)]/60 text-xs sm:text-[11px] font-medium cursor-pointer">↩ Undo (${undoCount})</button>` : ''}
        </div>

        <!-- Custom Refinement Input -->
        <form data-cr-refine-form class="flex items-center gap-1.5">
          <input
            type="text"
            data-cr-refine-input
            placeholder="Tell Noir how to refine (e.g. emphasize X, change tone)…"
            class="flex-1 min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 sm:py-1.5 text-base sm:text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          <button type="submit" class="btn btn-secondary min-h-[2.6rem] sm:min-h-[1.95rem] px-3 text-xs rounded-xl shrink-0">Refine</button>
        </form>

        <!-- Human-in-the-Loop Approval Footer -->
        <div class="pt-2 border-t border-[var(--line)] flex flex-wrap items-center gap-2">
          <button type="button" data-cr-publish class="flex-1 sm:flex-none btn btn-primary min-h-[2.75rem] sm:min-h-[2.1rem] px-4 text-xs rounded-xl">
            🚀 Approve &amp; Publish Live
          </button>
          <button type="button" data-cr-save class="flex-1 sm:flex-none btn btn-secondary min-h-[2.75rem] sm:min-h-[2.1rem] px-3.5 text-xs rounded-xl">
            💾 Save Draft
          </button>
          <button type="button" data-cr-discard class="btn btn-ghost min-h-[2.75rem] sm:min-h-[2.1rem] px-3 text-xs text-[var(--muted)]">
            ✕ Discard
          </button>
        </div>
        <div data-cr-result class="hidden rounded-xl border px-3 py-2 text-xs"></div>
      </div>
    `;

    bodyEl.querySelector<HTMLSelectElement>('[data-cr-type]')?.addEventListener('change', () => {
      syncDraftFromInputs();
      renderReviewUI();
    });

    bodyEl.querySelectorAll<HTMLButtonElement>('[data-cr-view]').forEach((b) => {
      b.addEventListener('click', () => {
        syncDraftFromInputs();
        viewMode = b.dataset.crView === 'edit' ? 'edit' : 'preview';
        renderReviewUI();
      });
    });

    bodyEl.querySelectorAll<HTMLButtonElement>('[data-cr-refine]').forEach((b) => {
      b.addEventListener('click', () => {
        syncDraftFromInputs();
        requestCrystallize(b.dataset.crRefine || '');
      });
    });

    bodyEl.querySelector<HTMLFormElement>('[data-cr-refine-form]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = bodyEl.querySelector<HTMLInputElement>('[data-cr-refine-input]');
      const inst = (inp?.value || '').trim();
      if (!inst) return;
      syncDraftFromInputs();
      requestCrystallize(inst);
    });

    bodyEl.querySelector('[data-cr-undo]')?.addEventListener('click', () => {
      const prev = hist.undo();
      if (prev) {
        draft = { ...prev.state, tags: [...prev.state.tags] };
        renderReviewUI();
      }
    });

    bodyEl.querySelector('[data-cr-discard]')?.addEventListener('click', () => {
      card.remove();
      opts.onNarrate?.('🐾 Draft discarded — nothing was saved.', 'idle');
    });

    const saveOrPublish = async (publish: boolean) => {
      if (!draft || busy) return;
      syncDraftFromInputs();
      busy = true;
      const resEl = bodyEl.querySelector<HTMLElement>('[data-cr-result]');
      const pubBtn = bodyEl.querySelector<HTMLButtonElement>('[data-cr-publish]');
      const savBtn = bodyEl.querySelector<HTMLButtonElement>('[data-cr-save]');
      if (pubBtn) pubBtn.disabled = true;
      if (savBtn) savBtn.disabled = true;
      if (resEl) {
        resEl.className = 'rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--ink)]';
        resEl.textContent = publish ? 'Saving to Git & publishing live…' : 'Saving snapshot to disk & Git…';
      }
      opts.onNarrate?.(publish ? '🐾 Saving & rebuilding live site…' : '🐾 Saving draft snapshot…', 'working');

      try {
        const mdContent = buildMarkdownFile(draft);
        const r = await fetch('/api/edit/file', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: draft.path, content: mdContent }),
        });
        if (!r.ok) {
          const err = await r.json().catch(() => ({ error: 'Save failed.' }));
          throw new Error(err.error || 'Could not save note.');
        }

        const studioUrl = `/studio/?file=${encodeURIComponent(draft.path)}`;
        const liveUrl = `/notes/${draft.slug}/`;

        if (publish) {
          const b = await fetch('/api/edit/build', { method: 'POST' });
          const bd = await b.json().catch(() => ({ ok: false }));
          if (!b.ok || !bd.ok) throw new Error('Saved to Git, but Astro rebuild failed — open Studio to inspect.');
          if (statusEl) statusEl.textContent = 'Published ✓';
          if (resEl) {
            resEl.className = 'rounded-xl border border-[var(--ok)]/40 bg-[var(--ok-tint)] px-3 py-2 text-xs text-[var(--ok)] flex flex-wrap items-center justify-between gap-2';
            resEl.innerHTML = `<span>🚀 Published live!</span><span class="flex gap-2"><a href="${esc(liveUrl)}" class="underline font-semibold">View Page →</a><a href="${esc(studioUrl)}" class="underline">Studio ↗</a></span>`;
          }
          opts.onNarrate?.('🐾 Purr~ Crystallized & published live!', 'happy');
          window.dispatchEvent(new CustomEvent('noir:event', { detail: { type: 'publish_success' } }));
        } else {
          if (statusEl) statusEl.textContent = 'Saved ✓';
          if (resEl) {
            resEl.className = 'rounded-xl border border-[var(--ok)]/40 bg-[var(--ok-tint)] px-3 py-2 text-xs text-[var(--ok)] flex flex-wrap items-center justify-between gap-2';
            resEl.innerHTML = `<span>💾 Saved to Git!</span><a href="${esc(studioUrl)}" class="underline font-semibold">Open in Studio →</a>`;
          }
          opts.onNarrate?.('🐾 Saved draft to Git — open in Studio anytime!', 'happy');
          window.dispatchEvent(new CustomEvent('noir:event', { detail: { type: 'save_success' } }));
        }
      } catch (err: any) {
        if (resEl) {
          resEl.className = 'rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400';
          resEl.textContent = err?.message || 'Error saving note.';
        }
        opts.onNarrate?.('🐾 Save hit a snag — see details on the card.', 'alert');
      } finally {
        busy = false;
        if (pubBtn) pubBtn.disabled = false;
        if (savBtn) savBtn.disabled = false;
        if (opts.scrollEl) opts.scrollEl.scrollTop = opts.scrollEl.scrollHeight;
      }
    };

    bodyEl.querySelector('[data-cr-save]')?.addEventListener('click', () => saveOrPublish(false));
    bodyEl.querySelector('[data-cr-publish]')?.addEventListener('click', () => saveOrPublish(true));
  }

  requestCrystallize();
}
