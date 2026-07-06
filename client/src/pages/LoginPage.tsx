import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();
  const [pw, setPw]       = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy]   = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(pw);
    } catch {
      setError('Access denied — incorrect owner password');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center hud-grid px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="flex flex-col items-center mb-10">
          <div className="w-24 h-24 rounded-full border-2 border-jarvis-400/50 flex items-center justify-center mb-4"
               style={{ boxShadow: '0 0 40px rgba(0,212,255,0.3), 0 0 80px rgba(0,212,255,0.1)' }}>
            <span className="font-orbitron text-3xl font-black text-jarvis-400 glow-text">J</span>
          </div>
          <h1 className="font-orbitron text-2xl font-bold text-jarvis-300 glow-text tracking-widest">JARVIS OS</h1>
          <p className="text-jarvis-600 text-xs mt-1 tracking-wider">OWNER ACCESS REQUIRED</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="hud-panel rounded-xl p-6 corner-tl corner-br">
          <label className="block text-jarvis-500 text-xs font-mono tracking-widest mb-2">OWNER PASSWORD</label>
          <input
            type="password"
            value={pw}
            onChange={e => setPw(e.target.value)}
            autoFocus
            placeholder="Enter owner password"
            className="w-full bg-black/40 border border-jarvis-700/40 rounded-lg px-4 py-3 text-jarvis-200 font-mono text-sm outline-none focus:border-jarvis-400/60 transition-colors placeholder-jarvis-800"
          />

          {error && (
            <p className="mt-3 text-red-400 text-xs font-mono text-center">{error}</p>
          )}

          <button
            type="submit"
            disabled={busy || !pw}
            className="mt-4 w-full py-3 bg-jarvis-500/20 hover:bg-jarvis-500/30 border border-jarvis-400/40 hover:border-jarvis-400/70 text-jarvis-300 font-orbitron text-sm font-bold tracking-widest rounded-lg transition-all disabled:opacity-40"
            style={{ boxShadow: '0 0 20px rgba(0,212,255,0.1)' }}
          >
            {busy ? 'AUTHENTICATING...' : 'INITIATE ACCESS'}
          </button>
        </form>

        <p className="text-center text-jarvis-800 text-xs mt-6 font-mono">
          JARVIS OS v1.0 — DayTrack Command Center
        </p>
      </div>
    </div>
  );
}
