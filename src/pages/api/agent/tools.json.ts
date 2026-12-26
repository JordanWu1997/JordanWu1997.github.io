import type { APIRoute } from 'astro';
import { SITE } from '../../../data/site';

export const GET: APIRoute = async () => {
  const spec = {
    schemaVersion: '1.0',
    name: `${SITE.name} — Read-Only Agent Tool & MCP Spec`,
    mcpEndpoint: `${SITE.url}/api/mcp`,
    protocol: 'JSON-RPC 2.0 (MCP 2024-11-05)',
    authRequired: false,
    writeAccess: false,
    tools: [
      {
        name: 'search_portfolio',
        description: 'Search Kuan-Hsien Wu’s public portfolio corpus (projects, notes, resume, architecture) by query.',
        inputSchema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search keywords or question.' },
            maxChars: { type: 'integer', description: 'Max characters to return (default 2400).' },
          },
          required: ['query'],
        },
      },
      {
        name: 'get_project',
        description: 'Retrieve full Markdown details for a specific project slug (or list available slugs if omitted).',
        inputSchema: {
          type: 'object',
          properties: {
            slug: { type: 'string', description: 'Project slug, e.g. local-llm-rag-agentic' },
          },
        },
      },
      {
        name: 'get_resume',
        description: 'Return Kuan-Hsien Wu’s complete structured Markdown resume (/resume.md).',
        inputSchema: { type: 'object', properties: {} },
      },
      {
        name: 'query_knowledge_graph',
        description: 'Query nodes and connected neighbors in the portfolio Knowledge Graph (/api/graph.json).',
        inputSchema: {
          type: 'object',
          properties: {
            keyword: { type: 'string', description: 'Filter nodes by title, tag, or summary.' },
          },
        },
      },
    ],
    exampleCurl: `curl -s -X POST ${SITE.url}/api/mcp -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
  };

  return new Response(JSON.stringify(spec, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
