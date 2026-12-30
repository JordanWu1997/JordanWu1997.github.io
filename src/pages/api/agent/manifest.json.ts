import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../../../data/site';
import { publishedEntries } from '../../../lib/publication.js';

export const GET: APIRoute = async () => {
  const [projects, notes, cats, sheets] = await Promise.all([
    getCollection('projects').then(publishedEntries),
    getCollection('notes').then(publishedEntries),
    getCollection('cats'),
    getCollection('sheets'),
  ]);

  const manifest = {
    name: `${SITE.name} — Agent Co-Work Website`,
    version: '4.1',
    owner: SITE.name,
    url: SITE.url,
    endpoints: {
      llmsTxt: '/llms.txt',
      llmsFullTxt: '/llms-full.txt',
      resumeMarkdown: '/resume.md',
      knowledgeGraph: '/api/graph.json',
      mcpServer: '/api/mcp',
      agentToolsSchema: '/api/agent/tools.json',
      liveEvals: '/api/agent/evals',
      rss: '/rss.xml',
      studio: '/studio/',
      engineeringHub: '/engineering/',
      health: '/api/health',
      publicChat: '/api/chat',
      textAssist: '/api/text-assist',
      studioAiAssist: '/api/edit/ai-assist',
      ownerCowork: '/api/edit/agent-cowork',
      ownerPrivateRag: '/api/edit/rag-search',
    },
    capabilities: {
      hybridBm25CjkRag: true,
      privateOwnerRag: true,
      surgicalMarkdownPatch: true,
      voiceFirstCleanup: true,
      deletionApprovalGate: true,
      dualTrackPcPhoneSop: true,
    },
    collections: {
      projects: {
        dir: 'src/content/projects/',
        count: projects.length,
        routePrefix: '/work/',
      },
      notes: {
        dir: 'src/content/notes/',
        count: notes.length,
        routePrefix: '/notes/',
        types: ['engineering', 'build-log', 'movie', 'book', 'diary'],
      },
      cats: {
        dir: 'src/content/cats/',
        count: cats.length,
        route: '/collections/cats/',
        imageDir: 'public/images/cats/',
      },
      sheets: {
        dir: 'src/content/sheets/',
        count: sheets.length,
        routePrefix: '/collections/sheets/',
        imageDir: 'public/images/sheets/',
      },
    },
    conventions: {
      agentBuildLogs: {
        type: 'build-log',
        authorRole: 'agent',
        signatureRequired: true,
        exampleAuthor: 'Antigravity (Gemini Neon)',
        instruction:
          'When an AI agent completes significant work on this website, it may publish a build-log note in src/content/notes/ with authorRole: "agent", its explicit author name in frontmatter, and a visible signature at the bottom of the post.',
      },
    },
  };

  return new Response(JSON.stringify(manifest, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
