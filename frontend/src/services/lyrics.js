// The lyric lines a creator types for a song, plus optional tap-synced
// timings. Stored per song on this device. The app never fetches or
// generates lyrics — the creator supplies the few lines they show.

const KEY = 'reel_lyrics';

function readAll() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}

function norm(song) {
  return String(song || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// { text: "line\nline", lines: [...], songStart: secs, times: [start…, end] | null }
export function getLyrics(song) {
  const rec = readAll()[norm(song)];
  if (!rec) return null;
  const lines = String(rec.text || '').split('\n').map(l => l.trim()).filter(Boolean);
  const times = Array.isArray(rec.times) && rec.times.length === lines.length + 1 ? rec.times : null;
  return { ...rec, lines, times };
}

export function saveLyrics(song, patch) {
  const all = readAll();
  const k = norm(song);
  all[k] = { ...(all[k] || {}), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch {}
  return getLyrics(song);
}
