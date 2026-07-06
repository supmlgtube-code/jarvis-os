import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Star, Trash2, CheckCheck, RefreshCw, ExternalLink } from 'lucide-react';
import { fetchReviews, markReviewRead, markAllReviewsRead, deleteReview } from '../api/api';

type Review = {
  id: string; name: string; email: string; rating: number;
  message: string; app_name: string; is_read: boolean; created_at: string;
};

function StarRow({ rating }: { rating: number }) {
  return (
    <div className="flex gap-0.5">
      {[1,2,3,4,5].map(i => (
        <Star key={i} className={`w-3 h-3 ${i <= rating ? 'fill-yellow-400 text-yellow-400' : 'text-jarvis-800'}`} />
      ))}
    </div>
  );
}

export default function ReviewsPage() {
  const [reviews, setReviews]     = useState<Review[]>([]);
  const [total, setTotal]         = useState(0);
  const [unread, setUnread]       = useState(0);
  const [loading, setLoading]     = useState(true);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [error, setError]         = useState('');

  async function load(unreadOnlyVal = unreadOnly) {
    setLoading(true);
    try {
      const d = await fetchReviews({ unread_only: unreadOnlyVal, limit: 100 });
      setReviews(d.reviews);
      setTotal(d.total);
      setUnread(d.unread);
    } catch {
      setError('Failed to load reviews.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleMarkRead(id: string) {
    await markReviewRead(id);
    setReviews(prev => prev.map(r => r.id === id ? { ...r, is_read: true } : r));
    setUnread(p => Math.max(0, p - 1));
  }

  async function handleMarkAll() {
    await markAllReviewsRead();
    setReviews(prev => prev.map(r => ({ ...r, is_read: true })));
    setUnread(0);
  }

  async function handleDelete(id: string) {
    if (!confirm('Delete this review?')) return;
    await deleteReview(id);
    setReviews(prev => prev.filter(r => r.id !== id));
    setTotal(p => p - 1);
  }

  function toggleFilter() {
    const next = !unreadOnly;
    setUnreadOnly(next);
    load(next);
  }

  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
    : '–';

  return (
    <div className="min-h-screen hud-grid">
      <header className="flex items-center justify-between px-4 py-3 border-b border-jarvis-800/30">
        <div className="flex items-center gap-3">
          <Link to="/" className="text-jarvis-600 hover:text-jarvis-400 transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <span className="font-orbitron text-jarvis-400 text-sm font-bold tracking-widest">REVIEWS</span>
          {unread > 0 && (
            <span className="text-[9px] font-mono text-yellow-400 border border-yellow-400/30 px-1.5 py-0.5 rounded">
              {unread} UNREAD
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <a
            href="/review"
            target="_blank"
            rel="noopener"
            className="flex items-center gap-1 text-[10px] text-jarvis-600 hover:text-jarvis-400 font-mono transition-colors"
          >
            <ExternalLink className="w-3 h-3" /> PUBLIC LINK
          </a>
          {unread > 0 && (
            <button
              onClick={handleMarkAll}
              className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] text-jarvis-500 hover:text-jarvis-300 font-mono border border-jarvis-700/30 hover:border-jarvis-600/50 rounded transition-all"
            >
              <CheckCheck className="w-3 h-3" /> MARK ALL READ
            </button>
          )}
          <button onClick={() => load()} className="text-jarvis-600 hover:text-jarvis-400 transition-colors">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      <div className="p-4 max-w-4xl mx-auto">
        {/* Stats bar */}
        <div className="flex items-center gap-6 mb-4 px-1">
          <div className="text-center">
            <p className="font-orbitron text-xl font-bold text-jarvis-300">{total}</p>
            <p className="text-[9px] text-jarvis-600 font-mono">TOTAL</p>
          </div>
          <div className="text-center">
            <p className="font-orbitron text-xl font-bold text-yellow-400">{avgRating}</p>
            <p className="text-[9px] text-jarvis-600 font-mono">AVG RATING</p>
          </div>
          <div className="text-center">
            <p className="font-orbitron text-xl font-bold text-jarvis-400">{unread}</p>
            <p className="text-[9px] text-jarvis-600 font-mono">UNREAD</p>
          </div>
          {/* Filter toggle */}
          <button
            onClick={toggleFilter}
            className={`ml-auto text-[10px] font-mono px-3 py-1 border rounded transition-all ${
              unreadOnly
                ? 'border-jarvis-400/50 text-jarvis-300 bg-jarvis-900/30'
                : 'border-jarvis-800/40 text-jarvis-600 hover:border-jarvis-600/40 hover:text-jarvis-400'
            }`}
          >
            {unreadOnly ? 'SHOWING UNREAD' : 'SHOW ALL'}
          </button>
        </div>

        {error && <p className="text-red-400 font-mono text-sm mb-4">{error}</p>}

        {loading && !reviews.length && (
          <div className="flex items-center justify-center py-16">
            <p className="text-jarvis-600 font-mono text-sm animate-pulse">LOADING REVIEWS...</p>
          </div>
        )}

        {!loading && reviews.length === 0 && (
          <div className="hud-panel rounded-xl p-10 text-center">
            <Star className="w-10 h-10 text-jarvis-800 mx-auto mb-3" />
            <p className="text-jarvis-600 font-mono text-sm">No reviews yet.</p>
            <p className="text-jarvis-700 font-mono text-xs mt-1">Share the review link with DayTrack users.</p>
          </div>
        )}

        <div className="space-y-2">
          {reviews.map(r => (
            <div
              key={r.id}
              className={`hud-panel rounded-xl p-4 transition-all ${!r.is_read ? 'border-jarvis-400/30' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1.5">
                    <StarRow rating={r.rating} />
                    {!r.is_read && (
                      <span className="text-[8px] font-mono text-jarvis-400 bg-jarvis-900/50 border border-jarvis-400/30 px-1.5 py-0.5 rounded">NEW</span>
                    )}
                    <span className="text-[9px] text-jarvis-700 font-mono ml-auto">
                      {new Date(r.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>
                  <p className="text-sm text-jarvis-200 font-mono leading-relaxed mb-2">"{r.message}"</p>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-jarvis-400 font-mono font-bold">{r.name}</span>
                    {r.email && <span className="text-[9px] text-jarvis-600 font-mono">{r.email}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1 flex-shrink-0">
                  {!r.is_read && (
                    <button
                      onClick={() => handleMarkRead(r.id)}
                      className="p-1.5 text-jarvis-600 hover:text-jarvis-400 hover:bg-jarvis-900/30 rounded transition-all"
                      title="Mark as read"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(r.id)}
                    className="p-1.5 text-red-500/40 hover:text-red-400 hover:bg-red-900/20 rounded transition-all"
                    title="Delete review"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
