/**
 * Shared Zero-Friction AI Text & Voice Cleanup Helper (Works for BOTH Visitors & Editors!)
 *
 * Powers 1-tap "✓ Fix Typos" & "✨ Summarize" on any typed or voice-dictated draft
 * via POST /api/text-assist, plus page-aware 1-tap starter chips for Noir.
 */

export type TextAssistAction = 'fix_typos' | 'summarize' | 'crystallize_user' | 'distill_agent';

export interface TextAssistResult {
  ok: boolean;
  text: string;
  model?: string;
  latencyMs?: number;
  error?: string;
}

export async function runTextAssist(
  action: TextAssistAction,
  text: string,
  signal?: AbortSignal
): Promise<TextAssistResult> {
  const trimmed = (text || '').trim();
  if (!trimmed) {
    return { ok: false, text: '', error: 'Type or speak something first.' };
  }
  try {
    const res = await fetch('/api/text-assist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, text: trimmed.slice(0, 4000) }),
      signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        text: trimmed,
        error: data?.error || 'Local AI is currently offline.',
      };
    }
    return {
      ok: true,
      text: String(data.text || trimmed).trim() || trimmed,
      model: data.model,
      latencyMs: data.latencyMs,
    };
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      return { ok: false, text: trimmed, error: 'Cancelled.' };
    }
    return { ok: false, text: trimmed, error: 'Could not reach local AI.' };
  }
}

export interface PageStarterChip {
  label: string;
  kind: 'prompt' | 'cowork' | 'jd' | 'search' | 'voice' | 'edit';
  prompt?: string;
  accent?: boolean;
}

/**
 * Generates contextual 1-tap starter chips tailored to whatever page the visitor or owner
 * is currently reading — lowering the barrier so lazy users tap or speak instead of typing.
 */
