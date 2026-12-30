export type Turn = { role: 'user' | 'assistant'; content: string; isCowork?: boolean };

// Private drafts and editing prompts live only in this document, never browser storage.
export function createAgentHistory() {
  const publicKey = 'portfolio_public_chat_v3';
  const visitor: Turn[] = [];
  const owner: Turn[] = [];
  try {
    sessionStorage.removeItem('floating_agent_history_v2');
    const saved = JSON.parse(sessionStorage.getItem(publicKey) || '[]');
    if (Array.isArray(saved)) {
      for (const { role, content } of saved.slice(-14)) {
        if ((role === 'user' || role === 'assistant') && typeof content === 'string') {
          visitor.push({ role, content });
        }
      }
    }
  } catch {}
  return {
    visitor,
    owner,
    save(turns: Turn[]) {
      if (turns !== visitor) return;
      try { sessionStorage.setItem(publicKey, JSON.stringify(visitor.slice(-14))); } catch {}
    },
  };
}
