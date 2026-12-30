import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { publishedEntries } from '../../lib/publication.js';

interface GraphNode {
  id: string;
  label: string;
  group: 'project' | 'note' | 'build-log' | 'sheet' | 'cat' | 'tag';
  url: string;
  summary: string;
  image?: string;
  tags?: string[];
  degree?: number;
}

interface GraphEdge {
  source: string;
  target: string;
  kind: 'link' | 'tag';
}

export const GET: APIRoute = async () => {
  const [projects, notes, cats, sheets] = await Promise.all([
    getCollection('projects').then(publishedEntries),
    getCollection('notes').then(publishedEntries),
    getCollection('cats'),
    getCollection('sheets'),
  ]);

  const nodes: GraphNode[] = [];
  const nodeIds = new Set<string>();
  const edges: GraphEdge[] = [];
  const edgeKeys = new Set<string>();

  const addNode = (n: GraphNode) => {
    if (nodeIds.has(n.id)) return;
    nodeIds.add(n.id);
    nodes.push(n);
  };

  const addEdge = (a: string, b: string, kind: 'link' | 'tag') => {
    if (a === b || !nodeIds.has(a) || !nodeIds.has(b)) return;
    const key = a < b ? `${a}|${b}|${kind}` : `${b}|${a}|${kind}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ source: a, target: b, kind });
  };

  // Track tags -> node IDs for organic topic clustering
  const tagMap = new Map<string, { label: string; members: string[] }>();
  const registerTags = (nodeId: string, tags: string[]) => {
    for (const raw of tags || []) {
      const clean = raw.trim();
      if (!clean) continue;
      const norm = clean.toLowerCase();
      if (!tagMap.has(norm)) tagMap.set(norm, { label: clean, members: [] });
      const entry = tagMap.get(norm)!;
      if (!entry.members.includes(nodeId)) entry.members.push(nodeId);
    }
  };

  // 1. Projects
  for (const p of projects) {
    const id = `work:${p.id}`;
    addNode({
      id,
      label: p.data.title,
      group: 'project',
      url: `/work/${p.id}/`,
      summary: p.data.summary,
      image: p.data.image,
      tags: p.data.tags,
    });
    registerTags(id, [...p.data.tags, p.data.category]);
  }

  // 2. Notes
  for (const n of notes) {
    const id = `note:${n.id}`;
    addNode({
      id,
      label: n.data.title,
      group: n.data.type === 'build-log' ? 'build-log' : 'note',
      url: `/notes/${n.id}/`,
      summary: n.data.summary,
      tags: n.data.tags,
    });
    registerTags(id, [...n.data.tags, n.data.type]);
  }

  // 3. Music Sheets
  for (const s of sheets) {
    const id = `sheet:${s.id}`;
    addNode({
      id,
      label: s.data.title,
      group: 'sheet',
      url: `/collections/sheets/${s.id}/`,
      summary: `${s.data.composer} · ${s.data.instrument} (${s.data.difficulty})`,
      image: s.data.pages[0],
      tags: s.data.tags,
    });
    registerTags(id, [...s.data.tags, s.data.instrument, 'music']);
  }

  // 4. Cat Albums (group by album name so albums stay neat)
  const albums = new Map<string, typeof cats>();
  for (const c of cats) {
    const alb = c.data.album || 'Everyday';
    if (!albums.has(alb)) albums.set(alb, []);
    albums.get(alb)!.push(c);
  }
  for (const [albumName, list] of albums.entries()) {
    const slug = albumName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const id = `cat:${slug}`;
    addNode({
      id,
      label: `Cats · ${albumName}`,
      group: 'cat',
      url: '/collections/cats/',
      summary: `${list.length} snapshot${list.length === 1 ? '' : 's'} in the ${albumName} album.`,
      image: list[0]?.data.image,
      tags: ['cats', albumName],
    });
    registerTags(id, ['cats', 'life']);
  }

  // 5. Explicit Markdown links (/work/<slug>, /notes/<slug>, /collections/sheets/<slug>) & [[wikilinks]]
  const extractLinks = (srcId: string, body: string) => {
    const routeRe = /\/(work|notes|collections\/sheets)\/([a-zA-Z0-9_-]+)/g;
    let m: RegExpExecArray | null;
    while ((m = routeRe.exec(body)) !== null) {
      const [, kind, slug] = m;
      const prefix = kind === 'work' ? 'work' : kind === 'notes' ? 'note' : 'sheet';
      addEdge(srcId, `${prefix}:${slug}`, 'link');
    }
    const wikiRe = /\[\[([a-zA-Z0-9_-]+)\]\]/g;
    while ((m = wikiRe.exec(body)) !== null) {
      const slug = m[1];
      for (const prefix of ['work', 'note', 'sheet']) {
        if (nodeIds.has(`${prefix}:${slug}`)) addEdge(srcId, `${prefix}:${slug}`, 'link');
      }
    }
  };

  for (const p of projects) extractLinks(`work:${p.id}`, p.body || '');
  for (const n of notes) extractLinks(`note:${n.id}`, n.body || '');
  for (const s of sheets) extractLinks(`sheet:${s.id}`, s.body || '');

  // Connect System Engineering Hub node to all build logs & flagship AI architecture
  addNode({
    id: 'hub:engineering',
    label: 'System Architecture, SOP & Roadmap',
    group: 'build-log',
    url: '/engineering/',
    summary: 'Central hub for this website’s architecture, AI agentic loop, Dual-Track PC & Phone SOP, ADRs, build logs, and roadmap.',
    tags: ['Architecture', 'SOP', 'Agentic AI', 'Pipeline'],
  });
  registerTags('hub:engineering', ['Architecture', 'SOP', 'Agentic AI', 'Pipeline']);
  for (const n of notes) {
    if (n.data.type === 'build-log' || n.id === 'building-an-agent-native-portfolio') {
      addEdge('hub:engineering', `note:${n.id}`, 'link');
    }
  }
  if (nodeIds.has('work:local-llm-rag-agentic')) {
    addEdge('hub:engineering', 'work:local-llm-rag-agentic', 'link');
  }

  // Connect build log naturally to flagship work & engineering notes
  if (nodeIds.has('note:build-log-2026-12-24-agent-cowork-studio')) {
    addEdge('note:build-log-2026-12-24-agent-cowork-studio', 'note:building-an-agent-native-portfolio', 'link');
    addEdge('note:build-log-2026-12-24-agent-cowork-studio', 'work:local-llm-rag-agentic', 'link');
    addEdge('note:build-log-2026-12-24-agent-cowork-studio', 'cat:everyday', 'link');
    addEdge('note:build-log-2026-12-24-agent-cowork-studio', 'sheet:romance-anonimo', 'link');
  }
  if (nodeIds.has('note:building-an-agent-native-portfolio')) {
    addEdge('note:building-an-agent-native-portfolio', 'work:local-llm-rag-agentic', 'link');
    addEdge('note:building-an-agent-native-portfolio', 'work:llm-application', 'link');
  }
  if (nodeIds.has('note:interstellar-rewatch')) {
    addEdge('note:interstellar-rewatch', 'work:protoplanetary-disk-substructure', 'link');
  }

  // 6. Add Topic Hub nodes for tags shared by >= 2 items
  for (const [norm, info] of tagMap.entries()) {
    if (info.members.length < 2) continue;
    const tagId = `tag:${norm.replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-')}`;
    addNode({
      id: tagId,
      label: `#${info.label}`,
      group: 'tag',
      url: info.members.some((m) => m.startsWith('work:')) ? '/work/' : '/notes/',
      summary: `Topic shared across ${info.members.length} entries.`,
    });
    for (const member of info.members) {
      addEdge(member, tagId, 'tag');
    }
  }

  // Compute node degree for visual sizing
  const deg = new Map<string, number>();
  for (const e of edges) {
    deg.set(e.source, (deg.get(e.source) || 0) + 1);
    deg.set(e.target, (deg.get(e.target) || 0) + 1);
  }
  for (const n of nodes) n.degree = deg.get(n.id) || 0;

  return new Response(JSON.stringify({ nodes, edges }, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
