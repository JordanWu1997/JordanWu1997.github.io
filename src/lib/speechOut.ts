/**
 * Zero-Dependency Hands-Free Web Speech API Read-Aloud Helper (EN + 繁體中文 Auto-Detect)
 * Works for BOTH View (Visitors) & Edit (Owner) across Desktop & Mobile browsers!
 */

let activeBtn: HTMLButtonElement | null = null;
let activeDefaultLabel = '🔊 Listen';

function stripMarkdownForSpeech(raw: string): string {
  return String(raw || '')
    .replace(/```[\s\S]*?```/g, ' code snippet. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g, (_, a, b) => b || a)
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_>~-]+/g, ' ')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 2600);
}

function detectSpeechLang(text: string): 'zh-TW' | 'en-US' {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const total = Math.max(1, text.replace(/\s+/g, '').length);
  return cjk / total >= 0.14 ? 'zh-TW' : 'en-US';
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
  if (activeBtn) {
    activeBtn.textContent = activeDefaultLabel;
    activeBtn.setAttribute('aria-pressed', 'false');
    activeBtn = null;
  }
}

export function toggleSpeakText(
  rawText: string,
  btn?: HTMLButtonElement | null,
  defaultLabel = '🔊 Listen',
  onEnd?: () => void
): boolean {
  if (!isSpeechSupported()) return false;

  // Clicking the currently speaking button stops playback immediately
  if (btn && activeBtn === btn && window.speechSynthesis.speaking) {
    stopSpeaking();
    onEnd?.();
    return false;
  }

  stopSpeaking();
  const clean = stripMarkdownForSpeech(rawText);
  if (!clean) return false;

  const lang = detectSpeechLang(clean);
  const utter = new SpeechSynthesisUtterance(clean);
  utter.lang = lang;
  utter.rate = lang === 'zh-TW' ? 1.02 : 1.04;

  try {
    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
    if (preferred) utter.voice = preferred;
  } catch {}

  if (btn) {
    activeBtn = btn;
    activeDefaultLabel = defaultLabel;
    btn.textContent = '⏹ Stop';
    btn.setAttribute('aria-pressed', 'true');
  }

  const finish = () => {
    if (btn && activeBtn === btn) {
      btn.textContent = defaultLabel;
      btn.setAttribute('aria-pressed', 'false');
      activeBtn = null;
    }
    onEnd?.();
  };
  utter.onend = finish;
  utter.onerror = finish;

  try {
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    finish();
    return false;
  }
}
