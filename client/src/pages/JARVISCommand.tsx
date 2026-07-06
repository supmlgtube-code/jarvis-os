import { useState, useCallback, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Mic, MicOff, Mail, BarChart3, Star, LogOut, Send, X, ChevronDown, AlertCircle, Volume2, Settings } from 'lucide-react';
import JARVISOrb from '../components/JARVISOrb';
import { useVoiceEngine } from '../components/VoiceEngine';
import { adminChatStream, sendEmail } from '../api/api';
import { useAuth } from '../context/AuthContext';

interface Message {
  id: string;
  role: 'user' | 'jarvis';
  text: string;
  ts: Date;
}

function parseEmailCommand(text: string) {
  const toMatch   = text.match(/(?:email|mail)\s+(?:to\s+)?([^\s@]+@[^\s]+?)(?:\s|$)/i);
  const subMatch  = text.match(/(?:about|subject)[:\s]+([^,\.]+)/i);
  const bodyMatch = text.match(/(?:saying|message|body)[:\s]+(.+)$/i);
  if (!toMatch) return null;
  return {
    to:      toMatch[1].trim(),
    subject: subMatch?.[1]?.trim()  ?? 'Message from JARVIS',
    body:    bodyMatch?.[1]?.trim() ?? text,
  };
}

export default function JARVISCommand() {
  const { logout }  = useAuth();
  const [messages, setMessages]     = useState<Message[]>([]);
  const [inputText, setInputText]   = useState('');
  const [isThinking, setIsThinking] = useState(false);
  const [emailModal, setEmailModal] = useState<{ to: string; subject: string; body: string } | null>(null);
  const [showMicMenu,     setShowMicMenu]     = useState(false);
  const [showSpeakerMenu, setShowSpeakerMenu] = useState(false);
  const chatEndRef  = useRef<HTMLDivElement>(null);

  // Voice engine — pass a stable ref-based command handler
  const handleCommandRef = useRef<(cmd: string) => void>(() => {});

  const voice = useVoiceEngine(useCallback((cmd: string) => {
    handleCommandRef.current(cmd);
  }, []));

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  // ── Add message helper ────────────────────────────────────────────────────
  const addMessage = (role: 'user' | 'jarvis', text: string) =>
    setMessages(prev => [...prev, { id: crypto.randomUUID(), role, text, ts: new Date() }]);

  // ── Main command handler ──────────────────────────────────────────────────
  useEffect(() => {
    handleCommandRef.current = async (cmd: string) => {
      if (!cmd.trim() || isThinking) return;

      // Email shortcut
      if (/send (an? )?email/i.test(cmd)) {
        const parsed = parseEmailCommand(cmd);
        if (parsed) { setEmailModal(parsed); voice.doneProcessing(); return; }
      }

      addMessage('user', cmd);
      setIsThinking(true);

      let fullText = '';
      const msgId  = crypto.randomUUID();
      setMessages(prev => [...prev, { id: msgId, role: 'jarvis', text: '', ts: new Date() }]);

      try {
        for await (const chunk of adminChatStream(cmd)) {
          fullText += chunk;
          setMessages(prev => prev.map(m => m.id === msgId ? { ...m, text: fullText } : m));
        }
        // Speak the response
        voice.speakText(fullText.slice(0, 450));
      } catch (err: any) {
        const status = err?.response?.status;
        const errMsg = status === 401
          ? 'Session expired — please log out and log back in.'
          : status === 403
          ? 'Access denied.'
          : `Error: ${err?.message ?? 'Check server connection.'}`;
        setMessages(prev => prev.map(m => m.id === msgId ? { ...m, text: errMsg } : m));
        voice.doneProcessing();
      } finally {
        setIsThinking(false);
      }
    };
  }, [isThinking, voice]);

  // ── Greeting ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const hour = new Date().getHours();
    const tod  = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
    addMessage('jarvis', `Good ${tod}. JARVIS OS is online and listening. Mic is always on — just speak and I'll respond.`);
  }, []);

  async function handleSendEmail() {
    if (!emailModal) return;
    try {
      await sendEmail(emailModal.to, emailModal.subject, emailModal.body);
      addMessage('jarvis', `Email sent to ${emailModal.to}.`);
      voice.speakText(`Email sent to ${emailModal.to}.`);
    } catch {
      addMessage('jarvis', `Failed to send. Check SMTP configuration.`);
      voice.doneProcessing();
    }
    setEmailModal(null);
  }

  function handleTextSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!inputText.trim()) return;
    handleCommandRef.current(inputText.trim());
    setInputText('');
  }

  const statusLabel = voice.awake ? 'LISTENING' : { idle: 'STANDBY', listening: 'LISTENING', processing: 'PROCESSING', speaking: 'SPEAKING' }[voice.orbState];
  const statusColor = voice.awake ? 'text-jarvis-300' : { idle: 'text-jarvis-700', listening: 'text-jarvis-400', processing: 'text-yellow-400', speaking: 'text-green-400' }[voice.orbState];

  // ── ONE-TIME ACTIVATION OVERLAY (Chrome requires a real click for mic) ──────
  if (!voice.activated) {
    return (
      <div className="min-h-screen flex items-center justify-center hud-grid">
        <div className="text-center">
          <div
            className="w-40 h-40 rounded-full mx-auto mb-8 flex items-center justify-center cursor-pointer select-none"
            style={{
              background: 'radial-gradient(circle, rgba(0,212,255,0.15) 0%, transparent 70%)',
              border: '2px solid rgba(0,212,255,0.3)',
              boxShadow: '0 0 60px rgba(0,212,255,0.2)',
            }}
            onClick={voice.activate}
          >
            <Mic className="w-14 h-14 text-jarvis-400" style={{ filter: 'drop-shadow(0 0 12px rgba(0,212,255,0.8))' }} />
          </div>
          <h1 className="font-orbitron text-2xl font-bold text-jarvis-300 tracking-widest mb-3">JARVIS OS</h1>
          <p className="text-jarvis-600 font-mono text-sm mb-8">Click to activate microphone &amp; voice</p>
          <button
            onClick={voice.activate}
            className="px-10 py-4 bg-jarvis-500/20 hover:bg-jarvis-500/30 border border-jarvis-400/50 hover:border-jarvis-400 text-jarvis-300 font-orbitron font-bold text-sm tracking-widest rounded-xl transition-all"
            style={{ boxShadow: '0 0 30px rgba(0,212,255,0.15)' }}
          >
            ACTIVATE JARVIS
          </button>
          {voice.micError && (
            <p className="mt-4 text-red-400 font-mono text-xs max-w-sm mx-auto">{voice.micError}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col hud-grid">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-jarvis-800/30 flex-shrink-0">
        <div className="flex items-center gap-3">
          <span className="font-orbitron text-jarvis-400 text-lg font-black tracking-widest glow-text">JARVIS</span>
          <span className={`text-[10px] font-mono tracking-widest ${statusColor} border border-current px-2 py-0.5 rounded`}>
            {statusLabel}
          </span>
        </div>
        <nav className="flex items-center gap-1">
          <Link to="/analytics" className="flex items-center gap-1.5 px-3 py-1.5 text-jarvis-500 hover:text-jarvis-300 text-xs font-mono hover:bg-jarvis-900/30 rounded transition-all">
            <BarChart3 className="w-3.5 h-3.5" /> ANALYTICS
          </Link>
          <Link to="/reviews" className="flex items-center gap-1.5 px-3 py-1.5 text-jarvis-500 hover:text-jarvis-300 text-xs font-mono hover:bg-jarvis-900/30 rounded transition-all">
            <Star className="w-3.5 h-3.5" /> REVIEWS
          </Link>
          <Link to="/settings" className="flex items-center gap-1.5 px-3 py-1.5 text-jarvis-500 hover:text-jarvis-300 text-xs font-mono hover:bg-jarvis-900/30 rounded transition-all">
            <Settings className="w-3.5 h-3.5" /> SETTINGS
          </Link>
          <button onClick={logout} className="flex items-center gap-1.5 px-3 py-1.5 text-red-500/60 hover:text-red-400 text-xs font-mono hover:bg-red-900/20 rounded transition-all">
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </nav>
      </header>

      {/* Mic error banner */}
      {voice.micError && (
        <div className="flex items-center gap-2 px-4 py-2 bg-red-900/20 border-b border-red-500/20 text-red-400 text-xs font-mono">
          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
          {voice.micError}
        </div>
      )}

      {/* Main */}
      <div className="flex flex-1 overflow-hidden">

        {/* Orb + controls column */}
        <div className="w-72 flex flex-col items-center border-r border-jarvis-800/30 py-6 px-4 flex-shrink-0 overflow-y-auto">
          <div className="relative w-56 h-56 flex items-center justify-center">
            <JARVISOrb state={voice.orbState} volume={voice.volume} />
          </div>

          {/* Live transcript */}
          <div className="mt-3 w-full min-h-[36px] text-center">
            {voice.interim ? (
              <p className="text-jarvis-400 text-xs font-mono italic px-2 animate-pulse">
                "{voice.interim}"
              </p>
            ) : (
              <>
                <p className={`text-[10px] font-mono tracking-widest transition-colors ${voice.awake ? 'text-jarvis-300 animate-pulse' : 'text-jarvis-700'}`}>
                  {voice.awake ? '🎙 SAY YOUR COMMAND NOW' : voice.activated ? 'SAY "HEY JARVIS" TO WAKE' : 'CONNECTING MIC...'}
                </p>
              </>
            )}
          </div>

          {/* Mic selector */}
          {voice.inputDevices.length > 0 && (
            <div className="mt-4 w-full relative">
              <button onClick={() => { setShowMicMenu(v => !v); setShowSpeakerMenu(false); }}
                className="w-full flex items-center justify-between px-3 py-2 bg-black/30 border border-jarvis-700/30 rounded-lg text-[10px] font-mono text-jarvis-500 hover:border-jarvis-500/40 hover:text-jarvis-400 transition-all">
                <span className="flex items-center gap-1.5 truncate">
                  <Mic className="w-3 h-3 flex-shrink-0" />
                  <span className="truncate">{voice.inputDevices.find(d => d.deviceId === voice.activeInputId)?.label ?? 'Default Mic'}</span>
                </span>
                <ChevronDown className="w-3 h-3 flex-shrink-0" />
              </button>
              {showMicMenu && (
                <div className="absolute top-full mt-1 left-0 right-0 z-10 bg-[#000c14] border border-jarvis-700/40 rounded-lg overflow-hidden shadow-xl">
                  {voice.inputDevices.map(d => (
                    <button key={d.deviceId} onClick={() => { voice.setInputDevice(d.deviceId); setShowMicMenu(false); }}
                      className={`w-full text-left px-3 py-2 text-[10px] font-mono transition-colors truncate ${d.deviceId === voice.activeInputId ? 'text-jarvis-300 bg-jarvis-900/30' : 'text-jarvis-600 hover:text-jarvis-400 hover:bg-jarvis-900/20'}`}>
                      {d.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Speaker selector */}
          {voice.outputDevices.length > 0 && (
            <div className="mt-2 w-full relative">
              <button onClick={() => { setShowSpeakerMenu(v => !v); setShowMicMenu(false); }}
                className="w-full flex items-center justify-between px-3 py-2 bg-black/30 border border-jarvis-700/30 rounded-lg text-[10px] font-mono text-jarvis-500 hover:border-jarvis-500/40 hover:text-jarvis-400 transition-all">
                <span className="flex items-center gap-1.5 truncate">
                  <Volume2 className="w-3 h-3 flex-shrink-0" />
                  <span className="truncate">{voice.outputDevices.find(d => d.deviceId === voice.activeOutputId)?.label ?? 'Default Speaker'}</span>
                </span>
                <ChevronDown className="w-3 h-3 flex-shrink-0" />
              </button>
              {showSpeakerMenu && (
                <div className="absolute top-full mt-1 left-0 right-0 z-10 bg-[#000c14] border border-jarvis-700/40 rounded-lg overflow-hidden shadow-xl">
                  {voice.outputDevices.map(d => (
                    <button key={d.deviceId} onClick={() => { voice.setOutputDevice(d.deviceId); setShowSpeakerMenu(false); }}
                      className={`w-full text-left px-3 py-2 text-[10px] font-mono transition-colors truncate ${d.deviceId === voice.activeOutputId ? 'text-green-400 bg-green-900/20' : 'text-jarvis-600 hover:text-jarvis-400 hover:bg-jarvis-900/20'}`}>
                      {d.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Mute toggle */}
          <button
            onClick={voice.toggleMute}
            className={`mt-3 w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg border text-xs font-mono font-bold tracking-widest transition-all ${
              voice.muted
                ? 'border-red-500/40 text-red-400 bg-red-900/10 hover:bg-red-900/20'
                : 'border-jarvis-400/30 text-jarvis-400 bg-jarvis-900/20 hover:bg-jarvis-900/40'
            }`}
          >
            {voice.muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {voice.muted ? 'MIC MUTED' : 'MIC LIVE'}
          </button>

          {/* Quick commands */}
          <div className="mt-5 w-full space-y-1">
            <p className="text-jarvis-700 text-[9px] font-mono tracking-widest mb-2">QUICK COMMANDS</p>
            {[
              "How's my app doing?",
              "How many users today?",
              "Any new reviews?",
              "What's my revenue?",
              "Tell me the latest stats",
            ].map(cmd => (
              <button
                key={cmd}
                onClick={() => handleCommandRef.current(cmd)}
                className="w-full text-left px-3 py-1.5 text-[11px] text-jarvis-500 hover:text-jarvis-300 hover:bg-jarvis-900/30 rounded font-mono transition-all border border-transparent hover:border-jarvis-800/50"
              >
                &gt; {cmd}
              </button>
            ))}
          </div>
        </div>

        {/* Chat column */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map(m => (
              <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[80%] rounded-xl px-4 py-3 ${
                  m.role === 'user'
                    ? 'bg-jarvis-500/15 border border-jarvis-400/30 text-jarvis-200'
                    : 'bg-black/30 border border-jarvis-800/40 text-jarvis-300'
                }`}>
                  {m.role === 'jarvis' && (
                    <div className="text-[9px] text-jarvis-600 font-mono font-bold tracking-widest mb-1">JARVIS</div>
                  )}
                  <p className="text-sm font-mono leading-relaxed whitespace-pre-wrap">
                    {m.text || <span className="text-jarvis-600 animate-pulse">▌</span>}
                  </p>
                  <p className="text-[9px] text-jarvis-700 font-mono mt-1 text-right">
                    {m.ts.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>

          {/* Input */}
          <div className="border-t border-jarvis-800/30 p-3 flex-shrink-0">
            <form onSubmit={handleTextSubmit} className="flex gap-2">
              <input
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                placeholder="Type a command or ask JARVIS anything…"
                className="flex-1 bg-black/40 border border-jarvis-700/40 rounded-lg px-4 py-2.5 text-jarvis-200 font-mono text-sm outline-none focus:border-jarvis-400/60 transition-colors placeholder-jarvis-800"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || isThinking}
                className="px-4 py-2.5 bg-jarvis-500/20 hover:bg-jarvis-500/30 border border-jarvis-400/30 hover:border-jarvis-400/60 text-jarvis-400 rounded-lg transition-all disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
            <p className="text-[9px] text-jarvis-800 font-mono mt-1.5 text-center">
              Say "Hey JARVIS" to wake · then speak your command · or type below
            </p>
          </div>
        </div>
      </div>

      {/* Email modal */}
      {emailModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="hud-panel rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-jarvis-400 font-orbitron font-bold text-sm tracking-widest">
                <Mail className="w-4 h-4" /> SEND EMAIL
              </div>
              <button onClick={() => { setEmailModal(null); voice.doneProcessing(); }}><X className="w-4 h-4 text-jarvis-700 hover:text-jarvis-400" /></button>
            </div>
            <div className="space-y-3">
              {(['to','subject','body'] as const).map(field => (
                <div key={field}>
                  <label className="text-[10px] text-jarvis-600 font-mono tracking-widest">{field.toUpperCase()}</label>
                  {field === 'body' ? (
                    <textarea rows={5} value={emailModal[field]}
                      onChange={e => setEmailModal(p => p ? { ...p, [field]: e.target.value } : p)}
                      className="w-full mt-1 bg-black/40 border border-jarvis-700/40 rounded-lg px-3 py-2 text-jarvis-200 font-mono text-sm outline-none focus:border-jarvis-400/60 resize-none" />
                  ) : (
                    <input value={emailModal[field]}
                      onChange={e => setEmailModal(p => p ? { ...p, [field]: e.target.value } : p)}
                      className="w-full mt-1 bg-black/40 border border-jarvis-700/40 rounded-lg px-3 py-2 text-jarvis-200 font-mono text-sm outline-none focus:border-jarvis-400/60" />
                  )}
                </div>
              ))}
            </div>
            <div className="flex gap-2 mt-4">
              <button onClick={() => { setEmailModal(null); voice.doneProcessing(); }}
                className="flex-1 py-2 border border-jarvis-800/50 text-jarvis-600 text-xs font-mono rounded-lg hover:text-jarvis-400 transition-all">CANCEL</button>
              <button onClick={handleSendEmail}
                className="flex-1 py-2 bg-jarvis-500/20 border border-jarvis-400/40 text-jarvis-300 text-xs font-mono font-bold rounded-lg hover:bg-jarvis-500/30 transition-all">SEND</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
