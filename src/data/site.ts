import siteCopy from './site-copy.json';
import heroSlides from './slideshow.json';

const showcaseOnly = process.env.PUBLIC_SHOWCASE_ONLY === '1';
const defaultLlmEnabled = process.env.LLM_AGENT_ENABLED
  ? process.env.LLM_AGENT_ENABLED === '1'
  : !showcaseOnly;
const liveObservatoryUrl = (process.env.LIVE_OBSERVATORY_URL || '').trim().replace(/\/+$/, '');

const fullNav = [
  { label: 'About', href: '/about/' },
  { label: 'Work', href: '/work/' },
  { label: 'Resume', href: '/resume/' },
  { label: 'Notes', href: '/notes/' },
  { label: 'Collections', href: '/collections/' },
  { label: 'Graph', href: '/graph/' },
  { label: 'System', href: '/engineering/' },
  { label: 'Contact', href: '/contact/' },
];

export const SITE = {
  name: 'Kuan-Hsien Wu',
  shortName: 'Jordan Wu',
  brandMark: 'Kuan-Hsien Wu',
  title: 'Kuan-Hsien Wu — Applied AI & Data Science',
  description:
    'Applied AI & Data Science portfolio, blog, and personal collections of Kuan-Hsien Wu (Jordan Wu). From astrophysics research to production computer vision, local LLMs, and agentic AI.',
  url: process.env.SITE_URL || 'https://www.jordankhwu.dev',
  showcaseOnly,
  defaultLlmEnabled,
  liveObservatoryUrl,
  location: 'New Taipei City, Taiwan',
  email: 'jordankhwu@gmail.com',
  github: 'https://github.com/JordanWu1997',
  linkedin: 'https://www.linkedin.com/in/kuan-hsien-wu-711146287/',
  openToWork: true,
  openToWorkLabel: siteCopy.openToWorkLabel,
  tagline: 'Applied AI & data science',
  subtagline: siteCopy.subtagline,
  heroIntro: siteCopy.heroIntro,
  conciergeDesc: siteCopy.conciergeDesc,
  credentials: siteCopy.credentials,
  currently: siteCopy.currently,
  aboutHeading: siteCopy.aboutHeading,
  aboutBio: siteCopy.aboutBio,
  capabilities: siteCopy.capabilities,
  timeline: siteCopy.timeline,
  resumeRole: siteCopy.resumeRole,
  resumeSummary: siteCopy.resumeSummary,
  resumeExperience: siteCopy.resumeExperience,
  resumeEducation: siteCopy.resumeEducation,
  contactIntro: siteCopy.contactIntro,
  contactLinkedInDesc: siteCopy.contactLinkedInDesc,
  contactGitHubDesc: siteCopy.contactGitHubDesc,
  heroSlides,
  nav: showcaseOnly
    ? fullNav.filter((n) => n.href !== '/notes/' && n.href !== '/collections/')
    : fullNav,
};
