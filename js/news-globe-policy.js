// Public-source policy, not a feed availability assertion. No network on import.
export const NEWS_FEED_LIMIT = 20;
// rss2json Free documents a six-hour source-cache update, not real-time RSS.
export const NEWS_POLL_INTERVAL = 6 * 3600_000;
// Explicitly reviewed correction only: never blindly upgrade every HTTP host.
export function reviewedFeedUrl(raw) {
  return raw === 'http://feeds.bbci.co.uk/news/world/rss.xml'
    ? 'https://feeds.bbci.co.uk/news/world/rss.xml' : raw;
}
export function publicationTime(raw, now = Date.now()) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  // The service's documented SQL-shaped date lacks a timezone. Keep the raw
  // value in the UI instead of assuming UTC/local time or relabeling it "now".
  if (!/(?:Z|[+-]\d{2}:?\d{2}|GMT|UTC)\s*$/i.test(raw)) return null;
  const value = Date.parse(raw);
  return Number.isFinite(value) && value > 0 && value <= now + 5 * 60_000 ? value : null;
}
// Cache restore must not give an unknown-time article a fresh 24-hour pin.
// Publication time remains unknown in the UI; receipt is an explicit fallback
// for location display age only, never a substitute publisher timestamp.
export function articleLocationFresh(article, now = Date.now()) {
  const basis = Number.isFinite(article?.ts) ? article.ts : article?.receivedAt;
  return Number.isFinite(now) && Number.isFinite(basis) && basis > 0
    && basis <= now + 5 * 60_000 && now - basis < 24 * 3600_000;
}
export function displayPublication(ts, raw = '') {
  if (Number.isFinite(ts) && ts > 0) return new Date(ts).toLocaleString();
  return raw ? String(raw).slice(0, 100) + ' (timezone/time unverified)' : 'Publication time unknown';
}
export function restorePollingPolicy(value, validateUrl) {
  const next = new Map();
  if (value?.version !== 1) return { next, holdUntil: 0 };
  const validTime = time => Number.isFinite(time) && time >= 0 && time < 8640000000000000;
  if (Array.isArray(value.next)) for (const entry of value.next.slice(0, 128)) {
    if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== 'string' || !validTime(entry[1])) continue;
    const safe = validateUrl(entry[0]);
    if (safe) next.set(safe, entry[1]);
  }
  return { next, holdUntil: validTime(value.holdUntil) ? value.holdUntil : 0 };
}
