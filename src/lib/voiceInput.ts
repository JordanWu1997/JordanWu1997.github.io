/**
 * Shared Dual-Mode Voice Input Controller (Short-Tap Quick Dictation + Long-Press Continuous Recording)
 * + Track E4 Local Whisper / Server-Side STT Fallback (MediaRecorder -> POST /api/voice/transcribe)
 *
 * Interaction model (identical on PC & Phone):
 *  - Short Tap (< 450ms): Single-utterance dictation (auto-stops on pause).
 *  - Long Press (>= 450ms): Locked Long-Recording Mode ("REC ∞") — records continuously,
 *    auto-restarts seamlessly across browser silence timeouts without losing or duplicating
 *    prior segments, and keeps listening until the user taps the mic again (or submits).
 *  - Fallback: When Web Speech API is unavailable (Firefox/Linux) or fails with 'network',
 *    uses MediaRecorder -> local Whisper endpoint (/api/voice/transcribe).
 */

export type VoiceLang = 'en-US' | 'zh-TW';

export interface VoiceControllerOptions {
  micBtn: HTMLButtonElement | null;
  input: HTMLTextAreaElement | HTMLInputElement | null;
  langBtn?: HTMLButtonElement | null;
  storageKey?: string;
  holdMs?: number;
  onStatus?: (msg: string, opts?: { isError?: boolean; isLong?: boolean; autoHideMs?: number }) => void;
  onStateChange?: (state: { listening: boolean; longMode: boolean }) => void;
  onTranscriptUpdate?: () => void;
}

export interface VoiceController {
  start: (asLongMode?: boolean) => void;
  stop: () => void;
  isListening: () => boolean;
  isLongMode: () => boolean;
  getLang: () => VoiceLang;
}

const MIC_ICON_SVG = `<svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" x2="12" y1="19" y2="22" /></svg>`;
const STOP_ICON_SVG = `<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3" /></svg>`;

function fmtElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function joinTranscript(a: string, b: string): string {
  const left = a.trimEnd();
  const right = b.trimStart();
  if (!left) return right;
  if (!right) return left;
  const cjkRe = /[\u3400-\u9fff\uf900-\ufaff]/;
  if (cjkRe.test(left.slice(-1)) && cjkRe.test(right[0])) return left + right;
  return `${left} ${right}`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      resolve(res.includes(',') ? res.split(',')[1] : res);
    };
    reader.onerror = () => reject(new Error('Failed to read audio'));
    reader.readAsDataURL(blob);
  });
}