export function getPageAwareStarters(
  pathname: string,
  pageTitle: string,
  isAuthed: boolean
): PageStarterChip[] {
  const path = (pathname || '/').toLowerCase();
  const cleanTitle = (pageTitle || '').split('|')[0].trim().slice(0, 44);

  if (isAuthed) {
    if (path.startsWith('/studio')) {
      return [
        { label: '🎤 Speak & Crystallize', kind: 'voice', accent: true },
        {
          label: '✨ Group Sparks',
          kind: 'cowork',
          prompt:
            'Inspect all my ungrouped inbox sparks, cluster related ones by topic, create clean structured note(s) for them, and mark the processed sparks as grouped.',
        },
        {
          label: '🌿 Audit Site Health',
          kind: 'cowork',
          prompt: 'Run audit_vault to inspect my site health and suggest prioritized surgical fixes.',
        },
        { label: '🎯 Test JD Match', kind: 'jd' },
      ];
    }
    if (path.startsWith('/work/') && path !== '/work/') {
      return [
        { label: '🎤 Speak Edit', kind: 'voice', accent: true },
        {
          label: '✨ Summarize This Case',
          kind: 'prompt',
          prompt: `Summarize the case study "${cleanTitle}" (${pathname}) in 3 crisp recruiter-ready bullet points.`,
        },
        { label: '⚡ Edit This Page', kind: 'edit' },
        {
          label: '✨ Group Sparks',
          kind: 'cowork',
          prompt:
            'Inspect all my ungrouped inbox sparks, cluster related ones by topic, create clean structured note(s) for them, and mark the processed sparks as grouped.',
        },
      ];
    }
    if (path.startsWith('/notes/') && path !== '/notes/') {
      return [
        { label: '🎤 Speak Edit', kind: 'voice', accent: true },
        {
          label: '✨ Summarize Note',
          kind: 'prompt',
          prompt: `Summarize the note "${cleanTitle}" (${pathname}) into key takeaways and related links.`,
        },
        {
          label: '🌐 Translate EN↔繁中',
          kind: 'prompt',
          prompt: `Provide a natural Traditional Chinese / English summary of "${cleanTitle}" (${pathname}).`,
        },
        { label: '⚡ Edit This Note', kind: 'edit' },
      ];
    }
    return [
      { label: '🎤 Speak Thoughts', kind: 'voice', accent: true },
      {
        label: '✨ Group Sparks',
        kind: 'cowork',
        prompt:
          'Inspect all my ungrouped inbox sparks, cluster related ones by topic, create clean structured note(s) for them, and mark the processed sparks as grouped.',
      },
      {
        label: '🌿 Audit Site',
        kind: 'cowork',
        prompt: 'Run audit_vault to inspect my site health and suggest prioritized surgical fixes.',
      },
      { label: '🎯 Test JD Match', kind: 'jd' },
    ];
  }

  // Public Visitor / Recruiter Contextual Starters (View Mode!)
  if (path.startsWith('/work/') && path !== '/work/') {
    return [
      {
        label: '✨ Summarize This Project',
        kind: 'prompt',
        accent: true,
        prompt: `Give me a concise 3-bullet executive summary of "${cleanTitle}" (${pathname}), covering problem, architecture, and measurable impact.`,
      },
      {
        label: '🏗 Explain Architecture',
        kind: 'prompt',
        prompt: `Walk through the technical architecture and trade-offs of "${cleanTitle}" (${pathname}).`,
      },
      { label: '🎯 Match to a JD', kind: 'jd' },
      { label: '🎤 Speak a Question', kind: 'voice' },
    ];
  }

  if (path.startsWith('/resume')) {
    return [
      { label: '🎯 Match a Job Description', kind: 'jd', accent: true },
      {
        label: '✨ 30-Sec Recruiter Pitch',
        kind: 'prompt',
        prompt:
          'Give a sharp 30-second recruiter summary of Kuan-Hsien Wu: core Applied AI / LLM / Vision strengths, production impact, and best projects to inspect.',
      },
      {
        label: '🛠 Core Tech Stack',
        kind: 'prompt',
        prompt: 'List Kuan-Hsien Wu\'s production AI/ML, LLM/RAG, and Edge Vision stack with project citations.',
      },
      { label: '🎤 Speak a Question', kind: 'voice' },
    ];
  }

  if (path.startsWith('/notes/') && path !== '/notes/') {
    return [
      {
        label: '✨ Key Takeaways',
        kind: 'prompt',
        accent: true,
        prompt: `Summarize the key takeaways from "${cleanTitle}" (${pathname}) concisely.`,
      },
      {
        label: '🌐 EN↔繁中 Summary',
        kind: 'prompt',
        prompt: `Give a clear bilingual (English + 繁體中文) summary of "${cleanTitle}" (${pathname}).`,
      },
      {
        label: '🔗 Related Work',
        kind: 'prompt',
        prompt: `Which projects or other notes on this site connect to "${cleanTitle}" (${pathname})? Cite exact routes.`,
      },
      { label: '🎤 Speak a Question', kind: 'voice' },
    ];
  }

  if (path.startsWith('/engineering')) {
    return [
      {
        label: '✨ How This Site Works',
        kind: 'prompt',
        accent: true,
        prompt:
          'Explain how this agentic portfolio works end-to-end (Astro 5, Python sidecar, private Tailscale LLM, MCP, deletion safety gate, and Dual-Track SOP).',
      },
      {
        label: '🔌 Try MCP / Endpoints',
        kind: 'prompt',
        prompt: 'What machine-readable endpoints and MCP tools does this site expose for external AI agents?',
      },
      { label: '🎯 Match to a JD', kind: 'jd' },
      { label: '🎤 Speak a Question', kind: 'voice' },
    ];
  }

  return [
    { label: '🎯 Match a Job Description', kind: 'jd', accent: true },
    {
      label: '✨ Tour Flagship Projects',
      kind: 'prompt',
      prompt:
        'Give me a concise tour of Kuan-Hsien Wu\'s flagship projects (Local LLMs/RAG, Vision/Edge AI, and Astrophysics) with links.',
    },
    { label: '🎤 Speak a Question', kind: 'voice' },
    { label: '⌕ Search Site', kind: 'search' },
  ];
}
