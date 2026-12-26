import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { SITE } from '../data/site';

export const GET: APIRoute = async () => {
  const projects = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  const notes = (await getCollection('notes'))
    .filter((n) => !n.data.draft)
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
  const sheets = await getCollection('sheets');

  const sections: string[] = [
    `# ${SITE.name} (${SITE.shortName}) — Complete Site Context`,
    '',
    `Location: ${SITE.location}`,
    `Email: ${SITE.email}`,
    `GitHub: ${SITE.github}`,
    `LinkedIn: ${SITE.linkedin}`,
    `Status: ${SITE.openToWork ? SITE.openToWorkLabel : 'Not actively searching'}`,
    '',
    '## Professional Summary',
    SITE.heroIntro,
    '',
    '## Experience — C-LINK 訊力科技股份有限公司 (2023–2026)',
    '- Local LLMs, RAG & Agentic AI: Led end-to-end delivery of a locally deployed expert system, RAG pipeline, reusable knowledge-base construction workflow, agentic AI extension design, and Whisper STT / TTS spoken interaction.',
    '- Video & Behavior Analysis: Led initiatives combining computer vision, YOLO-Pose, and VLMs for activity recognition and workflow assessment; built offline dev environments, internal datasets, docs, and training.',
    '- LPR, OCR & Detection: Built CPU/GPU recognition models, OCR document extraction/redaction pipelines, open-vocabulary detection (YOLO, OWL-ViT, YOLOE, DINO, torchreid), optical flow, and OWL-ViT-assisted annotation workflows.',
    '- Edge Deployment & Leadership: Designed Linux/Docker environments, ported workloads to OpenVINO and NVIDIA Jetson, built cross-platform benchmarking, implemented aerial trajectory traffic-conflict indicators, mentored interns, presented invited AI talks, and contributed to Git workflows, Linux security, and ISO/IEC 27001 documentation.',
    '',
    '## Education — National Tsing Hua University (2020–2022)',
    '- Physics & Astrophysics: YSO multi-band photometric classification (2018–2022), ALMA DSHARP protoplanetary disk substructure analysis (2019–2022), RADMC-3D modeling of HD 163296.',
    '',
    '## Projects & Case Studies',
  ];

  for (const p of projects) {
    sections.push(
      '',
      `### ${p.data.title} (/work/${p.id}/)`,
      `Category: ${p.data.category} | Period: ${p.data.period} | Tags: ${p.data.tags.join(', ')}`,
      p.data.repoUrl ? `Repo: ${p.data.repoUrl}` : '',
      p.data.summary,
      '',
      (p.body || '').trim()
    );
  }

  sections.push('', '## Notes (Engineering, Movies, Books, Diaries)');
  for (const n of notes) {
    sections.push(
      '',
      `### ${n.data.title} (/notes/${n.id}/)`,
      `Type: ${n.data.type} | Date: ${n.data.date.toISOString().slice(0, 10)} | Lang: ${n.data.lang}${n.data.rating ? ` | Rating: ${n.data.rating}/5` : ''}${n.data.creator ? ` | Creator: ${n.data.creator}` : ''}`,
      n.data.summary,
      '',
      (n.body || '').trim()
    );
  }

  sections.push('', '## Music Sheet Collection');
  for (const s of sheets) {
    sections.push(
      `- ${s.data.title} by ${s.data.composer} (${s.data.instrument}, ${s.data.difficulty}, ${s.data.pages.length} pages) — /collections/sheets/${s.id}/`
    );
  }

  return new Response(sections.filter((line) => line !== null).join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
