import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Mic, Volume2, BarChart3, Star, LogOut, CheckCircle, ChevronLeft, Radio, Zap, ShieldCheck, ChevronRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { loadProfile, clearProfile } from '../components/VoiceProfile';

type AudioDevice = { deviceId: string; label: string };

function levelColor(level: number) {
  if (level > 0.7) return '#ef4444';
  if (level > 0.4) return '#f59e0b';
  return '#00d4ff';
}

export default function SettingsPage() {
  const { logout } = useAuth();

  const [inputDevices,  setInputDevices]  = useState<AudioDevice[]>([]);
  const [outputDevices, setOutputDevices] = useState<AudioDevice[]>([]);
  const [savedMicId,    setSavedMicId]    = useState(localStorage.getItem('jarvis_mic_id')    ?? 'default');
  const [savedSpeakId,  setSavedSpeakId]  = useState(localStorage.getItem('jarvis_speaker_id') ?? 'default');
  const [pendingMicId,  setPendingMicId]  = useState(savedMicId);
  const [pendingSpeakId,setPendingSpeakId]= useState(savedSpeakId);
  const [permError,     setPermError]     = useState('');
  const [saved,         setSaved]         = useState(false);

  const [voiceProfile, setVoiceProfile] = useState(() => loadProfile());

  // Mic level test
  const [testing,    setTesting]    = useState(false);
  const [micLevel,   setMicLevel]   = useState(0);
  const testCtxRef   = useRef<AudioContext | null>(null);
  const testRafRef   = useRef<number>(0);

  // Speaker test tone
  const [speakerTesting, setSpeakerTesting] = useState(false);

  // ── Enumerate devices ────────────────────────────────────────────────────
  useEffect(() => {
    async function load() {
      try {
        // Need mic permission to get real labels
        await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
        const all = await navigator.mediaDevices.enumerateDevices();
        const inputs  = all.filter(d => d.kind === 'audioinput') .map(d => ({ deviceId: d.deviceId, label: d.label || `Mic ${d.deviceId.slice(0,8)}` }));
        const outputs = all.filter(d => d.kind === 'audiooutput').map(d => ({ deviceId: d.deviceId, label: d.label || `Speaker ${d.deviceId.slice(0,8)}` }));
        setInputDevices(inputs);
        setOutputDevices(outputs);

        // If saved ID no longer exists, reset
        if (!inputs.find(d => d.deviceId === pendingMicId))    setPendingMicId(inputs[0]?.deviceId ?? 'default');
        if (!outputs.find(d => d.deviceId === pendingSpeakId)) setPendingSpeakId(outputs[0]?.deviceId ?? 'default');
      } catch (err: any) {
        setPermError('Mic permission denied — click 🔒 in the address bar, allow Microphone, then refresh.');
      }
    }
    load();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Mic level test ───────────────────────────────────────────────────────
  async function startMicTest() {
    if (testing) { stopMicTest(); return; }
    try {
      const constraints: MediaStreamConstraints = {
        audio: pendingMicId !== 'default' ? { deviceId: { exact: pendingMicId }, echoCancellation: true } : { echoCancellation: true },
        video: false,
      };
      const stream   = await navigator.mediaDevices.getUserMedia(constraints);
      const ctx      = new AudioContext();
      const source   = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      testCtxRef.current = ctx;
      const data = new Float32Array(analyser.fftSize);
      function loop() {
        testRafRef.current = requestAnimationFrame(loop);
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
        setMicLevel(Math.min(1, Math.sqrt(sum / data.length) * 6));
      }
      loop();
      setTesting(true);
    } catch {
      setPermError('Could not access that microphone device.');
    }
  }

  function stopMicTest() {
    cancelAnimationFrame(testRafRef.current);
    testCtxRef.current?.close();
    testCtxRef.current = null;
    setMicLevel(0);
    setTesting(false);
  }

  // ── Speaker test tone ────────────────────────────────────────────────────
  async function testSpeaker() {
    if (speakerTesting) return;
    setSpeakerTesting(true);
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      // @ts-ignore
      const ctx = pendingSpeakId !== 'default'
        // @ts-ignore
        ? new AudioCtx({ sinkId: pendingSpeakId })
        : new AudioCtx();
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type      = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.7);
      setTimeout(() => { ctx.close(); setSpeakerTesting(false); }, 800);
    } catch {
      setSpeakerTesting(false);
    }
  }

  // ── Save ─────────────────────────────────────────────────────────────────
  function handleSave() {
    localStorage.setItem('jarvis_mic_id',    pendingMicId);
    localStorage.setItem('jarvis_speaker_id', pendingSpeakId);
    setSavedMicId(pendingMicId);
    setSavedSpeakId(pendingSpeakId);
    stopMicTest();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  const dirty = pendingMicId !== savedMicId || pendingSpeakId !== savedSpeakId;

  const isYeti = (label: string) => /yeti|blue/i.test(label);

  return (
    <div className="min-h-screen flex flex-col hud-grid">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-jarvis-800/30 flex-shrink-0">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-1.5 text-jarvis-600 hover:text-jarvis-400 text-xs font-mono transition-colors">
            <ChevronLeft className="w-3.5 h-3.5" /> BACK
          </Link>
          <span className="text-jarvis-800 font-mono text-xs">|</span>
          <span className="font-orbitron text-jarvis-400 text-lg font-black tracking-widest glow-text">SETTINGS</span>
        </div>
        <nav className="flex items-center gap-1">
          <Link to="/analytics" className="flex items-center gap-1.5 px-3 py-1.5 text-jarvis-500 hover:text-jarvis-300 text-xs font-mono hover:bg-jarvis-900/30 rounded transition-all">
            <BarChart3 className="w-3.5 h-3.5" /> ANALYTICS
          </Link>
          <Link to="/reviews" className="flex items-center gap-1.5 px-3 py-1.5 text-jarvis-500 hover:text-jarvis-300 text-xs font-mono hover:bg-jarvis-900/30 rounded transition-all">
            <Star className="w-3.5 h-3.5" /> REVIEWS
          </Link>
          <button onClick={logout} className="flex items-center gap-1.5 px-3 py-1.5 text-red-500/60 hover:text-red-400 text-xs font-mono hover:bg-red-900/20 rounded transition-all">
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </nav>
      </header>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 max-w-2xl mx-auto w-full">

        {permError && (
          <div className="mb-6 px-4 py-3 bg-red-900/20 border border-red-500/30 rounded-xl text-red-400 text-xs font-mono">
            {permError}
          </div>
        )}

        {/* ── MICROPHONE ────────────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Mic className="w-4 h-4 text-jarvis-400" style={{ filter: 'drop-shadow(0 0 6px rgba(0,212,255,0.8))' }} />
            <h2 className="font-orbitron text-jarvis-300 text-sm font-bold tracking-widest">MICROPHONE</h2>
          </div>

          <div className="space-y-2">
            {inputDevices.length === 0 && !permError && (
              <p className="text-jarvis-700 text-xs font-mono animate-pulse">Scanning audio devices...</p>
            )}
            {inputDevices.map(d => (
              <button
                key={d.deviceId}
                onClick={() => setPendingMicId(d.deviceId)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all text-left ${
                  d.deviceId === pendingMicId
                    ? 'border-jarvis-400/60 bg-jarvis-900/40 text-jarvis-200'
                    : 'border-jarvis-800/40 bg-black/20 text-jarvis-600 hover:border-jarvis-700/50 hover:text-jarvis-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${d.deviceId === pendingMicId ? 'bg-jarvis-400' : 'bg-jarvis-800'}`} />
                  <span className="font-mono text-sm">{d.label}</span>
                  {isYeti(d.label) && (
                    <span className="px-1.5 py-0.5 bg-blue-900/40 border border-blue-400/30 text-blue-300 text-[9px] font-mono font-bold rounded tracking-widest">YETI</span>
                  )}
                </div>
                {d.deviceId === savedMicId && (
                  <span className="text-[9px] text-jarvis-600 font-mono tracking-widest">ACTIVE</span>
                )}
              </button>
            ))}
          </div>

          {/* Mic test */}
          {inputDevices.length > 0 && (
            <div className="mt-4">
              <div className="flex items-center gap-3">
                <button
                  onClick={startMicTest}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-mono font-bold tracking-widest transition-all ${
                    testing
                      ? 'border-red-400/50 text-red-400 bg-red-900/20 hover:bg-red-900/30'
                      : 'border-jarvis-400/30 text-jarvis-400 bg-jarvis-900/20 hover:bg-jarvis-900/40'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  {testing ? 'STOP TEST' : 'TEST MIC'}
                </button>
                {testing && (
                  <div className="flex-1 h-3 bg-black/40 rounded-full border border-jarvis-800/40 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-75"
                      style={{
                        width: `${micLevel * 100}%`,
                        background: `linear-gradient(90deg, #00d4ff, ${levelColor(micLevel)})`,
                        boxShadow: `0 0 8px ${levelColor(micLevel)}`,
                      }}
                    />
                  </div>
                )}
                {testing && (
                  <span className="text-[10px] font-mono text-jarvis-500 w-10 text-right">
                    {Math.round(micLevel * 100)}%
                  </span>
                )}
              </div>
              {testing && (
                <p className="text-[10px] text-jarvis-700 font-mono mt-2">
                  Speak into your mic — the bar should move
                </p>
              )}
            </div>
          )}
        </section>

        {/* ── SPEAKER ───────────────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Volume2 className="w-4 h-4 text-green-400" style={{ filter: 'drop-shadow(0 0 6px rgba(74,222,128,0.6))' }} />
            <h2 className="font-orbitron text-jarvis-300 text-sm font-bold tracking-widest">SPEAKER / OUTPUT</h2>
          </div>

          <div className="space-y-2">
            {outputDevices.length === 0 && !permError && (
              <p className="text-jarvis-700 text-xs font-mono animate-pulse">Scanning output devices...</p>
            )}
            {outputDevices.map(d => (
              <button
                key={d.deviceId}
                onClick={() => setPendingSpeakId(d.deviceId)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all text-left ${
                  d.deviceId === pendingSpeakId
                    ? 'border-green-400/60 bg-green-900/20 text-jarvis-200'
                    : 'border-jarvis-800/40 bg-black/20 text-jarvis-600 hover:border-jarvis-700/50 hover:text-jarvis-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full flex-shrink-0 ${d.deviceId === pendingSpeakId ? 'bg-green-400' : 'bg-jarvis-800'}`} />
                  <span className="font-mono text-sm">{d.label}</span>
                </div>
                {d.deviceId === savedSpeakId && (
                  <span className="text-[9px] text-jarvis-600 font-mono tracking-widest">ACTIVE</span>
                )}
              </button>
            ))}
          </div>

          {outputDevices.length > 0 && (
            <div className="mt-4">
              <button
                onClick={testSpeaker}
                disabled={speakerTesting}
                className="flex items-center gap-2 px-4 py-2 rounded-lg border border-green-400/30 text-green-400 bg-green-900/10 hover:bg-green-900/20 text-xs font-mono font-bold tracking-widest transition-all disabled:opacity-50"
              >
                <Zap className="w-3.5 h-3.5" />
                {speakerTesting ? 'PLAYING...' : 'TEST SPEAKER'}
              </button>
              <p className="text-[10px] text-jarvis-700 font-mono mt-2">
                Plays a short tone through the selected output
              </p>
            </div>
          )}
        </section>

        {/* ── VOICE ID ──────────────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck className="w-4 h-4 text-purple-400" style={{ filter: 'drop-shadow(0 0 6px rgba(168,85,247,0.6))' }} />
            <h2 className="font-orbitron text-jarvis-300 text-sm font-bold tracking-widest">VOICE ID</h2>
          </div>

          <Link to="/voice-train"
            className="flex items-center justify-between px-4 py-4 rounded-xl border transition-all hover:border-purple-400/50 hover:bg-purple-900/10 group"
            style={{ borderColor: voiceProfile ? 'rgba(74,222,128,0.3)' : 'rgba(124,58,237,0.3)', background: voiceProfile ? 'rgba(74,222,128,0.05)' : 'rgba(124,58,237,0.05)' }}
          >
            <div className="flex items-center gap-3">
              {voiceProfile
                ? <CheckCircle className="w-5 h-5 text-green-400" />
                : <Mic className="w-5 h-5 text-purple-400" />
              }
              <div>
                <p className={`font-mono text-sm font-bold ${voiceProfile ? 'text-green-300' : 'text-purple-300'}`}>
                  {voiceProfile ? 'Voice Profile Active' : 'Train Your Voice'}
                </p>
                <p className="text-jarvis-700 text-[10px] font-mono mt-0.5">
                  {voiceProfile
                    ? `Enrolled ${new Date(voiceProfile.createdAt).toLocaleDateString()} · ${voiceProfile.sampleCount} samples — click to retrain`
                    : 'Teach JARVIS to only respond to your voice'}
                </p>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-jarvis-700 group-hover:text-jarvis-400 transition-colors" />
          </Link>

          {voiceProfile && (
            <button
              onClick={() => { clearProfile(); setVoiceProfile(null); }}
              className="mt-2 text-[10px] font-mono text-red-500/50 hover:text-red-400 transition-colors"
            >
              Remove voice profile
            </button>
          )}
        </section>

        {/* ── SAVE ──────────────────────────────────────────────── */}
        <div className="flex items-center gap-4">
          <button
            onClick={handleSave}
            disabled={!dirty && !saved}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl border font-orbitron font-bold text-sm tracking-widest transition-all ${
              saved
                ? 'border-green-400/60 text-green-400 bg-green-900/20'
                : dirty
                ? 'border-jarvis-400/60 text-jarvis-300 bg-jarvis-900/30 hover:bg-jarvis-900/50'
                : 'border-jarvis-800/30 text-jarvis-700 bg-black/20 cursor-not-allowed'
            }`}
            style={dirty && !saved ? { boxShadow: '0 0 20px rgba(0,212,255,0.15)' } : {}}
          >
            {saved ? <CheckCircle className="w-4 h-4" /> : null}
            {saved ? 'SAVED' : 'SAVE SETTINGS'}
          </button>
          {dirty && !saved && (
            <p className="text-[10px] text-jarvis-600 font-mono">Unsaved changes</p>
          )}
          {saved && (
            <p className="text-[10px] text-green-500 font-mono">
              Settings applied — JARVIS will use these on next activate
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
