/**
 * Image-to-Note Writing Assistant Modal
 * Turns any uploaded, pasted, or already-embedded gallery image into captions + alt text,
 * journal/record paragraphs, OCR Markdown, or custom prose via Native Vision / VLM Bridge.
 */

import { renderStudioMarkdown } from './markdownPreview';
import { attachVoiceController, type VoiceController } from './voiceInput';
import { acquireModalLock, releaseModalLock } from './modalLock';

export type ImageWriteMode = 'caption' | 'paragraph' | 'ocr' | 'custom';

export interface ImageWriteContext {
  initialImageUrl?: string;
  currentPath: string;
  currentContent: string;
  onUploadFile?: (file: File) => Promise<string>;
  onAppend?: (markdown: string) => void;
  onInsertCellBelow?: (markdown: string) => void;
  onReplace?: (markdown: string) => void;
  onStatus?: (msg: string) => void;
}

const MODES: { mode: ImageWriteMode; icon: string; label: string }[] = [
  { mode: 'caption', icon: '🏷', label: 'Caption & Alt' },
  { mode: 'paragraph', icon: '📖', label: 'Record Paragraph' },
  { mode: 'ocr', icon: '🔎', label: 'OCR / Extract' },
  { mode: 'custom', icon: '✨', label: 'Custom' },
];

let cachedMaxImageDim: number | null = null;

async function getVisionMaxDim(): Promise<number> {
  if (cachedMaxImageDim !== null) return cachedMaxImageDim;
  try {
    const res = await fetch('/api/health');
    if (res.ok) {
      const data = await res.json();
      const n = Number(data?.vision_image_max_dim);
      if (Number.isFinite(n) && n >= 256 && n <= 4096) {
        cachedMaxImageDim = n;
        return n;
      }
    }
  } catch {}
  cachedMaxImageDim = 1024;
  return 1024;
}

async function readAndResizeImageFile(file: File, maxDim: number): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      const largest = Math.max(w, h);
      if (!largest || largest <= maxDim) {
        resolve(rawUrl);
        return;
      }
      const scale = maxDim / largest;
      const nw = Math.max(1, Math.round(w * scale));
      const nh = Math.max(1, Math.round(h * scale));
      const canvas = document.createElement('canvas');
      canvas.width = nw;
      canvas.height = nh;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, nw, nh);
      resolve(canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.88));
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

let modalEl: HTMLElement | null = null;
let voiceCtrl: VoiceController | null = null;

