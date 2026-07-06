import axios from 'axios';

const BASE = '/api/v1';

let ownerToken: string | null = localStorage.getItem('jarvis_owner_token');

export function setOwnerToken(t: string | null) {
  ownerToken = t;
  if (t) localStorage.setItem('jarvis_owner_token', t);
  else    localStorage.removeItem('jarvis_owner_token');
}

export function getOwnerToken() { return ownerToken; }

function authHeaders() {
  return ownerToken ? { Authorization: `Bearer ${ownerToken}` } : {};
}

// ─── Auth ─────────────────────────────────────────────────────────────────────
export async function ownerLogin(password: string) {
  const res = await axios.post(`${BASE}/admin/login`, { password });
  return res.data as { token: string };
}

// ─── Analytics ────────────────────────────────────────────────────────────────
export async function fetchAnalytics() {
  const res = await axios.get(`${BASE}/admin/analytics`, { headers: authHeaders() });
  return res.data as {
    stats: {
      total_users: number;
      new_today: number;
      new_this_week: number;
      new_this_month: number;
      active_subscribers: number;
      trialing: number;
      canceled: number;
      past_due: number;
      estimated_monthly_revenue: string;
    };
    recentUsers: Array<{ id: string; email: string; display_name: string; subscription_status: string; created_at: string }>;
    unreadReviews: number;
    avgRating: string;
    totalReviews: number;
  };
}

// ─── Admin AI chat (streaming) ─────────────────────────────────────────────────
export async function* adminChatStream(message: string): AsyncGenerator<string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (ownerToken) headers['Authorization'] = `Bearer ${ownerToken}`;

  const res = await fetch(`${BASE}/admin/chat`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ message }),
  });

  if (!res.ok || !res.body) throw new Error('Chat request failed');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split('\n');
    buf = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const payload = line.slice(6);
      if (payload === '[DONE]') return;
      try {
        const { text } = JSON.parse(payload);
        if (text) yield text;
      } catch {}
    }
  }
}

// ─── Email ────────────────────────────────────────────────────────────────────
export async function sendEmail(to: string, subject: string, body: string) {
  const res = await axios.post(`${BASE}/admin/email`, { to, subject, body }, { headers: authHeaders() });
  return res.data as { ok: boolean; message: string };
}

// ─── Reviews ─────────────────────────────────────────────────────────────────
export async function fetchReviews(params?: { unread_only?: boolean; limit?: number; offset?: number }) {
  const res = await axios.get(`${BASE}/reviews`, { headers: authHeaders(), params });
  return res.data as {
    reviews: Array<{ id: string; name: string; email: string; rating: number; message: string; app_name: string; is_read: boolean; created_at: string }>;
    total: number;
    unread: number;
  };
}

export async function markReviewRead(id: string) {
  await axios.patch(`${BASE}/reviews/${id}/read`, {}, { headers: authHeaders() });
}

export async function markAllReviewsRead() {
  await axios.patch(`${BASE}/reviews/mark-all-read`, {}, { headers: authHeaders() });
}

export async function deleteReview(id: string) {
  await axios.delete(`${BASE}/reviews/${id}`, { headers: authHeaders() });
}

// ─── Public: submit review ────────────────────────────────────────────────────
export async function submitReview(data: { name: string; email?: string; rating: number; message: string }) {
  const res = await axios.post(`${BASE}/reviews`, data);
  return res.data as { ok: boolean; id: string };
}
