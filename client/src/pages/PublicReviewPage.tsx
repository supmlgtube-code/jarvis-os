import { useState } from 'react';
import { Star, CheckCircle } from 'lucide-react';
import { submitReview } from '../api/api';

export default function PublicReviewPage() {
  const [name, setName]       = useState('');
  const [email, setEmail]     = useState('');
  const [rating, setRating]   = useState(0);
  const [hover, setHover]     = useState(0);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone]       = useState(false);
  const [error, setError]     = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating === 0) { setError('Please select a star rating'); return; }
    if (!message.trim()) { setError('Please write a message'); return; }
    setError('');
    setLoading(true);
    try {
      await submitReview({ name: name.trim(), email: email.trim() || undefined, rating, message: message.trim() });
      setDone(true);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="min-h-screen flex items-center justify-center hud-grid px-4">
        <div className="text-center max-w-sm">
          <CheckCircle className="w-16 h-16 text-jarvis-400 mx-auto mb-4" style={{ filter: 'drop-shadow(0 0 16px rgba(0,212,255,0.5))' }} />
          <h2 className="font-orbitron text-2xl font-bold text-jarvis-300 mb-2">Review Submitted</h2>
          <p className="text-jarvis-600 font-mono text-sm">
            Thank you, {name}! Your feedback helps make DayTrack better.
          </p>
          <div className="mt-4 flex justify-center gap-1">
            {[1,2,3,4,5].map(i => (
              <Star key={i} className={`w-5 h-5 ${i <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-jarvis-800'}`} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center hud-grid px-4 py-10">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-full border-2 border-jarvis-400/40 flex items-center justify-center mx-auto mb-4"
               style={{ boxShadow: '0 0 30px rgba(0,212,255,0.2)' }}>
            <Star className="w-7 h-7 text-jarvis-400" />
          </div>
          <h1 className="font-orbitron text-2xl font-bold text-jarvis-300 tracking-wide">Leave a Review</h1>
          <p className="text-jarvis-600 text-sm font-mono mt-2">
            Share your experience with DayTrack. Your feedback shapes the future of the app.
          </p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="hud-panel rounded-2xl p-6 space-y-4">
          {/* Star rating */}
          <div>
            <label className="text-[10px] text-jarvis-600 font-mono tracking-widest block mb-2">YOUR RATING</label>
            <div className="flex gap-2">
              {[1,2,3,4,5].map(i => (
                <button
                  key={i}
                  type="button"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(0)}
                  onClick={() => setRating(i)}
                  className="transition-transform hover:scale-110"
                >
                  <Star
                    className={`w-8 h-8 transition-colors ${
                      i <= (hover || rating)
                        ? 'fill-yellow-400 text-yellow-400'
                        : 'text-jarvis-800 hover:text-jarvis-600'
                    }`}
                  />
                </button>
              ))}
            </div>
            {rating > 0 && (
              <p className="text-[10px] text-jarvis-500 font-mono mt-1">
                {['', 'Poor', 'Fair', 'Good', 'Great', 'Excellent'][rating]}
              </p>
            )}
          </div>

          {/* Name */}
          <div>
            <label className="text-[10px] text-jarvis-600 font-mono tracking-widest block mb-1.5">YOUR NAME *</label>
            <input
              type="text"
              required
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Jane Smith"
              className="w-full bg-black/40 border border-jarvis-700/40 rounded-lg px-4 py-2.5 text-jarvis-200 font-mono text-sm outline-none focus:border-jarvis-400/60 transition-colors placeholder-jarvis-800"
            />
          </div>

          {/* Email (optional) */}
          <div>
            <label className="text-[10px] text-jarvis-600 font-mono tracking-widest block mb-1.5">EMAIL <span className="text-jarvis-800">(OPTIONAL)</span></label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-black/40 border border-jarvis-700/40 rounded-lg px-4 py-2.5 text-jarvis-200 font-mono text-sm outline-none focus:border-jarvis-400/60 transition-colors placeholder-jarvis-800"
            />
          </div>

          {/* Message */}
          <div>
            <label className="text-[10px] text-jarvis-600 font-mono tracking-widest block mb-1.5">YOUR REVIEW *</label>
            <textarea
              required
              value={message}
              onChange={e => setMessage(e.target.value)}
              rows={4}
              placeholder="Tell us what you think about DayTrack..."
              className="w-full bg-black/40 border border-jarvis-700/40 rounded-lg px-4 py-2.5 text-jarvis-200 font-mono text-sm outline-none focus:border-jarvis-400/60 transition-colors placeholder-jarvis-800 resize-none"
            />
          </div>

          {error && <p className="text-red-400 text-xs font-mono">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-jarvis-500/20 hover:bg-jarvis-500/30 border border-jarvis-400/40 hover:border-jarvis-400/70 text-jarvis-300 font-orbitron text-sm font-bold tracking-widest rounded-xl transition-all disabled:opacity-40"
            style={{ boxShadow: '0 0 20px rgba(0,212,255,0.08)' }}
          >
            {loading ? 'SUBMITTING...' : 'SUBMIT REVIEW'}
          </button>
        </form>

        <p className="text-center text-jarvis-800 text-[10px] font-mono mt-4">
          Reviews are read personally by the DayTrack team
        </p>
      </div>
    </div>
  );
}
