import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Users, TrendingUp, DollarSign, Star, Clock, RefreshCw } from 'lucide-react';
import { fetchAnalytics } from '../api/api';

type Analytics = Awaited<ReturnType<typeof fetchAnalytics>>;

function StatCard({ label, value, sub, color = 'jarvis', icon: Icon }: {
  label: string; value: string | number; sub?: string; color?: string; icon: any;
}) {
  return (
    <div className="hud-panel rounded-xl p-4 corner-tl">
      <div className="flex items-start justify-between mb-3">
        <span className="text-[9px] font-mono tracking-widest text-jarvis-600">{label}</span>
        <Icon className="w-4 h-4 text-jarvis-600" />
      </div>
      <div className="text-2xl font-orbitron font-bold text-jarvis-300 glow-text">{value}</div>
      {sub && <p className="text-[10px] text-jarvis-600 font-mono mt-1">{sub}</p>}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    active:   'text-green-400 border-green-400/30 bg-green-900/10',
    trialing: 'text-yellow-400 border-yellow-400/30 bg-yellow-900/10',
    canceled: 'text-red-400/70 border-red-400/20 bg-red-900/10',
    past_due: 'text-orange-400 border-orange-400/30 bg-orange-900/10',
  };
  return (
    <span className={`text-[9px] font-mono border px-1.5 py-0.5 rounded ${colors[status] ?? 'text-jarvis-600 border-jarvis-700/30'}`}>
      {status.toUpperCase()}
    </span>
  );
}

export default function AnalyticsPage() {
  const [data, setData]       = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');
  const [lastRefresh, setLastRefresh] = useState(new Date());

  async function load() {
    setLoading(true);
    try {
      const d = await fetchAnalytics();
      setData(d);
      setLastRefresh(new Date());
    } catch {
      setError('Failed to load analytics. Check server connection.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  // Auto-refresh every 30s
  useEffect(() => {
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, []);

  const s = data?.stats;

  return (
    <div className="min-h-screen hud-grid">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-jarvis-800/30">
        <div className="flex items-center gap-3">
          <Link to="/" className="text-jarvis-600 hover:text-jarvis-400 transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <span className="font-orbitron text-jarvis-400 text-sm font-bold tracking-widest">ANALYTICS</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[9px] text-jarvis-700 font-mono">
            REFRESHED {lastRefresh.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
          <button onClick={load} className="text-jarvis-600 hover:text-jarvis-400 transition-colors">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </header>

      <div className="p-4 max-w-6xl mx-auto">
        {error && <p className="text-red-400 font-mono text-sm mb-4">{error}</p>}

        {loading && !data && (
          <div className="flex items-center justify-center py-20">
            <div className="text-jarvis-400 font-mono text-sm animate-pulse">LOADING ANALYTICS...</div>
          </div>
        )}

        {data && (
          <>
            {/* Main stats grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              <StatCard icon={Users}      label="TOTAL USERS"     value={s!.total_users}
                sub={`+${s!.new_today} today · +${s!.new_this_week} this week`} />
              <StatCard icon={TrendingUp} label="ACTIVE SUBS"     value={s!.active_subscribers}
                sub={`${s!.trialing} trialing · ${s!.canceled} canceled`} />
              <StatCard icon={DollarSign} label="MONTHLY REVENUE" value={`$${s!.estimated_monthly_revenue}`}
                sub={`${s!.active_subscribers} × $9.99/mo`} />
              <StatCard icon={Star}       label="REVIEWS"         value={data.totalReviews}
                sub={`${data.avgRating}/5 avg · ${data.unreadReviews} unread`} />
            </div>

            {/* Secondary stats */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              <div className="hud-panel rounded-xl p-4">
                <p className="text-[9px] text-jarvis-600 font-mono tracking-widest mb-2">NEW USERS</p>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-jarvis-600">Today</span>
                    <span className="text-jarvis-300">{s!.new_today}</span>
                  </div>
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-jarvis-600">This week</span>
                    <span className="text-jarvis-300">{s!.new_this_week}</span>
                  </div>
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-jarvis-600">This month</span>
                    <span className="text-jarvis-300">{s!.new_this_month}</span>
                  </div>
                </div>
              </div>

              <div className="hud-panel rounded-xl p-4">
                <p className="text-[9px] text-jarvis-600 font-mono tracking-widest mb-2">SUBSCRIPTIONS</p>
                <div className="space-y-1.5">
                  {[
                    { label: 'Active',   value: s!.active_subscribers, bar: 'bg-green-500/40' },
                    { label: 'Trialing', value: s!.trialing,            bar: 'bg-yellow-500/40' },
                    { label: 'Canceled', value: s!.canceled,            bar: 'bg-red-500/30' },
                    { label: 'Past Due', value: s!.past_due,            bar: 'bg-orange-500/40' },
                  ].map(row => (
                    <div key={row.label}>
                      <div className="flex justify-between text-[10px] font-mono mb-0.5">
                        <span className="text-jarvis-600">{row.label}</span>
                        <span className="text-jarvis-400">{row.value}</span>
                      </div>
                      <div className="h-1 bg-jarvis-900/50 rounded-full overflow-hidden">
                        <div className={`h-full ${row.bar} rounded-full`}
                          style={{ width: `${s!.total_users ? (row.value / s!.total_users) * 100 : 0}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="hud-panel rounded-xl p-4">
                <p className="text-[9px] text-jarvis-600 font-mono tracking-widest mb-2">REVENUE PROJECTION</p>
                <div className="space-y-1.5">
                  {[
                    { label: 'Monthly',  value: `$${s!.estimated_monthly_revenue}` },
                    { label: 'Quarterly', value: `$${(parseFloat(s!.estimated_monthly_revenue) * 3).toFixed(2)}` },
                    { label: 'Annual',   value: `$${(parseFloat(s!.estimated_monthly_revenue) * 12).toFixed(2)}` },
                  ].map(row => (
                    <div key={row.label} className="flex justify-between text-xs font-mono">
                      <span className="text-jarvis-600">{row.label}</span>
                      <span className="text-green-400">{row.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Recent users */}
            <div className="hud-panel rounded-xl p-4">
              <p className="text-[9px] text-jarvis-600 font-mono tracking-widest mb-3 flex items-center gap-2">
                <Clock className="w-3 h-3" /> RECENT SIGNUPS
              </p>
              <div className="space-y-2">
                {data.recentUsers.map(u => (
                  <div key={u.id} className="flex items-center justify-between py-1.5 border-b border-jarvis-800/20 last:border-0">
                    <div>
                      <p className="text-xs font-mono text-jarvis-300">{u.display_name || 'Unknown'}</p>
                      <p className="text-[10px] font-mono text-jarvis-600">{u.email}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge status={u.subscription_status} />
                      <span className="text-[9px] text-jarvis-700 font-mono">
                        {new Date(u.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
