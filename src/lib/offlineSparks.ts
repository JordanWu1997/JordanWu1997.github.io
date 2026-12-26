/**
 * Track F: Offline-First Quick Spark Auto-Sync Queue
 *
 * When the owner captures a Quick Spark while offline (subway, elevator, flaky signal),
 * it persists safely in localStorage and auto-syncs to POST /api/edit/sparks the instant
 * connectivity returns.
 */

export interface QueuedSpark {
  localId: string;
  text: string;
  tags: string[];
  pagePath: string;
  pageTitle: string;
  queuedAt: string;
}

const QUEUE_KEY = 'khw_offline_sparks_queue_v1';

export function getOfflineSparkQueue(): QueuedSpark[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveOfflineSparkQueue(items: QueuedSpark[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(items));
  } catch {}
}

export function enqueueOfflineSpark(payload: Omit<QueuedSpark, 'localId' | 'queuedAt'>): QueuedSpark {
  const item: QueuedSpark = {
    ...payload,
    localId: `off-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    queuedAt: new Date().toISOString(),
  };
  const q = getOfflineSparkQueue();
  q.push(item);
  saveOfflineSparkQueue(q);
  return item;
}

export async function flushOfflineSparkQueue(): Promise<{ synced: number; remaining: number }> {
  const queue = getOfflineSparkQueue();
  if (!queue.length) return { synced: 0, remaining: 0 };
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { synced: 0, remaining: queue.length };
  }

  let synced = 0;
  const remaining: QueuedSpark[] = [];
  for (const item of queue) {
    try {
      const res = await fetch('/api/edit/sparks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: item.text,
          tags: item.tags,
          pagePath: item.pagePath,
          pageTitle: item.pageTitle,
        }),
      });
      if (res.ok) {
        synced += 1;
        const data = await res.json().catch(() => ({}));
        window.dispatchEvent(new CustomEvent('sparks:updated', { detail: { spark: data.spark, syncedOffline: true } }));
      } else if (res.status === 401 || res.status === 403) {
        // Keep queued until user logs back in
        remaining.push(item);
      } else {
        remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }
  saveOfflineSparkQueue(remaining);
  return { synced, remaining: remaining.length };
}
