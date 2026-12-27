/**
 * Hybrid OpenAI-Compatible Server TTS + Zero-Dependency Browser Web Speech Helper (EN + 繁體中文 Auto-Detect)
 * Works for BOTH View (Visitors) & Edit (Owner) across Desktop & Mobile browsers!
 */

let activeBtn: HTMLButtonElement | null = null;
let activeDefaultLabel = '🔊 Listen';
let serverTtsEnabled = false;
let activeAudio: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeAbort: AbortController | null = null;

export function configureServerTts(enabled: boolean): void {
  serverTtsEnabled = Boolean(enabled);
}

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

function hasBrowserSpeech(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function isSpeechSupported(): boolean {
  return serverTtsEnabled || hasBrowserSpeech();
}

export function stopSpeaking(): void {
  if (activeAbort) {
    try { activeAbort.abort(); } catch {}
    activeAbort = null;
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.src = '';
    } catch {}
    activeAudio = null;
  }
  if (activeAudioUrl) {
    try { URL.revokeObjectURL(activeAudioUrl); } catch {}
    activeAudioUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try { window.speechSynthesis.cancel(); } catch {}
  }
  if (activeBtn) {
    activeBtn.textContent = activeDefaultLabel;
    activeBtn.setAttribute('aria-pressed', 'false');
    activeBtn = null;
  }
}

function speakWithBrowserFallback(
  clean: string,
  btn?: HTMLButtonElement | null,
  defaultLabel = '🔊 Listen',
  onEnd?: () => void
): boolean {
  if (!hasBrowserSpeech()) {
    if (btn && activeBtn === btn) {
      btn.textContent = defaultLabel;
      btn.setAttribute('aria-pressed', 'false');
      activeBtn = null;
    }
    onEnd?.();
    return false;
  }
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

export function toggleSpeakText(
  rawText: string,
  btn?: HTMLButtonElement | null,
  defaultLabel = '🔊 Listen',
  onEnd?: () => void
): boolean {
  if (!isSpeechSupported()) return false;

  const isSpeakingNow = Boolean(
    activeAudio || activeAbort || (hasBrowserSpeech() && window.speechSynthesis.speaking)
  );
  if (btn && activeBtn === btn && isSpeakingNow) {
    stopSpeaking();
    onEnd?.();
    return false;
  }

  stopSpeaking();
  const clean = stripMarkdownForSpeech(rawText);
  if (!clean) return false;

  if (btn) {
    activeBtn = btn;
    activeDefaultLabel = defaultLabel;
    btn.textContent = '⏹ Stop';
    btn.setAttribute('aria-pressed', 'true');
  }

  const finish = () => {
    if (activeAudioUrl) {
      try { URL.revokeObjectURL(activeAudioUrl); } catch {}
      activeAudioUrl = null;
    }
    activeAudio = null;
    activeAbort = null;
    if (btn && activeBtn === btn) {
      btn.textContent = defaultLabel;
      btn.setAttribute('aria-pressed', 'false');
      activeBtn = null;
    }
    onEnd?.();
  };

  if (serverTtsEnabled) {
    const ctrl = new AbortController();
    activeAbort = ctrl;
    fetch('/api/tts/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: clean }),
      signal: ctrl.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        if (ctrl.signal.aborted) return;
        const url = URL.createObjectURL(blob);
        activeAudioUrl = url;
        activeAbort = null;
        const audio = new Audio(url);
        activeAudio = audio;
        audio.onended = finish;
        audio.onerror = () => {
          if (activeAudioUrl) {
            try { URL.revokeObjectURL(activeAudioUrl); } catch {}
            activeAudioUrl = null;
          }
          activeAudio = null;
          speakWithBrowserFallback(clean, btn, defaultLabel, onEnd);
        };
        await audio.play();
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || ctrl.signal.aborted) return;
        activeAbort = null;
        speakWithBrowserFallback(clean, btn, defaultLabel, onEnd);
      });
    return true;
  }

  return speakWithBrowserFallback(clean, btn, defaultLabel, onEnd);
}