export function attachVoiceController(opts: VoiceControllerOptions): VoiceController {
  const {
    micBtn,
    input,
    langBtn,
    storageKey = 'floating_agent_voice_lang',
    holdMs = 450,
    onStatus,
    onStateChange,
    onTranscriptUpdate,
  } = opts;

  const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  const hasMediaRecorder = typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof (window as any).MediaRecorder !== 'undefined';

  let lang: VoiceLang = localStorage.getItem(storageKey) === 'zh-TW' ? 'zh-TW' : 'en-US';
  let rec: any = null;
  let mediaRec: MediaRecorder | null = null;
  let mediaStream: MediaStream | null = null;
  let audioChunks: Blob[] = [];
  let usingServerStt = false;
  let listening = false;
  let longMode = false;
  let manualStop = false;
  let committedText = '';
  let sessionFinal = '';
  let startedAt = 0;
  let timerHandle: number | null = null;
  let restartHandle: number | null = null;

  let pressTimer: number | null = null;
  let didLongPress = false;
  let pointerActive = false;

  const defaultIconHtml = micBtn?.innerHTML || MIC_ICON_SVG;

  function syncLangUI() {
    if (langBtn) langBtn.textContent = lang === 'zh-TW' ? '🌐 繁中' : '🌐 EN';
  }
  syncLangUI();

  if (micBtn) {
    micBtn.style.touchAction = 'manipulation';
    micBtn.style.userSelect = 'none';
    if (!SpeechRec && !hasMediaRecorder) {
      micBtn.classList.add('opacity-45');
      micBtn.title = 'Voice API unavailable here — use your phone keyboard mic';
    } else if (!SpeechRec && hasMediaRecorder) {
      micBtn.title = 'Tap to record & transcribe via local Whisper STT (tap ■ to stop)';
    } else {
      micBtn.title = 'Tap: quick voice · Hold 0.5s: long recording (tap again to stop)';
    }
  }

  function clearTimers() {
    if (timerHandle) {
      window.clearInterval(timerHandle);
      timerHandle = null;
    }
    if (restartHandle) {
      window.clearTimeout(restartHandle);
      restartHandle = null;
    }
  }

  function setVisualState(isOn: boolean, isLong: boolean) {
    listening = isOn;
    longMode = isLong;
    if (micBtn) {
      micBtn.style.backgroundColor = isOn ? '#dc2626' : '';
      micBtn.style.color = isOn ? '#ffffff' : '';
      micBtn.style.borderColor = isOn ? '#dc2626' : '';
      micBtn.style.boxShadow = isOn && isLong ? '0 0 0 3px rgba(220, 38, 38, 0.35)' : '';
      micBtn.classList.toggle('animate-pulse', isOn);
      micBtn.setAttribute('aria-pressed', String(isOn));
      micBtn.setAttribute(
        'aria-label',
        isOn ? (isLong ? 'Stop long voice recording' : 'Stop voice input') : 'Voice input (tap quick, hold for long recording)'
      );
      micBtn.innerHTML = isOn && (isLong || usingServerStt) ? STOP_ICON_SVG : defaultIconHtml;
    }
    onStateChange?.({ listening: isOn, longMode: isLong });
  }

  function pushStatus(liveSnippet = '') {
    if (!listening) return;
    const elapsed = fmtElapsed(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    const langTag = lang === 'zh-TW' ? '繁中' : 'EN';
    if (usingServerStt) {
      onStatus?.(`🔴 Whisper REC ${elapsed} (${langTag}) · Tap ■ to transcribe`, { isLong: true });
      return;
    }
    if (longMode) {
      const baseMsg = `🔴 REC ${elapsed} (${langTag}) · Tap ■ to stop`;
      onStatus?.(liveSnippet ? `${baseMsg} — ${liveSnippet}` : baseMsg, { isLong: true });
    } else {
      const baseMsg = lang === 'zh-TW' ? `🎙 聆聽中 (繁中)… 長按可持續錄音` : `🎙 Listening (EN)… Hold mic for long rec`;
      onStatus?.(liveSnippet ? `🎙 ${liveSnippet}` : baseMsg, { isLong: false });
    }
  }

  async function startWhisperFallback() {
    if (!hasMediaRecorder) {
      onStatus?.('Microphone recording unavailable here — use Chrome/Safari or your phone keyboard mic.', { isError: true, autoHideMs: 6500 });
      return;
    }
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : '';
      mediaRec = mimeType ? new MediaRecorder(mediaStream, { mimeType }) : new MediaRecorder(mediaStream);
      audioChunks = [];
      usingServerStt = true;
      startedAt = Date.now();
      committedText = (input?.value || '').trim();
      setVisualState(true, true);
      timerHandle = window.setInterval(() => pushStatus(), 1000);
      pushStatus();

      mediaRec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) audioChunks.push(ev.data);
      };
      mediaRec.onstop = async () => {
        clearTimers();
        if (mediaStream) {
          mediaStream.getTracks().forEach((t) => t.stop());
          mediaStream = null;
        }
        const blob = new Blob(audioChunks, { type: mediaRec?.mimeType || 'audio/webm' });
        mediaRec = null;
        usingServerStt = false;
        setVisualState(false, false);
        if (blob.size < 400) {
          onStatus?.('Recording too short — tap 🎤 and speak again.', { autoHideMs: 2800 });
          return;
        }
        onStatus?.('⏳ Transcribing audio via local Whisper…');
        try {
          const b64 = await blobToBase64(blob);
          const res = await fetch('/api/voice/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: b64,
              mimeType: blob.type || 'audio/webm',
              lang: lang === 'zh-TW' ? 'zh' : 'en',
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data?.ok) {
            throw new Error(data?.error || 'Local Whisper STT endpoint not configured yet.');
          }
          const transcript = String(data.text || '').trim();
          if (transcript && input) {
            input.value = joinTranscript(committedText, transcript);
            if ('scrollTop' in input) input.scrollTop = input.scrollHeight;
            onTranscriptUpdate?.();
            onStatus?.('✓ Transcribed via local Whisper — review & tap Send.', { autoHideMs: 3200 });
          } else {
            onStatus?.('No speech detected in audio.', { autoHideMs: 2800 });
          }
        } catch (err: any) {
          onStatus?.(err?.message || 'Local Whisper STT unavailable — set WHISPER_API_BASE in .env or use Chrome/Safari.', { isError: true, autoHideMs: 7000 });
        }
        input?.focus();
      };
      mediaRec.start();
    } catch (err: any) {
      usingServerStt = false;
      setVisualState(false, false);
      onStatus?.(`Mic access failed: ${err?.message || 'check permissions'}`, { isError: true, autoHideMs: 6500 });
    }
  }

  function startSession() {
    if (!SpeechRec) return;
    if (rec) {
      try { rec.abort(); } catch {}
      rec = null;
    }
    sessionFinal = '';
    try {
      const r = new SpeechRec();
      rec = r;
      r.lang = lang;
      r.continuous = longMode;
      r.interimResults = true;
      r.maxAlternatives = 1;

      r.onstart = () => {
        if (!listening) {
          startedAt = Date.now();
          setVisualState(true, longMode);
        }
        if (longMode && !timerHandle) {
          timerHandle = window.setInterval(() => pushStatus(), 1000);
        }
        pushStatus();
      };

      r.onresult = (event: any) => {
        let fin = '';
        let interim = '';
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          if (res.isFinal) fin += res[0].transcript;
          else interim += res[0].transcript;
        }
        sessionFinal = fin;
        const combined = joinTranscript(committedText, joinTranscript(fin, interim));
        if (input) {
          input.value = combined;
          if ('scrollTop' in input) input.scrollTop = input.scrollHeight;
        }
        onTranscriptUpdate?.();
        const snippet = (interim || fin).trim().slice(-60);
        if (snippet) pushStatus(snippet);
      };

      r.onerror = (e: any) => {
        const code = e?.error || 'unknown';
        if (longMode && !manualStop && code === 'no-speech') return;
        if (code === 'aborted') return;

        // Automatically offer local Whisper fallback on Brave/Linux Chromium 'network' speech failure!
        if (code === 'network' && hasMediaRecorder) {
          manualStop = true;
          clearTimers();
          setVisualState(false, false);
          onStatus?.('Browser speech service blocked — switching to local Whisper recorder…', { autoHideMs: 2500 });
          startWhisperFallback();
          return;
        }

        manualStop = true;
        clearTimers();
        setVisualState(false, false);
        const errMap: Record<string, string> = {
          'not-allowed': 'Microphone permission denied — allow mic access in browser settings.',
          'service-not-allowed': 'Speech recognition blocked by browser privacy settings.',
          'audio-capture': 'No microphone detected on this device.',
          'no-speech': 'No speech heard — tap 🎤 to retry (or hold 0.5s for continuous recording).',
          network: 'Browser speech service unreachable — use Chrome/Safari/Edge or phone keyboard mic.',
        };
        onStatus?.(errMap[code] || `Voice error: ${code}`, { isError: true, autoHideMs: 7000 });
        input?.focus();
      };

      r.onend = () => {
        if (sessionFinal.trim()) {
          committedText = joinTranscript(committedText, sessionFinal);
          sessionFinal = '';
        }
        if (longMode && !manualStop) {
          restartHandle = window.setTimeout(() => {
            if (longMode && !manualStop) startSession();
          }, 140);
          return;
        }

        const wasLong = longMode;
        clearTimers();
        setVisualState(false, false);
        onTranscriptUpdate?.();
        if (manualStop || !wasLong) {
          onStatus?.(
            wasLong
              ? '✓ Long recording stopped — review text & tap Send.'
              : '✓ Dictation complete — review text & tap Send.',
            { autoHideMs: 2400 }
          );
        }
        input?.focus();
      };

      r.start();
    } catch (err: any) {
      manualStop = true;
      clearTimers();
      setVisualState(false, false);
      onStatus?.(`Could not start mic: ${err?.message || 'please retry'}`, { isError: true, autoHideMs: 6500 });
    }
  }

  function start(asLongMode: boolean) {
    if (!window.isSecureContext) {
      onStatus?.('Microphone requires HTTPS — open via your Tailscale https:// URL or localhost.', { isError: true, autoHideMs: 6500 });
      return;
    }
    if (!SpeechRec) {
      if (hasMediaRecorder) {
        startWhisperFallback();
        return;
      }
      onStatus?.('Browser Speech API unavailable here (use Chrome, Safari, Edge, or your phone keyboard mic).', { isError: true, autoHideMs: 6500 });
      input?.focus();
      return;
    }
    manualStop = false;
    usingServerStt = false;
    longMode = asLongMode;
    committedText = (input?.value || '').trim();
    startedAt = Date.now();
    if (asLongMode) {
      try { navigator.vibrate?.(35); } catch {}
    }
    setVisualState(true, asLongMode);
    startSession();
  }

  function stop() {
    if (!listening && !longMode) return;
    manualStop = true;
    clearTimers();
    if (usingServerStt && mediaRec && mediaRec.state !== 'inactive') {
      try { mediaRec.stop(); } catch {}
      return;
    }
    if (sessionFinal.trim()) {
      committedText = joinTranscript(committedText, sessionFinal);
      sessionFinal = '';
    }
    if (rec) {
      try { rec.stop(); } catch {}
    } else {
      setVisualState(false, false);
    }
  }

  langBtn?.addEventListener('click', () => {
    lang = lang === 'en-US' ? 'zh-TW' : 'en-US';
    try { localStorage.setItem(storageKey, lang); } catch {}
    syncLangUI();
    onStatus?.(lang === 'zh-TW' ? 'Voice: 繁體中文 (zh-TW)' : 'Voice: English (en-US)', { autoHideMs: 1600 });
    if (listening && !usingServerStt) {
      const keepLong = longMode;
      if (keepLong) {
        committedText = (input?.value || '').trim();
        if (rec) { try { rec.stop(); } catch {} }
      } else {
        stop();
      }
    }
  });

  micBtn?.addEventListener('contextmenu', (e) => e.preventDefault());

  micBtn?.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerActive = true;
    didLongPress = false;
    if (listening) return;
    if (pressTimer) window.clearTimeout(pressTimer);
    pressTimer = window.setTimeout(() => {
      if (!pointerActive || listening) return;
      didLongPress = true;
      start(true);
    }, holdMs);
  });

  const cancelPress = () => {
    pointerActive = false;
    if (pressTimer) {
      window.clearTimeout(pressTimer);
      pressTimer = null;
    }
  };

  micBtn?.addEventListener('pointercancel', cancelPress);
  micBtn?.addEventListener('pointerleave', () => {
    if (!didLongPress) cancelPress();
  });

  micBtn?.addEventListener('pointerup', () => {
    const triggeredLong = didLongPress;
    cancelPress();
    if (triggeredLong) return;
    if (listening) stop();
    else start(false);
  });

  micBtn?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (listening) stop();
      else start(Boolean(e.shiftKey));
    }
  });

  return {
    start: (asLongMode = false) => start(Boolean(asLongMode)),
    stop,
    isListening: () => listening,
    isLongMode: () => longMode,
    getLang: () => lang,
  };
}
