export interface PendingPublishItem {
  path: string;
  title: string;
  status: string;
  draft: boolean;
  route: string;
  diffPreview: string;
}

export interface AgentAuditEntry {
  ts: string;
  action: string;
  target: string;
  summary: string;
  status: string;
}

export interface WikilinkSuggestion {
  slug: string;
  title: string;
  path: string;
  collection: string;
  route: string;
  score: number;
}

export interface ResurfacePayload {
  ok: boolean;
  memoryLane: {
    path: string;
    slug: string;
    title: string;
    date: string;
    kind: string;
    draft: boolean;
    summary: string;
    ageDays: number;
    route: string;
  }[];
  staleSparks: {
    id: string;
    text: string;
    date: string;
    ageDays: number;
    tags: string[];
  }[];
  staleMemories: {
    id: string;
    text: string;
    category: string;
    createdAt: string;
  }[];
}

export interface ClipUrlResult {
  ok: boolean;
  path: string;
  slug: string;
  title: string;
  markdown: string;
  draft: boolean;
  links: WikilinkSuggestion[];
  sourceUrl: string;
  scrapedVia?: string;
  error?: string;
}

const URL_MATCH_RE = /https?:\/\/[^\s<>"{}|\\^`[\]]+/i;

export function extractFirstUrl(text: string): string | null {
  const m = String(text || '').match(URL_MATCH_RE);
  if (!m) return null;
  try {
    const u = new URL(m[0]);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    return u.toString();
  } catch {
    return null;
  }
}

export async function fetchPendingPublish(): Promise<{ count: number; items: PendingPublishItem[] }> {
  const r = await fetch('/api/edit/pending');
  if (!r.ok) return { count: 0, items: [] };
  const d = await r.json().catch(() => ({}));
  return { count: Number(d.count || 0), items: Array.isArray(d.items) ? d.items : [] };
}

export async function revertPendingPath(path: string): Promise<{ ok: boolean; error?: string }> {
  const r = await fetch('/api/edit/revert', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path }),
  });
  const d = await r.json().catch(() => ({}));
  return r.ok ? { ok: true } : { ok: false, error: d.error || 'Revert failed' };
}

export async function fetchAgentAudit(limit = 40): Promise<AgentAuditEntry[]> {
  const r = await fetch(`/api/edit/audit?limit=${encodeURIComponent(String(limit))}`);
  if (!r.ok) return [];
  const d = await r.json().catch(() => ({}));
  return Array.isArray(d.entries) ? d.entries : [];
}

export async function fetchResurface(): Promise<ResurfacePayload> {
  const r = await fetch('/api/edit/resurface');
  if (!r.ok) return { ok: false, memoryLane: [], staleSparks: [], staleMemories: [] };
  const d = await r.json().catch(() => ({}));
  return {
    ok: Boolean(d.ok),
    memoryLane: Array.isArray(d.memoryLane) ? d.memoryLane : [],
    staleSparks: Array.isArray(d.staleSparks) ? d.staleSparks : [],
    staleMemories: Array.isArray(d.staleMemories) ? d.staleMemories : [],
  };
}

export async function fetchWikilinkSuggestions(text: string, excludeSlug = '', limit = 5): Promise<WikilinkSuggestion[]> {
  const qs = new URLSearchParams({ q: text.slice(0, 1000), exclude: excludeSlug, limit: String(limit) });
  const r = await fetch(`/api/edit/suggest-links?${qs.toString()}`);
  if (!r.ok) return [];
  const d = await r.json().catch(() => ({}));
  return Array.isArray(d.links) ? d.links : [];
}

export async function clipUrlToDraft(payload: { url: string; comment?: string; draft?: boolean }): Promise<ClipUrlResult> {
  const r = await fetch('/api/edit/clip-url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.ok) {
    return {
      ok: false,
      path: '',
      slug: '',
      title: '',
      markdown: '',
      draft: true,
      links: [],
      sourceUrl: payload.url,
      error: d.error || 'Could not clip URL.',
    };
  }
  return d as ClipUrlResult;
}
