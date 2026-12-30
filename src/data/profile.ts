import { SITE } from './site';

// Keep the downloadable résumé and the public context in sync with Studio edits.
export function profileMarkdown(): string {
  const experience = SITE.resumeExperience.map(({ title, period, bullets }) =>
    [`### ${title} (${period})`, ...bullets.map((text) => `- ${text}`)].join('\n')
  );
  const education = SITE.resumeEducation;
  return [
    `**${SITE.resumeRole}**`,
    '',
    '## Summary (/resume/)',
    SITE.resumeSummary,
    '',
    '## Experience (/resume/)',
    ...experience,
    '',
    '## Education & Research (/resume/)',
    `${education.school} (${education.period})`,
    education.summary,
  ].join('\n');
}
