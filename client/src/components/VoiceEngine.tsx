/**
 * VoiceEngine — wake-word gated. Standby until "Hey JARVIS", then captures command.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { OrbState } from './JARVISOrb';

const WAKE_WORDS = [
  'hey jarvis', 'good morning jarvis', 'morning jarvis',
  'ok jarvis', 'okay jarvis', 'hi jarvis', 'yo jarvis', 'jarvis',
];

/** Returns true if the text contains any wake word */
function hasWake(text: string): boolean {
  const t = text.toLowerCase();
  return WAKE_WORDS.some(w => t.includes(w));
}

/** Strips wake words and returns the remaining command, or '' if nothing left */
function extractCommand(text: string): string {
  let t = text.trim();
  for (const w of WAKE_WORDS) t = t.replace(new RegExp(w, 'gi'), '').trim();
  return t;
}

export type AudioDevice = { deviceId: string; label: string };

export interface UseVoiceEngineResult {
  orbState:        OrbState;
  volume:          number;
  muted:           boolean;
  interim:         string;
  activated:       boolean;
  micError:        string;
  inputDevices:    AudioDevice[];
  outputDevices:   AudioDevice[];
  activeInputId:   string;
  activeOutputId:  string;
  awake:           boolean;   // true = listening for command after wake word
  setInputDevice:  (id: string) => void;
  setOutputDevice: (id: string) => void;
  activate:        () => void;
  toggleMute:      () => void;
  speakText:       (text: string) => void;
  sendCommand:     (text: string) => void;
  doneProcessing:  () => void;
}

