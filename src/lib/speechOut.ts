/**
 * Hybrid OpenAI-Compatible Server TTS + Zero-Dependency Browser Web Speech Helper (EN + 繁體中文 Auto-Detect)
 * Works for BOTH View (Visitors) & Edit (Owner) across Desktop & Mobile browsers!
 * Supports Call Mode via monotonic speechGen so cancelled speech never fires stale onEnd callbacks.
 */

let activeBtn: HTMLButtonElement | null = null;
let activeDefaultLabel = '🔊 Listen';
let serverTtsEnabled = false;
let activeAudio: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeAbort: AbortController | null = null;
let speechGen = 0;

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

export function isSpeaking(): boolean {
  return Boolean(
    activeAudio || activeAbort || (hasBrowserSpeech() && window.speechSynthesis.speaking)
  );
}

function setSpeakBtnState(btn: HTMLButtonElement | null | undefined, playing: boolean, defaultLabel: string): void {
  if (!btn) return;
  const iconEl = btn.querySelector<HTMLElement>('[data-speak-icon]');
  const labelEl = btn.querySelector<HTMLElement>('[data-speak-label]');
  if (iconEl || labelEl) {
    if (iconEl) iconEl.textContent = playing ? '⏹' : '🔊';
    if (labelEl) labelEl.textContent = playing ? 'Stop' : defaultLabel.replace(/^\S+\s*/, '') || 'Listen';
  } else {
    btn.textContent = playing ? '⏹ Stop' : defaultLabel;
  }
  btn.setAttribute('aria-pressed', String(playing));
}

export function stopSpeaking(): void {
  speechGen += 1;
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
    setSpeakBtnState(activeBtn, false, activeDefaultLabel);
    activeBtn = null;
  }
}

function speakWithBrowserFallback(
  clean: string,
  myGen: number,
  btn?: HTMLButtonElement | null,
  defaultLabel = '🔊 Listen',
  onEnd?: () => void
): boolean {
  if (myGen !== speechGen) return false;
  if (!hasBrowserSpeech()) {
    if (btn && activeBtn === btn) {
      setSpeakBtnState(btn, false, defaultLabel);
      activeBtn = null;
    }
    if (myGen === speechGen) onEnd?.();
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
    if (myGen !== speechGen) return;
    if (btn && activeBtn === btn) {
      setSpeakBtnState(btn, false, defaultLabel);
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

function startSpeakingInternal(
  clean: string,
  myGen: number,
  btn?: HTMLButtonElement | null,
  defaultLabel = '🔊 Listen',
  onEnd?: () => void
): boolean {
  const finish = () => {
    if (myGen !== speechGen) return;
    if (activeAudioUrl) {
      try { URL.revokeObjectURL(activeAudioUrl); } catch {}
      activeAudioUrl = null;
    }
    activeAudio = null;
    activeAbort = null;
    if (btn && activeBtn === btn) {
      setSpeakBtnState(btn, false, defaultLabel);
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
        if (ctrl.signal.aborted || myGen !== speechGen) return;
        const url = URL.createObjectURL(blob);
        activeAudioUrl = url;
        activeAbort = null;
        const audio = new Audio(url);
        activeAudio = audio;
        audio.onended = finish;
        audio.onerror = () => {
          if (myGen !== speechGen) return;
          if (activeAudioUrl) {
            try { URL.revokeObjectURL(activeAudioUrl); } catch {}
            activeAudioUrl = null;
          }
          activeAudio = null;
          speakWithBrowserFallback(clean, myGen, btn, defaultLabel, onEnd);
        };
        await audio.play();
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || ctrl.signal.aborted || myGen !== speechGen) return;
        activeAbort = null;
        speakWithBrowserFallback(clean, myGen, btn, defaultLabel, onEnd);
      });
    return true;
  }

  return speakWithBrowserFallback(clean, myGen, btn, defaultLabel, onEnd);
}

export function toggleSpeakText(
  rawText: string,
  btn?: HTMLButtonElement | null,
  defaultLabel = '🔊 Listen',
  onEnd?: () => void
): boolean {
  if (!isSpeechSupported()) return false;

  if (btn && activeBtn === btn && isSpeaking()) {
    stopSpeaking();
    onEnd?.();
    return false;
  }

  stopSpeaking();
  const myGen = speechGen;
  const clean = stripMarkdownForSpeech(rawText);
  if (!clean) return false;

  if (btn) {
    activeBtn = btn;
    activeDefaultLabel = defaultLabel;
    setSpeakBtnState(btn, true, defaultLabel);
  }

  return startSpeakingInternal(clean, myGen, btn, defaultLabel, onEnd);
}

/**
 * Dedicated helper for hands-free Call Mode:
 * - Always replaces prior speech (never toggles off).
 * - Guarantees onEnd is NOT called if interrupted via stopSpeaking() or superseded by newer speech.
 */
export function speakForCall(rawText: string, onEnd?: () => void): boolean {
  if (!isSpeechSupported()) return false;
  stopSpeaking();
  const myGen = speechGen;
  const clean = stripMarkdownForSpeech(rawText);
  if (!clean) return false;
  return startSpeakingInternal(clean, myGen, null, '🔊 Listen', onEnd);
}
