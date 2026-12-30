/**
 * Tactile Cell & Entry Gestures (Phone + PC)
 * - Long-press context sheet (cancels cleanly on >10px scroll movement)
 * - Drag-to-reorder handle (touch + mouse/pointer; touch-action:none ONLY on the small handle)
 * - Reusable accessible action bottom sheet (Phone) / compact centered menu (PC)
 */

import { acquireModalLock, releaseModalLock } from './modalLock';

export interface TouchActionItem {
  icon: string;
  label: string;
  danger?: boolean;
  onClick: () => void;
}

let activeMenuEl: HTMLElement | null = null;
let menuLocked = false;

export function closeTouchActionMenu() {
  if (activeMenuEl) {
    activeMenuEl.remove();
    activeMenuEl = null;
  }
  if (menuLocked) {
    menuLocked = false;
    releaseModalLock();
  }
}

export function openTouchActionMenu(title: string, actions: TouchActionItem[]) {
  closeTouchActionMenu();
  const isPhone = window.innerWidth < 640;

  const modal = document.createElement('div');
  modal.id = 'touch-action-sheet';
  modal.className = isPhone
    ? 'fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end justify-center no-print'
    : 'fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] flex items-center justify-center p-4 no-print';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', title);

  const card = document.createElement('div');
  card.className = isPhone
    ? 'w-full rounded-t-3xl border-t border-[var(--line-strong)] bg-[var(--card)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-lg)] space-y-2 max-h-[75dvh] overflow-y-auto'
    : 'w-full max-w-xs rounded-2xl border border-[var(--line-strong)] bg-[var(--card)] p-3 shadow-[var(--shadow-lg)] space-y-1.5';

  if (isPhone) {
    const grab = document.createElement('div');
    grab.className = 'mx-auto h-1 w-10 rounded-full bg-[var(--line-strong)] mb-1';
    grab.setAttribute('aria-hidden', 'true');
    card.append(grab);
  }

  const head = document.createElement('div');
  head.className = 'flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--line)]';
  const hTitle = document.createElement('p');
  hTitle.className = 'text-xs font-semibold text-[var(--ink)] truncate';
  hTitle.textContent = title;
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', 'Close menu');
  closeBtn.className = 'min-h-8 min-w-8 rounded-full hover:bg-[var(--surface)] text-[var(--muted)] grid place-items-center cursor-pointer';
  closeBtn.addEventListener('click', closeTouchActionMenu);
  head.append(hTitle, closeBtn);
  card.append(head);

  const list = document.createElement('div');
  list.className = 'flex flex-col gap-1';
  actions.forEach((a) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className =
      'w-full min-h-[44px] sm:min-h-[38px] px-3 rounded-xl flex items-center justify-start gap-2.5 text-left text-xs font-medium cursor-pointer transition-colors ' +
      (a.danger
        ? 'text-red-600 dark:text-red-400 hover:bg-red-500/10'
        : 'text-[var(--ink)] hover:bg-[var(--surface)]');
    const ic = document.createElement('span');
    ic.className = 'text-sm w-5 text-center shrink-0';
    ic.textContent = a.icon;
    const lbl = document.createElement('span');
    lbl.className = 'truncate';
    lbl.textContent = a.label;
    btn.append(ic, lbl);
    btn.addEventListener('click', () => {
      closeTouchActionMenu();
      a.onClick();
    });
    list.append(btn);
  });
  card.append(list);

  modal.append(card);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeTouchActionMenu();
  });
  document.body.append(modal);
  if (!menuLocked) {
    menuLocked = true;
    acquireModalLock();
  }
  activeMenuEl = modal;
}

export function attachLongPress(
  el: HTMLElement,
  onLongPress: (ev: PointerEvent | TouchEvent) => void,
  delayMs = 450
) {
  let timer: number | null = null;
  let startX = 0;
  let startY = 0;
  let fired = false;

  const cancel = () => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };

  el.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    const t = ev.target as HTMLElement | null;
    if (t?.closest('button, a, input, textarea, select, [data-drag-handle]')) return;
    fired = false;
    startX = ev.clientX;
    startY = ev.clientY;
    cancel();
    timer = window.setTimeout(() => {
      timer = null;
      fired = true;
      try { navigator.vibrate?.(18); } catch {}
      onLongPress(ev);
    }, delayMs);
  });

  el.addEventListener('pointermove', (ev) => {
    if (timer === null) return;
    if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 10) {
      cancel();
    }
  });
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointercancel', cancel);
  el.addEventListener('pointerleave', cancel);

  el.addEventListener(
    'click',
    (ev) => {
      if (fired) {
        fired = false;
        ev.preventDefault();
        ev.stopPropagation();
      }
    },
    true
  );
}

export function attachCellDragReorder(
  handleEl: HTMLElement,
  cardEl: HTMLElement,
  listEl: HTMLElement,
  index: number,
  onReorder: (fromIdx: number, toIdx: number) => void
) {
  handleEl.dataset.dragHandle = '1';
  handleEl.style.touchAction = 'none';

  let dragging = false;
  let targetIdx = index;

  const clearIndicators = () => {
    Array.from(listEl.children).forEach((child) => {
      child.classList.remove('border-t-2', 'border-b-2', 'border-t-[var(--accent)]', 'border-b-[var(--accent)]');
    });
  };

  const updateDropTarget = (clientY: number) => {
    const cards = Array.from(listEl.children) as HTMLElement[];
    clearIndicators();
    let best = index;
    for (let i = 0; i < cards.length; i++) {
      const r = cards[i].getBoundingClientRect();
      if (clientY >= r.top && clientY <= r.bottom) {
        best = i;
        if (i < index) cards[i].classList.add('border-t-2', 'border-t-[var(--accent)]');
        else if (i > index) cards[i].classList.add('border-b-2', 'border-b-[var(--accent)]');
        break;
      }
      if (i === 0 && clientY < r.top) {
        best = 0;
        cards[0].classList.add('border-t-2', 'border-t-[var(--accent)]');
        break;
      }
      if (i === cards.length - 1 && clientY > r.bottom) {
        best = cards.length - 1;
        cards[cards.length - 1].classList.add('border-b-2', 'border-b-[var(--accent)]');
        break;
      }
    }
    targetIdx = best;
  };

  const startDrag = (clientY: number) => {
    dragging = true;
    targetIdx = index;
    cardEl.classList.add('ring-2', 'ring-[var(--accent)]', 'opacity-85', 'z-10');
    try { navigator.vibrate?.(12); } catch {}
    updateDropTarget(clientY);
  };

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    cardEl.classList.remove('ring-2', 'ring-[var(--accent)]', 'opacity-85', 'z-10');
    clearIndicators();
    if (targetIdx !== index) {
      onReorder(index, targetIdx);
    }
  };

  handleEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    try { handleEl.setPointerCapture(e.pointerId); } catch {}
    startDrag(e.clientY);
  });
  handleEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    e.preventDefault();
    updateDropTarget(e.clientY);
  });
  handleEl.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    try { handleEl.releasePointerCapture(e.pointerId); } catch {}
    endDrag();
  });
  handleEl.addEventListener('pointercancel', endDrag);
}
