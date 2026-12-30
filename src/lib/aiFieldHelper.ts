/**
 * Shared Universal AI Generate Button Helper (mirrors src/lib/voiceInput.ts).
 * Attaches a consistent ✦ AI Generate button beside any input or textarea across
 * Studio, QuickSpark, and InlineEditor — supports generating from empty fields/context,
 * refining existing text via non-destructive Proposal Blocks, and 1-tap Write from Image
 * routed strictly through the LLM Settings Vision Pipeline.
 */

import { openWritingSheetModal, runInlineCellDiff, type CellAiAction } from './cellAiHelper';
import { openImageWriteModal } from './imageWriteModal';

export const AI_SPARKLE_SVG =
  '<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7L12 3z"/></svg>';

export const IMAGE_AI_SVG =
  '<svg class="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>';

export interface FieldAiOptions {
  aiBtn: HTMLButtonElement | null;
  input: HTMLInputElement | HTMLTextAreaElement | null;
  hostEl?: HTMLElement | null;
  fieldLabel: string;
  currentPath?: () => string;
  getContext?: () => string;
  generateHint?: string;
  allowImage?: boolean;
  onUploadFile?: (file: File) => Promise<string>;
  onApply?: (val: string) => void;
  onStatus?: (msg: string) => void;
  onOpenBtw?: () => void;
}

export function attachFieldAiButton(opts: FieldAiOptions): void {
  const { aiBtn, input } = opts;
  if (!aiBtn || !input) return;

  const setVal = (next: string) => {
    input.value = next;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    opts.onApply?.(next);
  };

  aiBtn.addEventListener('click', () => {
    const raw = (input.value || '').trim();
    const isEmpty = !raw;
    const targetHost = opts.hostEl || (input.closest('label, .space-y-1, .space-y-1\\.5, .space-y-2') as HTMLElement | null) || input.parentElement?.parentElement || input.parentElement;

    const runProposal = (action: CellAiAction, label: string, instruction = '') => {
      if (!targetHost) return;
      const before = input.value || '';
      const ctxText = (opts.getContext?.() || before || '').slice(0, 6000);
      const effectiveAction: CellAiAction = !before.trim() && action === 'fix_typos' ? 'draft' : action;
      const effectiveInst =
        instruction ||
        (!before.trim() ? (opts.generateHint || `Generate concise, natural text for "${opts.fieldLabel}".`) : '');

      runInlineCellDiff({
        hostEl: targetHost,
        action: effectiveAction,
        actionLabel: label,
        beforeText: before || ctxText,
        currentPath: opts.currentPath?.() || '',
        currentContent: ctxText,
        instruction: effectiveInst,
        preferredApply: !before.trim() ? 'replace' : undefined,
        onReplace: (next) => {
          setVal(next);
          opts.onStatus?.(`Applied ${label} ✓`);
        },
        onAppend: (next) => {
          const cur = (input.value || '').trim();
          setVal(cur ? `${cur}\n\n${next}` : next);
          opts.onStatus?.(`Appended ${label} ✓`);
        },
      });
    };

    openWritingSheetModal({
      title: opts.fieldLabel,
      isEmpty,
      generatePrompt: opts.generateHint || `Generate concise, natural content for "${opts.fieldLabel}".`,
      onAction: runProposal,
      onOpenBtw: opts.onOpenBtw,
      onOpenImage: opts.allowImage === false
        ? undefined
        : () => {
            openImageWriteModal({
              currentPath: opts.currentPath?.() || '',
              currentContent: opts.getContext?.() || input.value || '',
              onUploadFile: opts.onUploadFile,
              onAppend: (md) => {
                const cur = (input.value || '').trim();
                setVal(cur ? `${cur}\n\n${md}` : md);
              },
              onReplace: (md) => setVal(md),
              onStatus: opts.onStatus,
            });
          },
    });
  });
}
