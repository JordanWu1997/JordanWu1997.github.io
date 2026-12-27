/**
 * Hybrid OpenAI-Compatible Server TTS + Zero-Dependency Browser Web Speech Helper (EN + 繁體中文 Auto-Detect)
 * Works for BOTH View (Visitors) & Edit (Owner) across Desktop & Mobile browsers!
 * Supports:
 * - Guaranteed global stop cleanup (`onSpeechStop`) so highlights never stay stuck.
 * - True 1:1 sentence-synced playback (`speakSegments`) with Server TTS prefetching & word boundaries.
 * - Call Mode cancellation safety via monotonic `speechGen`.
 */

export interface SpeechProgress {
  charIndex: number;
  charLength: number;
  ratio: number;
  cleanText: string;
}

export interface SpeakSegmentsOpts {
  btn?: HTMLButtonElement | null;
  defaultLabel?: string;
  isCall?: boolean;
  onSegmentStart?: (index: number) => void;
  onWordBoundary?: (index: number, charIndex: number, charLength: number) => void;
  onEnd?: () => void;
}

let activeBtn: HTMLButtonElement | null = null;
let activeDefaultLabel = '🔊 Listen';
let serverTtsEnabled = false;
let activeAudio: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeAbort: AbortController | null = null;
let progressTimer: number | undefined;
let speechGen = 0;
const stopListeners = new Set<() => void>();

export function configureServerTts(enabled: boolean): void {
  serverTtsEnabled = Boolean(enabled);
}

