declare global {
  interface Window {
    __purrfolioModalLockCount?: number;
  }
}

export function acquireModalLock(): void {
  const next = Math.max(0, window.__purrfolioModalLockCount ?? 0) + 1;
  window.__purrfolioModalLockCount = next;
  document.documentElement.classList.add('modal-open');
}

export function releaseModalLock(): void {
  const next = Math.max(0, (window.__purrfolioModalLockCount ?? 0) - 1);
  window.__purrfolioModalLockCount = next;
  if (next === 0) {
    document.documentElement.classList.remove('modal-open');
  }
}