function esc(s: string): string {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

export function openImageWriteModal(ctx: ImageWriteContext) {
  if (modalEl) {
    voiceCtrl?.stop();
    modalEl.remove();
    modalEl = null;
    releaseModalLock();
  }

  let selectedMode: ImageWriteMode = ctx.initialImageUrl ? 'caption' : 'paragraph';
  let imageUrl = ctx.initialImageUrl || '';
  let imageDataUrl = '';
  let pickedFile: File | null = null;
  let filename = imageUrl ? imageUrl.split('/').pop() || 'image.jpg' : 'image.jpg';
  let latestMarkdown = '';
  let latestTextOnly = '';
  let latestAlt = 'image';

  const modal = document.createElement('div');
  modal.id = 'image-write-modal';
  modal.className = 'kb-sheet-overlay fixed inset-0 z-[65] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs p-0 sm:p-4 no-print';
  modal.style.bottom = 'var(--kb-offset, 0px)';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Write from Image');

  modal.innerHTML = `
    <div class="kb-sheet-card w-full sm:max-w-lg max-h-[86dvh] card rounded-b-none sm:rounded-2xl flex flex-col overflow-hidden shadow-[var(--shadow-lg)] border-[var(--line-strong)]" style="padding-bottom: max(0.75rem, env(safe-area-inset-bottom));">
      <div class="px-4 py-3 border-b border-[var(--line)] bg-[var(--surface)]/85 flex items-center justify-between gap-2 shrink-0">
        <div class="min-w-0">
          <p class="eyebrow">LLM Settings Vision Pipeline</p>
          <h3 class="text-base sm:text-lg font-semibold text-[var(--ink)] truncate flex items-center gap-2">
            <svg class="h-4 w-4 shrink-0 text-[var(--accent)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            <span>Write from Image</span>
          </h3>
        </div>
        <button type="button" data-iw-close class="icon-btn-sm bg-[var(--card)] text-[var(--muted)]" aria-label="Close">✕</button>
      </div>

      <div class="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
        <!-- Drop / Pick / Preview -->
        <div data-iw-dropzone class="rounded-2xl border-2 border-dashed border-[var(--line-strong)] bg-[var(--surface)]/55 p-3 text-center space-y-2 cursor-pointer hover:border-[var(--accent)] transition-colors">
          <input type="file" data-iw-file accept="image/*" class="hidden" />
          <img data-iw-preview src="${esc(imageUrl)}" alt="" class="${imageUrl ? '' : 'hidden'} mx-auto max-h-44 rounded-xl object-contain border border-[var(--line)] bg-[var(--card)]" />
          <p data-iw-file-label class="text-[11px] text-[var(--muted)]">${imageUrl ? esc(filename) : 'Tap to pick image, drag & drop, or paste (Ctrl+V)'}</p>
        </div>

        <!-- Pick from Existing Site Media Library -->
        <div class="space-y-2">
          <button type="button" data-iw-library-toggle class="tool-btn w-full h-9 px-3 text-xs justify-center rounded-xl">
            🖼 Pick from Site Media
          </button>
          <div data-iw-library-panel class="hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]/65 p-2.5 space-y-2">
            <input type="search" data-iw-library-search placeholder="Filter media by filename or folder…" class="w-full h-8 rounded-lg border border-[var(--line-strong)] bg-[var(--card)] px-2.5 text-base sm:text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none" />
            <div data-iw-library-grid class="grid grid-cols-4 sm:grid-cols-5 gap-1.5 max-h-36 overflow-y-auto">
              <p class="col-span-full text-[11px] text-[var(--muted)] text-center py-2">Loading media library…</p>
            </div>
          </div>
        </div>

        <!-- 4 Evenly Aligned Mode Buttons -->
        <div class="grid grid-cols-2 gap-1.5">
          ${MODES.map((m) => `<button type="button" data-iw-mode="${m.mode}" class="min-h-[2.5rem] px-2.5 py-1.5 rounded-xl border text-xs font-medium justify-center text-center cursor-pointer transition-colors ${m.mode === selectedMode ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--ink)] font-semibold' : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]'}">${esc(m.icon)} ${esc(m.label)}</button>`).join('')}
        </div>

        <!-- Hint / Context Input + Voice -->
        <div class="flex items-center gap-1.5">
          <button type="button" data-iw-mic class="tool-btn h-10 w-10 sm:h-9 sm:w-9 px-0 shrink-0" title="Dictate context hint" aria-label="Dictate context hint">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
          </button>
          <input type="text" data-iw-hint enterkeyhint="done" placeholder="Optional hint (e.g., Tamsui sunset, warm 繁中 diary)…" class="flex-1 min-w-0 h-10 sm:h-9 rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] px-3 text-base sm:text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] focus:outline-none" />
        </div>

        <label class="flex items-center gap-2 text-[11px] text-[var(--text)] cursor-pointer select-none">
          <input type="checkbox" data-iw-include-img ${ctx.initialImageUrl ? '' : 'checked'} class="rounded border-[var(--line-strong)] accent-[var(--accent)]" />
          <span>Include <code>![alt](url)</code> above generated text</span>
        </label>

        <button type="button" data-iw-gen class="btn btn-primary w-full min-h-[2.65rem] text-xs justify-center text-center rounded-xl">
          ✦ Generate from Image
        </button>

        <!-- Result Area -->
        <div data-iw-result-wrap class="hidden space-y-2 pt-2 border-t border-[var(--line)]">
          <div class="flex items-center justify-between gap-2">
            <span data-iw-route-badge class="rounded-full border border-[var(--accent-soft)] bg-[var(--accent-tint)] px-2 py-0.5 text-[10px] font-mono text-[var(--accent)]"></span>
            <button type="button" data-iw-retry class="text-[11px] text-[var(--muted)] hover:text-[var(--accent)] cursor-pointer font-medium">↻ Regenerate</button>
          </div>
          <div data-iw-result-preview class="rounded-xl border border-[var(--line)] bg-[var(--card)] prose-editorial max-w-none p-3 text-xs leading-relaxed max-h-48 overflow-auto"></div>
          <div class="flex flex-wrap items-center justify-end gap-1.5">
            <button type="button" data-iw-copy class="tool-btn h-9 sm:h-8 px-2.5 text-xs">Copy</button>
            ${ctx.onReplace ? `<button type="button" data-iw-replace class="tool-btn h-9 sm:h-8 px-2.5 text-xs">Replace</button>` : ''}
            ${ctx.onInsertCellBelow ? `<button type="button" data-iw-newcell class="tool-btn h-9 sm:h-8 px-2.5 text-xs">+ Cell</button>` : ''}
            ${ctx.onAppend ? `<button type="button" data-iw-append class="tool-btn tool-btn-primary h-9 sm:h-8 px-3 text-xs">+ Append</button>` : ''}
          </div>
        </div>
        <p data-iw-status class="text-[11px] text-[var(--muted)]"></p>
      </div>
    </div>
  `;

  document.body.append(modal);
  acquireModalLock();
  modalEl = modal;

  const dropzone = modal.querySelector<HTMLElement>('[data-iw-dropzone]')!;
  const fileInput = modal.querySelector<HTMLInputElement>('[data-iw-file]')!;
  const previewImg = modal.querySelector<HTMLImageElement>('[data-iw-preview]')!;
  const fileLabel = modal.querySelector<HTMLElement>('[data-iw-file-label]')!;
  const libraryToggleBtn = modal.querySelector<HTMLButtonElement>('[data-iw-library-toggle]')!;
  const libraryPanel = modal.querySelector<HTMLElement>('[data-iw-library-panel]')!;
  const librarySearch = modal.querySelector<HTMLInputElement>('[data-iw-library-search]')!;
  const libraryGrid = modal.querySelector<HTMLElement>('[data-iw-library-grid]')!;
  let libraryItems: { url: string; name: string; folder?: string }[] = [];
  let libraryLoaded = false;

  function renderLibraryGrid() {
    const q = librarySearch.value.trim().toLowerCase();
    const list = libraryItems.filter((it) => !q || `${it.name} ${it.folder || ''} ${it.url}`.toLowerCase().includes(q)).slice(0, 60);
    if (!list.length) {
      libraryGrid.innerHTML = '<p class="col-span-full text-[11px] text-[var(--muted)] text-center py-2">No matching images found.</p>';
      return;
    }
    libraryGrid.innerHTML = '';
    list.forEach((it) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.title = it.url;
      btn.className = `aspect-square rounded-lg overflow-hidden border ${imageUrl === it.url ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--line)]'} bg-[var(--card)] hover:border-[var(--accent)] cursor-pointer p-0`;
      btn.innerHTML = `<img src="${esc(it.url)}" alt="${esc(it.name)}" class="w-full h-full object-cover" loading="lazy" />`;
      btn.addEventListener('click', () => {
        pickedFile = null;
        imageDataUrl = '';
        imageUrl = it.url;
        filename = it.name || it.url.split('/').pop() || 'image.jpg';
        previewImg.src = it.url;
        previewImg.classList.remove('hidden');
        fileLabel.textContent = `${filename} (${it.folder || 'media'})`;
        libraryPanel.classList.add('hidden');
        renderLibraryGrid();
      });
      libraryGrid.append(btn);
    });
  }

  libraryToggleBtn.addEventListener('click', async () => {
    const opening = libraryPanel.classList.toggle('hidden') === false;
    if (opening && !libraryLoaded) {
      libraryLoaded = true;
      try {
        const res = await fetch('/api/edit/media');
        const data = await res.json().catch(() => ({}));
        libraryItems = Array.isArray(data?.media) ? data.media : [];
      } catch {
        libraryItems = [];
      }
      renderLibraryGrid();
    }
  });
  librarySearch.addEventListener('input', renderLibraryGrid);
  const modeBtns = modal.querySelectorAll<HTMLButtonElement>('[data-iw-mode]');
  const micBtn = modal.querySelector<HTMLButtonElement>('[data-iw-mic]')!;
  const hintInput = modal.querySelector<HTMLInputElement>('[data-iw-hint]')!;
  const includeImgChk = modal.querySelector<HTMLInputElement>('[data-iw-include-img]')!;
  const genBtn = modal.querySelector<HTMLButtonElement>('[data-iw-gen]')!;
  const resultWrap = modal.querySelector<HTMLElement>('[data-iw-result-wrap]')!;
  const routeBadge = modal.querySelector<HTMLElement>('[data-iw-route-badge]')!;
  const resultPreview = modal.querySelector<HTMLElement>('[data-iw-result-preview]')!;
  const statusEl = modal.querySelector<HTMLElement>('[data-iw-status]')!;

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    voiceCtrl?.stop();
    voiceCtrl = null;
    modal.remove();
    if (modalEl === modal) modalEl = null;
    releaseModalLock();
  };

  modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
  modal.querySelector('[data-iw-close]')?.addEventListener('click', close);

  voiceCtrl = attachVoiceController({
    micBtn,
    input: hintInput,
    storageKey: 'floating_agent_voice_lang',
  });
  hintInput.addEventListener('focus', () => {
    if (window.innerWidth < 768) {
      window.setTimeout(() => {
        try { hintInput.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch {}
      }, 220);
    }
  });

  async function loadPickedFile(file: File) {
    if (!file.type.startsWith('image/')) return;
    pickedFile = file;
    filename = file.name || 'image.jpg';
    imageUrl = '';
    fileLabel.textContent = `Preparing ${filename}…`;
    const maxDim = await getVisionMaxDim();
    imageDataUrl = await readAndResizeImageFile(file, maxDim);
    previewImg.src = imageDataUrl;
    previewImg.classList.remove('hidden');
    fileLabel.textContent = `${filename} (${Math.round(file.size / 1024)} KB · ≤${maxDim}px)`;
    includeImgChk.checked = true;
  }

  dropzone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => {
    if (fileInput.files?.[0]) loadPickedFile(fileInput.files[0]);
  });
  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); });
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    if (e.dataTransfer?.files?.[0]) loadPickedFile(e.dataTransfer.files[0]);
  });
  modal.addEventListener('paste', (e) => {
    const f = Array.from(e.clipboardData?.files || []).find((x) => x.type.startsWith('image/'));
    if (f) { e.preventDefault(); loadPickedFile(f); }
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedMode = (btn.dataset.iwMode || 'caption') as ImageWriteMode;
      modeBtns.forEach((b) => {
        const active = b.dataset.iwMode === selectedMode;
        b.className = `min-h-[2.5rem] px-2.5 py-1.5 rounded-xl border text-xs font-medium justify-center text-center cursor-pointer transition-colors ${active ? 'border-[var(--accent)] bg-[var(--accent-tint)] text-[var(--ink)] font-semibold' : 'border-[var(--line-strong)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--accent)]'}`;
      });
    });
  });

  async function generate() {
    if (!imageDataUrl && !imageUrl) {
      statusEl.textContent = 'Pick, drop, or paste an image first.';
      return;
    }
    genBtn.disabled = true;
    statusEl.textContent = 'Analyzing image via Vision / VLM Bridge…';
    try {
      const r = await fetch('/api/edit/image-write', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: selectedMode,
          filename,
          imageDataUrl,
          imageUrl,
          instruction: hintInput.value.trim(),
          currentPath: ctx.currentPath,
          currentContent: (ctx.currentContent || '').slice(0, 2000),
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d?.ok) {
        statusEl.textContent = d?.error || 'Could not analyze image.';
        return;
      }
      latestAlt = String(d.alt || filename.replace(/\.[^.]+$/, '') || 'image');
      latestTextOnly = selectedMode === 'caption' ? `*${d.caption || d.text || ''}*` : String(d.text || d.markdown || '').trim();
      latestMarkdown = String(d.markdown || latestTextOnly).trim();
      const coreModel = d.model ? ` → ${d.model}` : '';
      const routeMap: Record<string, string> = {
        native: `👁 Native Vision${d.model ? ` · ${d.model}` : ''}`,
        vlm_bridge: `🔀 VLM Bridge${d.vlmModel ? ` (${d.vlmModel})` : ''}${coreModel}`,
        vision_disabled: '⚠ Vision OFF in LLM Settings',
        vlm_bridge_failed: '⚠ VLM Bridge Error (check LLM Settings)',
        filename_fallback: 'Text Fallback (no vision model)',
      };
      routeBadge.textContent = routeMap[String(d.visionRoute || '')] || (d.usedVision ? 'Vision' : 'Fallback');
      resultPreview.innerHTML = renderStudioMarkdown(latestMarkdown);
      resultWrap.classList.remove('hidden');
      statusEl.textContent = d.visionNote ? `${d.visionNote}` : 'Ready — choose how to insert.';
    } catch {
      statusEl.textContent = 'Network error calling Vision endpoint.';
    } finally {
      genBtn.disabled = false;
    }
  }

  async function finalizeMarkdown(): Promise<string> {
    if (!includeImgChk.checked) return latestTextOnly;
    if (pickedFile && !imageUrl && ctx.onUploadFile) {
      statusEl.textContent = 'Uploading image…';
      imageUrl = await ctx.onUploadFile(pickedFile);
      pickedFile = null;
    }
    if (imageUrl) {
      return selectedMode === 'caption'
        ? `![${latestAlt}](${imageUrl})\n${latestTextOnly}`
        : `![${latestAlt}](${imageUrl})\n\n${latestTextOnly}`;
    }
    return latestTextOnly;
  }

  genBtn.addEventListener('click', generate);
  modal.querySelector('[data-iw-retry]')?.addEventListener('click', generate);
  modal.querySelector('[data-iw-append]')?.addEventListener('click', async () => {
    const md = await finalizeMarkdown();
    close();
    ctx.onAppend?.(md);
    ctx.onStatus?.('Appended image note ✓');
  });
  modal.querySelector('[data-iw-newcell]')?.addEventListener('click', async () => {
    const md = await finalizeMarkdown();
    close();
    ctx.onInsertCellBelow?.(md);
    ctx.onStatus?.('Inserted image note as new cell ✓');
  });
  modal.querySelector('[data-iw-replace]')?.addEventListener('click', async () => {
    const md = await finalizeMarkdown();
    close();
    ctx.onReplace?.(md);
    ctx.onStatus?.('Replaced with image note ✓');
  });
  modal.querySelector('[data-iw-copy]')?.addEventListener('click', async (ev) => {
    const btn = ev.currentTarget as HTMLButtonElement;
    const md = await finalizeMarkdown();
    try {
      await navigator.clipboard.writeText(md);
      btn.textContent = '✓ Copied';
      setTimeout(() => { btn.textContent = '📋 Copy'; }, 1400);
    } catch {}
  });
}