/** Subscribe to ANY speech stop/cancel/interrupt event so UI highlights always clear cleanly. */
export function onSpeechStop(cb: () => void): () => void {
  stopListeners.add(cb);
  return () => stopListeners.delete(cb);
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

function clearProgressTimer(): void {
  if (progressTimer !== undefined) {
    try { clearInterval(progressTimer); } catch {}
    progressTimer = undefined;
  }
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
  clearProgressTimer();
  if (activeAbort) {
    try { activeAbort.abort(); } catch {}
    activeAbort = null;
  }
  if (activeAudio) {
    try {
      activeAudio.onplay = null;
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.ontimeupdate = null;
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
  stopListeners.forEach((cb) => {
    try { cb(); } catch {}
  });
}

function speakWithBrowserFallback(
  clean: string,
  myGen: number,
  btn?: HTMLButtonElement | null,
  defaultLabel = '🔊 Listen',
  onEnd?: () => void,
  onProgress?: (p: SpeechProgress) => void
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

  let sawBoundary = false;
  const estCharsPerSec = lang === 'zh-TW' ? 4.8 : 14.0;
  let startedAt = Date.now();
  const totalLen = Math.max(1, clean.length);

  const finish = () => {
    if (myGen !== speechGen) return;
    clearProgressTimer();
    if (btn && activeBtn === btn) {
      setSpeakBtnState(btn, false, defaultLabel);
      activeBtn = null;
    }
    onEnd?.();
  };

  utter.onstart = () => {
    if (myGen !== speechGen) return;
    startedAt = Date.now();
    onProgress?.({ charIndex: 0, charLength: 0, ratio: 0, cleanText: clean });
    clearProgressTimer();
    if (onProgress && typeof window !== 'undefined') {
      progressTimer = window.setInterval(() => {
        if (myGen !== speechGen) { clearProgressTimer(); return; }
        if (sawBoundary) return;
        const elapsedSec = Math.max(0, (Date.now() - startedAt) / 1000);
        const estIdx = Math.min(totalLen - 1, Math.floor(elapsedSec * estCharsPerSec));
        onProgress({ charIndex: estIdx, charLength: 0, ratio: Math.min(1, estIdx / totalLen), cleanText: clean });
      }, 220);
    }
  };
  utter.onboundary = (ev: any) => {
    if (myGen !== speechGen || !onProgress) return;
    sawBoundary = true;
    const idx = Math.max(0, Number(ev?.charIndex || 0));
    const len = Math.max(0, Number(ev?.charLength || 0));
    onProgress({ charIndex: idx, charLength: len, ratio: Math.min(1, idx / totalLen), cleanText: clean });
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
  onEnd?: () => void,
  onProgress?: (p: SpeechProgress) => void
): boolean {
  const finish = () => {
    if (myGen !== speechGen) return;
    clearProgressTimer();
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
        audio.ontimeupdate = () => {
          if (myGen !== speechGen || !onProgress) return;
          if (audio.duration > 0 && isFinite(audio.duration)) {
            const ratio = Math.min(1, Math.max(0, audio.currentTime / audio.duration));
            onProgress({ charIndex: Math.floor(ratio * clean.length), charLength: 0, ratio, cleanText: clean });
          }
        };
        audio.onended = finish;
        audio.onerror = () => {
          if (myGen !== speechGen) return;
          if (activeAudioUrl) {
            try { URL.revokeObjectURL(activeAudioUrl); } catch {}
            activeAudioUrl = null;
          }
          activeAudio = null;
          speakWithBrowserFallback(clean, myGen, btn, defaultLabel, onEnd, onProgress);
        };
        await audio.play();
      })
      .catch((err) => {
        if (err?.name === 'AbortError' || ctrl.signal.aborted || myGen !== speechGen) return;
        activeAbort = null;
        speakWithBrowserFallback(clean, myGen, btn, defaultLabel, onEnd, onProgress);
      });
    return true;
  }

  return speakWithBrowserFallback(clean, myGen, btn, defaultLabel, onEnd, onProgress);
}

/**
 * True 1:1 sentence-synced playback:
 * Speaks each sentence sequentially, emitting exact `onSegmentStart(idx)` and `onWordBoundary(idx, charIndex, charLength)`.
 * When `serverTtsEnabled` is true, pre-fetches the next sentence while the current plays and falls back per-segment on error.
 */
export function speakSegments(segments: string[], opts?: SpeakSegmentsOpts): boolean {
  if (!isSpeechSupported()) return false;
  const btn = opts?.btn ?? null;
  const defaultLabel = opts?.defaultLabel || '🔊 Listen';

  if (!opts?.isCall && btn && activeBtn === btn && isSpeaking()) {
    stopSpeaking();
    opts?.onEnd?.();
    return false;
  }

  stopSpeaking();
  const queue = segments
    .map((s, idx) => ({ idx, text: stripMarkdownForSpeech(s) }))
    .filter((x) => x.text.length > 0);
  if (!queue.length) return false;

  const myGen = speechGen;
  if (btn) {
    activeBtn = btn;
    activeDefaultLabel = defaultLabel;
    setSpeakBtnState(btn, true, defaultLabel);
  }

  const finishAll = () => {
    if (myGen !== speechGen) return;
    clearProgressTimer();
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
    opts?.onEnd?.();
  };

  const prefetchCache = new Map<number, Promise<Blob | null>>();
  const fetchServerBlob = (qIdx: number): Promise<Blob | null> => {
    if (qIdx >= queue.length) return Promise.resolve(null);
    if (!prefetchCache.has(qIdx)) {
      const ctrl = new AbortController();
      if (qIdx === 0) activeAbort = ctrl;
      const p = fetch('/api/tts/speak', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: queue[qIdx].text }),
        signal: ctrl.signal,
      })
        .then((res) => (res.ok ? res.blob() : null))
        .catch(() => null);
      prefetchCache.set(qIdx, p);
    }
    return prefetchCache.get(qIdx)!;
  };

  let serverFailed = !serverTtsEnabled;

  const playBrowserItem = (qPos: number, next: () => void) => {
    if (myGen !== speechGen) return;
    if (!hasBrowserSpeech()) {
      next();
      return;
    }
    const item = queue[qPos];
    const lang = detectSpeechLang(item.text);
    const utter = new SpeechSynthesisUtterance(item.text);
    utter.lang = lang;
    utter.rate = lang === 'zh-TW' ? 1.02 : 1.04;
    try {
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
      if (preferred) utter.voice = preferred;
    } catch {}
    utter.onstart = () => {
      if (myGen !== speechGen) return;
      opts?.onSegmentStart?.(item.idx);
    };
    utter.onboundary = (ev: any) => {
      if (myGen !== speechGen) return;
      opts?.onWordBoundary?.(item.idx, Math.max(0, Number(ev?.charIndex || 0)), Math.max(0, Number(ev?.charLength || 0)));
    };
    utter.onend = () => {
      if (myGen === speechGen) next();
    };
    utter.onerror = () => {
      if (myGen === speechGen) next();
    };
    try {
      window.speechSynthesis.speak(utter);
    } catch {
      next();
    }
  };

  const playAt = (qPos: number) => {
    if (myGen !== speechGen) return;
    if (qPos >= queue.length) {
      finishAll();
      return;
    }
    const item = queue[qPos];
    const advance = () => playAt(qPos + 1);

    if (!serverFailed) {
      fetchServerBlob(qPos).then(async (blob) => {
        if (myGen !== speechGen) return;
        activeAbort = null;
        if (!blob) {
          // Disable server TTS for the rest of this utterance to avoid repeated 404/503 delays.
          serverFailed = true;
          playBrowserItem(qPos, advance);
          return;
        }
        if (activeAudioUrl) {
          try { URL.revokeObjectURL(activeAudioUrl); } catch {}
          activeAudioUrl = null;
        }
        const url = URL.createObjectURL(blob);
        activeAudioUrl = url;
        const audio = new Audio(url);
        activeAudio = audio;
        audio.onplay = () => {
          if (myGen !== speechGen) return;
          opts?.onSegmentStart?.(item.idx);
          // Prefetch next sentence cleanly while current plays!
          if (qPos + 1 < queue.length) fetchServerBlob(qPos + 1);
        };
        audio.onended = () => {
          if (myGen !== speechGen) return;
          activeAudio = null;
          advance();
        };
        audio.onerror = () => {
          if (myGen !== speechGen) return;
          activeAudio = null;
          playBrowserItem(qPos, advance);
        };
        try {
          await audio.play();
        } catch {
          activeAudio = null;
          playBrowserItem(qPos, advance);
        }
      });
      return;
    }

    playBrowserItem(qPos, advance);
  };

  playAt(0);
  return true;
}

export function toggleSpeakText(
  rawText: string,
  btn?: HTMLButtonElement | null,
  defaultLabel = '🔊 Listen',
  onEnd?: () => void,
  onProgress?: (p: SpeechProgress) => void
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

  return startSpeakingInternal(clean, myGen, btn, defaultLabel, onEnd, onProgress);
}

/**
 * Dedicated helper for hands-free Call Mode:
 * - Always replaces prior speech (never toggles off).
 * - Guarantees onEnd is NOT called if interrupted via stopSpeaking() or superseded by newer speech.
 */
export function speakForCall(
  rawText: string,
  onEnd?: () => void,
  onProgress?: (p: SpeechProgress) => void
): boolean {
  if (!isSpeechSupported()) return false;
  stopSpeaking();
  const myGen = speechGen;
  const clean = stripMarkdownForSpeech(rawText);
  if (!clean) return false;
  return startSpeakingInternal(clean, myGen, null, '🔊 Listen', onEnd, onProgress);
}