export function useVoiceEngine(onCommand: (cmd: string) => void): UseVoiceEngineResult {
  const [orbState,      setOrbState]      = useState<OrbState>('idle');
  const [volume,        setVolume]        = useState(0);
  const [muted,         setMuted]         = useState(false);
  const [interim,       setInterim]       = useState('');
  const [activated,     setActivated]     = useState(false);
  const [micError,      setMicError]      = useState('');
  const [inputDevices,  setInputDevices]  = useState<AudioDevice[]>([]);
  const [outputDevices, setOutputDevices] = useState<AudioDevice[]>([]);
  const [activeInputId,  setActiveInputId]  = useState(() => localStorage.getItem('jarvis_mic_id')    ?? 'default');
  const [activeOutputId, setActiveOutputId] = useState(() => localStorage.getItem('jarvis_speaker_id') ?? 'default');
  const [awake,         setAwake]         = useState(false);

  const mutedRef        = useRef(false);
  const awakeRef        = useRef(false);          // true = in command-capture window
  const speakingRef     = useRef(false);
  const processingRef   = useRef(false);
  const activeInputRef  = useRef(localStorage.getItem('jarvis_mic_id')    ?? 'default');
  const activeOutputRef = useRef(localStorage.getItem('jarvis_speaker_id') ?? 'default');
  const recogRef        = useRef<any>(null);
  const audioCtxRef     = useRef<AudioContext | null>(null);
  const volumeRafRef    = useRef<number>(0);
  const awakeTimerRef   = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onCommandRef    = useRef(onCommand);

  useEffect(() => { onCommandRef.current = onCommand; }, [onCommand]);

  // ── Wake / sleep helpers ──────────────────────────────────────────────────
  function goAwake() {
    awakeRef.current = true;
    setAwake(true);
    setOrbState('listening');
    setInterim('Listening…');
    // Play a short activation chime
    playChime(660, 0.15);
    // Auto-sleep after 6 seconds if no command comes
    if (awakeTimerRef.current) clearTimeout(awakeTimerRef.current);
    awakeTimerRef.current = setTimeout(() => goStandby(), 6000);
  }

  function goStandby() {
    awakeRef.current = false;
    setAwake(false);
    if (!processingRef.current && !speakingRef.current) {
      setOrbState('idle');
      setInterim('');
    }
    if (awakeTimerRef.current) clearTimeout(awakeTimerRef.current);
  }

  function fireCommand(cmd: string) {
    if (awakeTimerRef.current) clearTimeout(awakeTimerRef.current);
    awakeRef.current = false;
    setAwake(false);
    processingRef.current = true;
    setOrbState('processing');
    setInterim('');
    onCommandRef.current(cmd);
  }

  // ── Short activation chime ────────────────────────────────────────────────
  function playChime(freq: number, duration: number) {
    try {
      const ctx  = new AudioContext();
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, ctx.currentTime + duration * 0.5);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
      setTimeout(() => ctx.close(), (duration + 0.1) * 1000);
    } catch {}
  }

  // ── Preferred device auto-select ──────────────────────────────────────────
  const PREFERRED_MIC     = ['yeti', 'blue', 'usb microphone', 'usb mic'];
  const PREFERRED_SPEAKER = ['reaker', 'roker', 'usb audio', 'headphone', 'speaker'];

  function pickPreferred(devices: AudioDevice[], prefs: string[]): string | null {
    for (const pref of prefs) {
      const found = devices.find(d => d.label.toLowerCase().includes(pref));
      if (found) return found.deviceId;
    }
    return null;
  }

  async function refreshDevices() {
    try {
      const all     = await navigator.mediaDevices.enumerateDevices();
      const inputs  = all.filter(d => d.kind === 'audioinput') .map(d => ({ deviceId: d.deviceId, label: d.label || `Mic ${d.deviceId.slice(0,6)}` }));
      const outputs = all.filter(d => d.kind === 'audiooutput').map(d => ({ deviceId: d.deviceId, label: d.label || `Speaker ${d.deviceId.slice(0,6)}` }));
      setInputDevices(inputs);
      setOutputDevices(outputs);

      const savedIn = localStorage.getItem('jarvis_mic_id');
      const prefIn  = (savedIn && inputs.find(d => d.deviceId === savedIn))
        ? savedIn : pickPreferred(inputs, PREFERRED_MIC) ?? inputs[0]?.deviceId;
      if (prefIn) {
        activeInputRef.current = prefIn;
        setActiveInputId(prefIn);
        startAudioMonitor(prefIn);
        if (!savedIn) localStorage.setItem('jarvis_mic_id', prefIn);
      }

      const savedOut = localStorage.getItem('jarvis_speaker_id');
      const prefOut  = (savedOut && outputs.find(d => d.deviceId === savedOut))
        ? savedOut : pickPreferred(outputs, PREFERRED_SPEAKER) ?? outputs[0]?.deviceId;
      if (prefOut) {
        activeOutputRef.current = prefOut;
        setActiveOutputId(prefOut);
        activateSpeaker(prefOut);
        if (!savedOut) localStorage.setItem('jarvis_speaker_id', prefOut);
      }
    } catch {}
  }

  // ── TTS ───────────────────────────────────────────────────────────────────
  function doSpeak(text: string, onEnd: () => void) {
    if (!('speechSynthesis' in window)) { onEnd(); return; }
    window.speechSynthesis.cancel();
    const sentences = text.match(/[^.!?]+[.!?]*/g) ?? [text];
    let idx = 0;
    function speakNext() {
      if (idx >= sentences.length) { onEnd(); return; }
      const u   = new SpeechSynthesisUtterance(sentences[idx++].trim());
      const vox = window.speechSynthesis.getVoices();
      u.voice   = vox.find(v => /google uk english male|daniel|fred|alex|rishi/i.test(v.name))
               ?? vox.find(v => v.lang.startsWith('en')) ?? null;
      u.rate    = 0.95;
      u.pitch   = 0.85;
      u.volume  = 1;
      u.onend   = speakNext;
      u.onerror = speakNext;
      window.speechSynthesis.speak(u);
    }
    if (window.speechSynthesis.getVoices().length) { speakNext(); }
    else { window.speechSynthesis.onvoiceschanged = () => { window.speechSynthesis.onvoiceschanged = null; speakNext(); }; }
  }

  async function activateSpeaker(deviceId: string) {
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      // @ts-ignore
      const ctx = new Ctx({ sinkId: deviceId });
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf; src.connect(ctx.destination); src.start();
      setTimeout(() => ctx.close(), 500);
    } catch {}
  }

  // ── Volume monitor ────────────────────────────────────────────────────────
  const startAudioMonitor = useCallback(async (deviceId?: string) => {
    cancelAnimationFrame(volumeRafRef.current);
    if (audioCtxRef.current) { await audioCtxRef.current.close(); audioCtxRef.current = null; }
    try {
      const id  = deviceId ?? activeInputRef.current;
      const constraints: MediaStreamConstraints = {
        audio: id && id !== 'default' ? { deviceId: { exact: id }, echoCancellation: true, noiseSuppression: true } : { echoCancellation: true, noiseSuppression: true },
        video: false,
      };
      const stream   = await navigator.mediaDevices.getUserMedia(constraints);
      const ctx      = new AudioContext();
      const source   = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      const data = new Float32Array(analyser.fftSize);
      function loop() {
        volumeRafRef.current = requestAnimationFrame(loop);
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
        setVolume(Math.min(1, Math.sqrt(sum / data.length) * 5));
      }
      loop();
      setMicError('');
    } catch (err: any) {
      setMicError(err.name === 'NotAllowedError'
        ? 'Mic access denied — click 🔒 → Allow Microphone → Refresh.'
        : `Mic error: ${err.message}`);
    }
  }, []);

  // ── Speech recognition ────────────────────────────────────────────────────
  const startRecog = useCallback(() => {
    const SR = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
    if (!SR) { setMicError('Speech recognition not supported — use Chrome or Edge.'); return; }

    recogRef.current?.abort();
    const r          = new SR();
    recogRef.current = r;
    r.continuous     = true;
    r.interimResults = true;
    r.lang           = 'en-US';

    r.onresult = (e: any) => {
      if (mutedRef.current || speakingRef.current) return;

      let interimText = '', finalText = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) finalText   += t;
        else                       interimText += t;
      }

      // Show interim transcript
      if (interimText) setInterim(interimText);

      if (!finalText.trim()) return;
      setInterim('');

      const text = finalText.trim();

      if (awakeRef.current) {
        // ── AWAKE: capture anything as a command ─────────────────────────────
        // If they said wake word again, just keep listening
        const cmd = extractCommand(text);
        if (cmd) {
          fireCommand(cmd);
        } else {
          // Only wake word repeated — reset timer
          goAwake();
        }
      } else {
        // ── STANDBY: only react to wake word ────────────────────────────────
        if (!hasWake(text)) return; // not for us

        const cmd = extractCommand(text);
        if (cmd) {
          // Wake word + command in same utterance → fire immediately
          fireCommand(cmd);
        } else {
          // Wake word alone → go awake and wait for command
          goAwake();
        }
      }
    };

    r.onerror = (e: any) => {
      if (e.error === 'not-allowed') setMicError('Microphone blocked — click 🔒 → Allow → Refresh.');
      // 'no-speech' and 'aborted' are normal — don't show error
    };

    r.onend = () => {
      // Auto-restart unless muted or speaking (speaking restarts manually)
      if (!mutedRef.current && !speakingRef.current) {
        setTimeout(() => { try { recogRef.current?.start(); } catch {} }, 100);
      }
    };

    try { r.start(); } catch {}
  }, []);

  // ── Activate ──────────────────────────────────────────────────────────────
  const activate = useCallback(async () => {
    setActivated(true);
    startRecog();
    startAudioMonitor();
    refreshDevices();
  }, [startAudioMonitor, startRecog]);

  // ── Cleanup ───────────────────────────────────────────────────────────────
  useEffect(() => () => {
    cancelAnimationFrame(volumeRafRef.current);
    audioCtxRef.current?.close();
    recogRef.current?.abort();
    if (awakeTimerRef.current) clearTimeout(awakeTimerRef.current);
  }, []);

  // ── Public API ────────────────────────────────────────────────────────────
  const speakText = useCallback((text: string) => {
    speakingRef.current = true;
    setOrbState('speaking');
    recogRef.current?.abort(); // pause recognition while speaking (avoids echo)
    activateSpeaker(activeOutputRef.current).then(() => {
      doSpeak(text, () => {
        speakingRef.current  = false;
        processingRef.current = false;
        setOrbState('idle');     // back to standby after response
        goStandby();
        // Restart recognition
        if (!mutedRef.current) setTimeout(() => { try { recogRef.current?.start(); } catch {} }, 300);
      });
    });
  }, []);

  const doneProcessing = useCallback(() => {
    processingRef.current = false;
    if (!speakingRef.current) { setOrbState('idle'); goStandby(); }
  }, []);

  const sendCommand = useCallback((cmd: string) => {
    if (!cmd.trim()) return;
    fireCommand(cmd);
  }, []);

  const setInputDevice = useCallback((id: string) => {
    activeInputRef.current = id;
    setActiveInputId(id);
    localStorage.setItem('jarvis_mic_id', id);
    startAudioMonitor(id);
    recogRef.current?.abort();
  }, [startAudioMonitor]);

  const setOutputDevice = useCallback((id: string) => {
    activeOutputRef.current = id;
    setActiveOutputId(id);
    localStorage.setItem('jarvis_speaker_id', id);
    activateSpeaker(id);
  }, []);

  const toggleMute = useCallback(() => {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
    if (mutedRef.current) {
      recogRef.current?.abort();
      setOrbState('idle');
      goStandby();
    } else {
      startRecog();
    }
  }, [startRecog]);

  return {
    orbState, volume, muted, interim, activated, micError,
    inputDevices, outputDevices, activeInputId, activeOutputId, awake,
    setInputDevice, setOutputDevice,
    activate, toggleMute, speakText, sendCommand, doneProcessing,
  };
}
