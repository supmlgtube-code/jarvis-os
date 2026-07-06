import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Mic, ChevronLeft, CheckCircle, RotateCcw, ShieldCheck, AlertCircle, Loader } from 'lucide-react';
import { recordSample, buildProfile, saveProfile, loadProfile, clearProfile } from '../components/VoiceProfile';

const PROMPTS = [
  "Hey JARVIS, good morning",
  "What's today's analytics report",
  "How many users signed up this week",
  "Show me the latest reviews",
  "Hey JARVIS, what's my revenue",
  "Check the app status right now",
  "Hey JARVIS, run a quick status check",
];

type StepState = 'idle' | 'countdown' | 'recording' | 'done' | 'error';

export default function VoiceTrainPage() {
  const profile = loadProfile();
  const [step,         setStep]         = useState(0);            // which prompt
  const [stepState,    setStepState]    = useState<StepState>('idle');
  const [countdown,    setCountdown]    = useState(3);
  const [samples,      setSamples]      = useState<any[]>([]);
  const [trained,      setTrained]      = useState(!!profile);
  const [trainedAt,    setTrainedAt]    = useState(profile ? new Date(profile.createdAt) : null);
  const [error,        setError]        = useState('');
  const [micLevel,     setMicLevel]     = useState(0);
  const levelRafRef    = useRef<number>(0);
  const levelCtxRef    = useRef<AudioContext | null>(null);
  const abortRef       = useRef(false);

  const total = PROMPTS.length;

  // ── Live mic level preview ────────────────────────────────────────────────
  async function startLevelMeter() {
    stopLevelMeter();
    try {
      const stream   = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const ctx      = new AudioContext();
      const source   = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      levelCtxRef.current = ctx;
      const data = new Float32Array(analyser.fftSize);
      function loop() {
        levelRafRef.current = requestAnimationFrame(loop);
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (const v of data) sum += v * v;
        setMicLevel(Math.min(1, Math.sqrt(sum / data.length) * 6));
      }
      loop();
    } catch {}
  }

  function stopLevelMeter() {
    cancelAnimationFrame(levelRafRef.current);
    levelCtxRef.current?.close();
    levelCtxRef.current = null;
    setMicLevel(0);
  }

  useEffect(() => {
    return () => { stopLevelMeter(); abortRef.current = true; };
  }, []);

  // ── Start a single recording step ─────────────────────────────────────────
  async function startStep() {
    setError('');
    abortRef.current = false;
    setStepState('countdown');
    setCountdown(3);

    // Countdown 3…2…1
    for (let i = 3; i >= 1; i--) {
      if (abortRef.current) return;
      setCountdown(i);
      await new Promise(r => setTimeout(r, 1000));
    }

    if (abortRef.current) return;
    // Stop the preview meter before recording — both can't hold getUserMedia at once
    stopLevelMeter();
    setStepState('recording');

    // recordSample drives the level meter internally via onLevel callback
    let sample;
    try {
      sample = await recordSample(undefined, level => setMicLevel(level));
    } catch (err: any) {
      setError(err?.message ?? 'Could not record audio.');
      setStepState('error');
      setMicLevel(0);
      return;
    }

    if (abortRef.current) return;

    const next = [...samples, sample];
    setSamples(next);
    setStepState('done');

    // Brief pause then advance
    await new Promise(r => setTimeout(r, 600));
    if (abortRef.current) return;

    if (step + 1 >= total) {
      // All samples collected — build and save profile
      const p = buildProfile(next);
      saveProfile(p);
      setTrained(true);
      setTrainedAt(new Date(p.createdAt));
      setStep(total);
    } else {
      setStep(s => s + 1);
      setStepState('idle');
    }
  }

  function resetTraining() {
    abortRef.current = true;
    stopLevelMeter();
    clearProfile();
    setSamples([]);
    setStep(0);
    setStepState('idle');
    setTrained(false);
    setTrainedAt(null);
    setError('');
  }

  const isRunning = stepState === 'countdown' || stepState === 'recording';
  const isDone    = step >= total && trained;

  return (
    <div className="min-h-screen flex flex-col hud-grid">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-jarvis-800/30 flex-shrink-0">
        <div className="flex items-center gap-3">
          <Link to="/settings" className="flex items-center gap-1.5 text-jarvis-600 hover:text-jarvis-400 text-xs font-mono transition-colors">
            <ChevronLeft className="w-3.5 h-3.5" /> SETTINGS
          </Link>
          <span className="text-jarvis-800 font-mono text-xs">|</span>
          <span className="font-orbitron text-jarvis-400 text-lg font-black tracking-widest glow-text">VOICE TRAINING</span>
        </div>
        <Link to="/" className="text-jarvis-600 hover:text-jarvis-400 text-xs font-mono transition-colors">
          JARVIS HOME
        </Link>
      </header>

      <div className="flex-1 overflow-y-auto p-6 max-w-xl mx-auto w-full">

        {/* ── Already trained banner ── */}
        {trained && step < total && (
          <div className="mb-6 flex items-center gap-3 px-4 py-3 bg-green-900/20 border border-green-500/30 rounded-xl">
            <ShieldCheck className="w-4 h-4 text-green-400 flex-shrink-0" />
            <div>
              <p className="text-green-300 text-xs font-mono font-bold">VOICE PROFILE ACTIVE</p>
              <p className="text-green-600 text-[10px] font-mono">
                Enrolled {trainedAt?.toLocaleDateString()} — JARVIS will only respond to your voice.
              </p>
            </div>
            <button onClick={resetTraining} className="ml-auto flex items-center gap-1 text-[10px] font-mono text-jarvis-600 hover:text-red-400 transition-colors">
              <RotateCcw className="w-3 h-3" /> RETRAIN
            </button>
          </div>
        )}

        {/* ── Intro ── */}
        {!isDone && (
          <div className="mb-6">
            <p className="text-jarvis-400 text-sm font-mono leading-relaxed">
              Say each phrase naturally when prompted. JARVIS will record your voice and build a profile — after training, only <span className="text-jarvis-200 font-bold">your voice</span> will be able to command it.
            </p>
            <p className="text-jarvis-700 text-[10px] font-mono mt-2">
              2 seconds per phrase · {total} phrases total · speak at normal volume
            </p>
          </div>
        )}

        {/* ── Success screen ── */}
        {isDone && (
          <div className="text-center py-12">
            <div className="w-24 h-24 rounded-full mx-auto mb-6 flex items-center justify-center"
              style={{ background: 'radial-gradient(circle, rgba(74,222,128,0.15) 0%, transparent 70%)', border: '2px solid rgba(74,222,128,0.3)' }}>
              <ShieldCheck className="w-12 h-12 text-green-400" style={{ filter: 'drop-shadow(0 0 12px rgba(74,222,128,0.8))' }} />
            </div>
            <h2 className="font-orbitron text-green-300 text-xl font-bold tracking-widest mb-3">VOICE ENROLLED</h2>
            <p className="text-jarvis-400 text-sm font-mono max-w-sm mx-auto leading-relaxed">
              Your voice profile is saved. JARVIS will now verify it's you before responding to any spoken command.
            </p>
            <div className="mt-8 flex gap-3 justify-center">
              <Link to="/"
                className="px-6 py-3 bg-jarvis-500/20 border border-jarvis-400/40 text-jarvis-300 text-xs font-mono font-bold rounded-xl hover:bg-jarvis-500/30 transition-all"
                style={{ boxShadow: '0 0 20px rgba(0,212,255,0.1)' }}>
                GO TO JARVIS
              </Link>
              <button onClick={resetTraining}
                className="px-6 py-3 border border-jarvis-800/40 text-jarvis-600 text-xs font-mono rounded-xl hover:text-jarvis-400 transition-all">
                RETRAIN
              </button>
            </div>
          </div>
        )}

        {/* ── Training steps ── */}
        {!isDone && (
          <>
            {/* Progress bar */}
            <div className="mb-6">
              <div className="flex justify-between text-[10px] font-mono text-jarvis-700 mb-2">
                <span>PROGRESS</span>
                <span>{step}/{total}</span>
              </div>
              <div className="h-1.5 bg-black/40 rounded-full border border-jarvis-800/40 overflow-hidden">
                <div className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${(step / total) * 100}%`, background: 'linear-gradient(90deg, #00d4ff, #7c3aed)' }} />
              </div>
            </div>

            {/* Completed phrases */}
            <div className="space-y-2 mb-6">
              {PROMPTS.map((prompt, i) => (
                <div key={i} className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
                  i < step
                    ? 'border-green-500/20 bg-green-900/10 text-green-500/60'
                    : i === step
                    ? 'border-jarvis-400/50 bg-jarvis-900/30 text-jarvis-200'
                    : 'border-jarvis-800/20 bg-black/10 text-jarvis-800'
                }`}>
                  <div className="w-5 h-5 flex-shrink-0 flex items-center justify-center">
                    {i < step
                      ? <CheckCircle className="w-4 h-4 text-green-400" />
                      : i === step
                      ? <div className={`w-2 h-2 rounded-full bg-jarvis-400 ${isRunning ? 'animate-pulse' : ''}`} />
                      : <div className="w-2 h-2 rounded-full bg-jarvis-800" />
                    }
                  </div>
                  <span className="font-mono text-sm">
                    {i === step ? `"${prompt}"` : prompt}
                  </span>
                  {i === step && (
                    <span className="ml-auto text-[10px] font-mono text-jarvis-600">← SAY THIS</span>
                  )}
                </div>
              ))}
            </div>

            {/* Active step controls */}
            {step < total && (
              <div className="hud-panel rounded-xl p-5">
                {stepState === 'idle' && (
                  <div className="text-center">
                    <p className="text-jarvis-500 text-xs font-mono mb-1">NEXT PHRASE</p>
                    <p className="text-jarvis-200 font-mono text-base mb-4">"{PROMPTS[step]}"</p>
                    <button onClick={startStep}
                      className="flex items-center gap-2 mx-auto px-8 py-3 bg-jarvis-500/20 hover:bg-jarvis-500/30 border border-jarvis-400/40 hover:border-jarvis-400/70 text-jarvis-300 font-orbitron font-bold text-sm tracking-widest rounded-xl transition-all"
                      style={{ boxShadow: '0 0 20px rgba(0,212,255,0.1)' }}>
                      <Mic className="w-4 h-4" />
                      {step === 0 ? 'START TRAINING' : 'RECORD NEXT'}
                    </button>
                  </div>
                )}

                {stepState === 'countdown' && (
                  <div className="text-center">
                    <p className="text-jarvis-500 text-xs font-mono mb-2">GET READY TO SAY...</p>
                    <p className="text-jarvis-200 font-mono text-base mb-4">"{PROMPTS[step]}"</p>
                    <div className="text-7xl font-orbitron font-black text-jarvis-300"
                      style={{ filter: 'drop-shadow(0 0 20px rgba(0,212,255,0.6))' }}>
                      {countdown}
                    </div>
                  </div>
                )}

                {stepState === 'recording' && (
                  <div className="text-center">
                    <div className="w-16 h-16 rounded-full mx-auto mb-3 flex items-center justify-center"
                      style={{ background: 'radial-gradient(circle, rgba(239,68,68,0.2) 0%, transparent 70%)', border: '2px solid rgba(239,68,68,0.4)' }}>
                      <Mic className="w-8 h-8 text-red-400 animate-pulse" style={{ filter: 'drop-shadow(0 0 8px rgba(239,68,68,0.8))' }} />
                    </div>
                    <p className="text-red-400 text-xs font-mono font-bold tracking-widest mb-1 animate-pulse">● RECORDING</p>
                    <p className="text-jarvis-200 font-mono text-base mb-4">"{PROMPTS[step]}"</p>
                    {/* Level meter */}
                    <div className="h-3 bg-black/40 rounded-full border border-jarvis-800/40 overflow-hidden max-w-xs mx-auto">
                      <div className="h-full rounded-full transition-all duration-75"
                        style={{
                          width: `${micLevel * 100}%`,
                          background: micLevel > 0.7 ? 'linear-gradient(90deg,#00d4ff,#ef4444)' : 'linear-gradient(90deg,#00d4ff,#7c3aed)',
                          boxShadow: `0 0 8px rgba(0,212,255,0.6)`,
                        }} />
                    </div>
                    <p className="text-jarvis-700 text-[10px] font-mono mt-2">Speak now — recording for 2 seconds</p>
                  </div>
                )}

                {stepState === 'done' && (
                  <div className="text-center">
                    <CheckCircle className="w-10 h-10 text-green-400 mx-auto mb-2" style={{ filter: 'drop-shadow(0 0 8px rgba(74,222,128,0.6))' }} />
                    <p className="text-green-300 text-xs font-mono font-bold tracking-widest">SAMPLE CAPTURED</p>
                  </div>
                )}

                {stepState === 'error' && (
                  <div className="text-center">
                    <AlertCircle className="w-8 h-8 text-red-400 mx-auto mb-2" />
                    <p className="text-red-400 text-xs font-mono mb-3">{error}</p>
                    <button onClick={startStep}
                      className="flex items-center gap-2 mx-auto px-6 py-2 border border-red-400/30 text-red-400 text-xs font-mono rounded-lg hover:bg-red-900/20 transition-all">
                      <RotateCcw className="w-3.5 h-3.5" /> TRY AGAIN
                    </button>
                  </div>
                )}

                {stepState === 'idle' && step > 0 && (
                  <p className="text-center text-jarvis-700 text-[10px] font-mono mt-3">
                    {step} of {total} phrases recorded
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
