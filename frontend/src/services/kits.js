// Content pipeline — saved kits, production status, and posting streak.
// Everything lives in localStorage; there is no backend.

import { callAI } from './api.js';

const KEY = 'reel_kits';

export const STATUS = { TODO: 'todo', MADE: 'made', POSTED: 'posted' };

function read() {
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
function write(list) {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {}
  return list;
}

export function getKits() {
  return read().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export function saveKit({ trend, kit }) {
  const list = read();
  const record = {
    id: `k_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
    status: STATUS.TODO,
    postedAt: null,
    song: trend?.song || kit?.mood || 'Untitled',
    creators: trend?.creators || 1,
    totalViews: trend?.totalViews || 0,
    kit,
  };
  write([record, ...list]);
  return record;
}

export function getKit(id) {
  return read().find(k => k.id === id) || null;
}

export function isSaved(song) {
  return read().some(k => k.song === song);
}

export function updateKit(id, patch) {
  const list = read().map(k => (k.id === id ? { ...k, ...patch } : k));
  return write(list);
}

export function setStatus(id, status) {
  return updateKit(id, {
    status,
    postedAt: status === STATUS.POSTED ? Date.now() : null,
  });
}

export function deleteKit(id) {
  return write(read().filter(k => k.id !== id));
}

// ── results logging ─────────────────────────────────────────────────────────
export function logResults(id, { views, saves }) {
  return updateKit(id, {
    results: {
      views: Number(views) || 0,
      saves: Number(saves) || 0,
      loggedAt: Date.now(),
    },
  });
}

// ── mood vocabulary ─────────────────────────────────────────────────────────
// The AI names moods freely ("Heartbreak", "romantic"…). Fold synonyms into a
// few lanes so results for the same feeling are counted together.
const MOOD_ALIASES = {
  sad: ['sad', 'heartbreak', 'breakup', 'pain', 'emotional', 'lonely', 'nostalgic', 'nostalgia', 'melancholy', 'dard', 'bewafa', 'judai', 'yaad'],
  love: ['love', 'romantic', 'romance', 'pyaar', 'pyar', 'ishq', 'mohabbat', 'couple'],
  attitude: ['attitude', 'swag', 'gangster', 'boss', 'savage', 'confidence', 'confident', 'motivational', 'motivation'],
  devotional: ['devotional', 'spiritual', 'waheguru', 'gurbani', 'shabad', 'bhakti', 'religious'],
  funny: ['funny', 'comedy', 'meme', 'humour', 'humor'],
};

export function normalizeMood(raw) {
  const m = String(raw || '').toLowerCase().trim();
  if (!m) return 'unknown';
  for (const [lane, words] of Object.entries(MOOD_ALIASES)) {
    if (words.some(w => m === w || m.includes(w))) return lane;
  }
  return m.split(/\s+/)[0];
}

// Best guess at a trend's mood from its song name + video titles, before any
// kit is written. Returns null when the titles give no clue.
const TITLE_HINTS = {
  sad: [...MOOD_ALIASES.sad, 'broken', 'alone', 'dukh', 'ਦੁੱਖ', 'ਯਾਦ', 'ਦਰਦ', 'cry', 'tears'],
  love: [...MOOD_ALIASES.love, 'ਪਿਆਰ', 'ਇਸ਼ਕ', 'jaan', 'sajna', 'mahi'],
  attitude: [...MOOD_ALIASES.attitude, 'att', 'jatt', 'ਜੱਟ'],
  devotional: [...MOOD_ALIASES.devotional, 'ਵਾਹਿਗੁਰੂ', 'baba', 'mata'],
  funny: MOOD_ALIASES.funny,
};

export const MOOD_LANES = Object.keys(MOOD_ALIASES);

export function guessMoodFromText(text) {
  const words = String(text || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  let best = null, bestHits = 0;
  for (const [lane, hints] of Object.entries(TITLE_HINTS)) {
    // Exact word, or a hashtag-style compound like "sadstatus" / "lovestatus".
    // Exact words count double so "#cat lovers" doesn't outvote "#funny".
    const hits = hints.reduce((n, h) =>
      n + (words.includes(h) ? 2 : words.some(w => h.length >= 3 && w.length > h.length && w.startsWith(h)) ? 1 : 0), 0);
    if (hits > bestHits) { best = lane; bestHits = hits; }
  }
  return best;
}

export function guessTrendMood(trend) {
  return guessMoodFromText([trend?.song, ...(trend?.videos || []).map(v => v.title)].join(' '));
}

// ── YouTube videos counted toward mood picks ────────────────────────────────
// Kept apart from kits so they don't show up as to-do items or touch the
// posting streak; getInsights() merges both.
const YT_KEY = 'reel_yt_results';

function readYt() {
  try { return JSON.parse(localStorage.getItem(YT_KEY) || '[]'); } catch { return []; }
}
function writeYt(list) {
  try { localStorage.setItem(YT_KEY, JSON.stringify(list)); } catch {}
  return list;
}

export function getCountedVideos() {
  return Object.fromEntries(readYt().map(r => [r.ytId, r]));
}

export function countYouTubeVideo(v, mood) {
  const rec = {
    ytId: v.id,
    song: v.title,
    kit: { mood: normalizeMood(mood) },
    results: { views: v.views || 0, saves: 0, likes: v.likes || 0, loggedAt: Date.now() },
  };
  return writeYt([rec, ...readYt().filter(r => r.ytId !== v.id)]);
}

export function uncountYouTubeVideo(ytId) {
  return writeYt(readYt().filter(r => r.ytId !== ytId));
}

// Views keep growing after a video is counted — refresh them from a fresh
// channel load so mood picks use current numbers.
export function refreshCountedVideos(videos) {
  const byId = new Map(videos.map(v => [v.id, v]));
  return writeYt(readYt().map(r => {
    const v = byId.get(r.ytId);
    return v ? { ...r, song: v.title, results: { ...r.results, views: v.views || 0, likes: v.likes || 0, loggedAt: Date.now() } } : r;
  }));
}

// What is actually working for THIS creator — grouped by the kit's mood.
// Needs a few logged posts before it says anything, so it doesn't draw
// confident conclusions from one lucky reel.
export function getInsights() {
  const logged = [...read(), ...readYt()].filter(k => k.results?.loggedAt && k.results.views > 0);
  if (logged.length < 3) {
    return { ready: false, need: 3 - logged.length, logged: logged.length };
  }

  const byMood = new Map();
  for (const k of logged) {
    const mood = normalizeMood(k.kit?.mood);
    if (!byMood.has(mood)) byMood.set(mood, []);
    byMood.get(mood).push(k);
  }

  const groups = [...byMood.entries()]
    .map(([mood, items]) => ({
      mood,
      count: items.length,
      avgViews: Math.round(items.reduce((s, k) => s + k.results.views, 0) / items.length),
      avgSaves: Math.round(items.reduce((s, k) => s + k.results.saves, 0) / items.length),
    }))
    .sort((a, b) => b.avgViews - a.avgViews);

  const allViews = logged.map(k => k.results.views).sort((a, b) => a - b);
  const mid = Math.floor(allViews.length / 2);
  const medianViews = allViews.length % 2 ? allViews[mid] : Math.round((allViews[mid - 1] + allViews[mid]) / 2);

  const best = [...logged].sort((a, b) => b.results.views - a.results.views)[0];

  return {
    ready: true,
    logged: logged.length,
    groups,
    medianViews,
    best,
    // Only call a mood a winner when there is more than one to compare and
    // the gap is real, not noise.
    verdict: groups.length > 1 && groups[0].avgViews >= groups[groups.length - 1].avgViews * 1.5
      ? {
          mood: groups[0].mood,
          weakest: groups[groups.length - 1].mood,
          lift: groups[0].avgViews / Math.max(1, groups[groups.length - 1].avgViews),
        }
      : null,
  };
}

// The personalisation the Producer acts on. Only exists once getInsights has
// a real verdict, so picks never shift on thin or noisy data.
export function getMoodPreference() {
  const ins = getInsights();
  if (!ins.ready || !ins.verdict) return null;
  const { mood, weakest, lift } = ins.verdict;
  const top = ins.groups[0];
  const low = ins.groups[ins.groups.length - 1];
  return {
    best: mood,
    weak: weakest,
    lift: Math.round(lift * 10) / 10,
    bestAvg: top.avgViews,
    weakAvg: low.avgViews,
    logged: ins.logged,
  };
}

// Reorder trends so ones in the creator's best mood move up two places and
// ones in their weakest mood move down two. Trend strength still matters —
// a huge wave in a weaker mood isn't buried under a tiny one.
export function rankTrendsForMe(trends, pref = getMoodPreference()) {
  const tagged = trends.map((t, i) => {
    const mood = guessTrendMood(t);
    const fit = !pref || !mood ? null : mood === pref.best ? 'best' : mood === pref.weak ? 'weak' : null;
    return { ...t, guessedMood: mood, fit, _score: i + (fit === 'best' ? -2.5 : fit === 'weak' ? 2.5 : 0), _i: i };
  });
  return tagged
    .sort((a, b) => a._score - b._score || a._i - b._i)
    .map(({ _score, _i, ...t }) => t);
}

function preferenceNote(pref) {
  if (!pref) return '';
  return `What works for THIS creator (from their own logged reels): "${pref.best}" posts average ${pref.bestAvg.toLocaleString()} views, ${pref.lift}x their "${pref.weak}" posts (${pref.weakAvg.toLocaleString()}).
If this song honestly fits the "${pref.best}" lane, lean into it fully. If it doesn't, stay true to the song's real mood — never force a mood the song doesn't have — but pick the angle closest to what this audience responds to.`;
}

// ── streak ──────────────────────────────────────────────────────────────────
function dayKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function getStats() {
  const list = read();
  const posted = list.filter(k => k.status === STATUS.POSTED && k.postedAt);
  const days = new Set(posted.map(k => dayKey(k.postedAt)));

  // Count back from today; allow the streak to survive until tomorrow so a
  // day isn't "lost" until it actually ends.
  let streak = 0;
  const cursor = new Date();
  if (!days.has(dayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(dayKey(cursor.getTime()))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    total: list.length,
    todo: list.filter(k => k.status === STATUS.TODO).length,
    made: list.filter(k => k.status === STATUS.MADE).length,
    posted: posted.length,
    streak,
    postedToday: days.has(dayKey(Date.now())),
  };
}

// ── AI kit generation (shared by single + batch) ────────────────────────────
const KIT_SYSTEM = `You write viral Punjabi song-status video kits. You specialise in micro-moment specificity — the tiny exact behaviours that make someone stop scrolling and think "this is literally me." You know "ਤੇਰੀ ਯਾਦ" gets ignored but "'ਕਿਵੇਂ ਹੋ?' — 14 ਵਾਰ type ਕੀਤਾ, 14 ਵਾਰ delete" gets screenshotted and shared. BANNED phrases: ਤੇਰੀ ਯਾਦ, dil toot gaya, missing you, yaad aa raha, ਦਿਲ ਟੁੱਟਿਆ, broken heart, tenu bhulna.
On-screen lines are the viewer's own story told over the song — NEVER mention the song, its title, the singer, the beat, the tune or "this song" in them. Do not quote or paraphrase the song's lyrics.
Respond with valid JSON only — no markdown, no code fences.`;

function kitPrompt(trend, variantNote = '', pref = getMoodPreference()) {
  const sample = (trend.videos || []).map(v => v.title).join(' | ');
  const context = trend.source === 'manual'
    ? `A song is trending on Instagram Reels RIGHT NOW (the creator spotted it): "${trend.song}". Use what you know about this song; if you don't know it, infer its mood from the name and keep lines universal.`
    : trend.source === 'chart'
      ? `A brand-new Punjabi release is climbing YouTube's India music chart (${(trend.totalViews || 0).toLocaleString()} views so far) — status creators haven't caught it yet, so my version can be one of the first.
Song (from the official video title): "${trend.song}"`
      : `A song is trending on YouTube Shorts RIGHT NOW: ${trend.creators} different creators remade it this week for ${(trend.totalViews || 0).toLocaleString()} combined views.
Song (from the top video title): "${trend.song}"`;
  return `${context}
${sample ? `Sample titles: ${sample}` : ''}
${variantNote}
${preferenceNote(pref)}

Create my own version's complete kit. Return ONLY this JSON:
{
  "mood": "one word — the emotional lane of this song (sad/love/funny/attitude/devotional)",
  "angle": "one sentence: the specific emotional angle my version should take to stand out from other versions",
  "overlays": [
    {"pa": "on-screen line in Gurmukhi (mixing English words like type/delete/last seen is good)", "translit": "roman transliteration"}
  ],
  "footage": ["4 varied Pexels search terms, 3-5 words each, matching the mood — NO rain on window"],
  "firstFrame": "exactly what the first 1 second must show to stop the scroll",
  "ytTitles": ["3 title options: Song || descriptor || WhatsApp Status keyword, ending #Shorts, under 90 chars"],
  "description": "2-3 line YouTube description with searchable status phrases",
  "hashtags": ["7 hashtags starting with #, include #Shorts and #whatsappstatus"],
  "igCaption": "short emotional Instagram caption in Punjabi + 8-10 hashtags on a new line"
}
Give exactly 6 overlays. They must tell one story in sequence, and the last one must loop back to the first.`;
}

export async function generateKit(trend, variantNote = '') {
  const out = await callAI(KIT_SYSTEM, kitPrompt(trend, variantNote), 2000);
  const m = out.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('AI returned an unexpected format — tap retry.');
  return JSON.parse(m[0]);
}

// Distinct angles so a batch doesn't produce six near-identical kits.
const VARIANTS = [
  'Make this version about the exact moment you realised it was over.',
  'Make this version about pretending to be fine in front of everyone else.',
  'Make this version about a small object or place that still holds the memory.',
  'Make this version about the phone — messages, last seen, photos, blocking.',
  'Make this version about time passing and the habit that never left.',
  'Make this version about seeing them happy without you.',
];

export async function generateBatch(trend, count, onProgress) {
  const results = [];
  for (let i = 0; i < count; i++) {
    try {
      const kit = await generateKit(trend, VARIANTS[i % VARIANTS.length]);
      const rec = saveKit({ trend, kit });
      results.push(rec);
    } catch {
      // Skip a failed variant rather than aborting the whole batch.
    }
    onProgress?.(i + 1, count);
  }
  return results;
}
