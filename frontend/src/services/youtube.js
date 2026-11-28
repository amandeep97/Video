// YouTube Data API v3 — read-only public data with just an API key (no OAuth).
// Unlike Instagram, this can read ANY public channel/video, so competitor
// analysis is possible. Key stored in localStorage like the other keys.
//
// Free quota: 10,000 units/day. search.list = 100 units (~100 searches/day),
// videos.list & playlistItems = 1 unit each. Plenty for solo use.

const BASE = 'https://www.googleapis.com/youtube/v3';
const KEY_KEY = 'yt_key';
const CHAN_KEY = 'yt_channel';

export function getYtKey() { return localStorage.getItem(KEY_KEY) || ''; }
export function saveYtKey(k) { localStorage.setItem(KEY_KEY, (k || '').trim()); }
export function getCachedChannel() {
  try { return JSON.parse(localStorage.getItem(CHAN_KEY) || 'null'); } catch { return null; }
}
export function cacheChannel(c) { try { localStorage.setItem(CHAN_KEY, JSON.stringify(c)); } catch {} }
export function clearYtChannel() { localStorage.removeItem(CHAN_KEY); }

async function yget(path, params, key) {
  const url = new URL(`${BASE}/${path}`);
  Object.entries(params || {}).forEach(([k, v]) => v != null && url.searchParams.set(k, v));
  url.searchParams.set('key', key);
  const res = await fetch(url.toString());
  const data = await res.json().catch(() => ({}));
  if (data.error) throw new Error(data.error.message || `YouTube API error ${res.status}`);
  if (!res.ok) throw new Error(`YouTube API error ${res.status}`);
  return data;
}

// ── duration helpers ────────────────────────────────────────────────────────
export function parseDuration(iso) {
  const m = (iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0);
}

function mapVideo(item) {
  const s = item.statistics || {};
  const dur = parseDuration(item.contentDetails?.duration);
  return {
    id: item.id?.videoId || item.id,
    title: item.snippet?.title || '',
    channel: item.snippet?.channelTitle || '',
    channelId: item.snippet?.channelId || '',
    thumb: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || '',
    publishedAt: item.snippet?.publishedAt || '',
    lang: item.snippet?.defaultAudioLanguage || item.snippet?.defaultLanguage || '',
    tags: item.snippet?.tags || [],
    views: +s.viewCount || 0,
    likes: +s.likeCount || 0,
    comments: +s.commentCount || 0,
    duration: dur,
    isShort: dur > 0 && dur <= 60,
    url: `https://youtube.com/watch?v=${item.id?.videoId || item.id}`,
  };
}

// ── channel resolution (handle / URL / ID / search) ─────────────────────────
function mapChannel(item) {
  const s = item.statistics || {};
  return {
    id: item.id,
    title: item.snippet?.title || '',
    handle: item.snippet?.customUrl || '',
    thumb: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || '',
    subscribers: +s.subscriberCount || 0,
    totalViews: +s.viewCount || 0,
    videoCount: +s.videoCount || 0,
    uploads: item.contentDetails?.relatedPlaylists?.uploads || '',
  };
}

const CHANNEL_FIELDS = 'snippet,statistics,contentDetails';

async function getChannelById(id, key) {
  const data = await yget('channels', { part: CHANNEL_FIELDS, id }, key);
  if (!data.items?.length) throw new Error('Channel not found.');
  return mapChannel(data.items[0]);
}
async function getChannelByHandle(handle, key) {
  const data = await yget('channels', { part: CHANNEL_FIELDS, forHandle: handle.replace(/^@/, '') }, key);
  if (!data.items?.length) throw new Error('Channel not found for that handle.');
  return mapChannel(data.items[0]);
}
async function searchChannel(q, key) {
  const s = await yget('search', { part: 'snippet', q, type: 'channel', maxResults: '1' }, key);
  const cid = s.items?.[0]?.snippet?.channelId || s.items?.[0]?.id?.channelId;
  if (!cid) throw new Error('No channel found for that name.');
  return getChannelById(cid, key);
}

export async function resolveChannel(input, key) {
  let h = (input || '').trim();
  const urlHandle = h.match(/youtube\.com\/(@[\w.\-]+)/i);
  if (urlHandle) h = urlHandle[1];
  const urlId = h.match(/channel\/(UC[\w-]{22})/);
  if (urlId) return getChannelById(urlId[1], key);
  if (/^UC[\w-]{22}$/.test(h)) return getChannelById(h, key);
  if (h.startsWith('@')) return getChannelByHandle(h, key);
  return searchChannel(h, key);
}

// ── recent videos from a channel's uploads playlist ─────────────────────────
export async function fetchChannelVideos(uploadsPlaylistId, key, max = 15) {
  if (!uploadsPlaylistId) return [];
  const pl = await yget('playlistItems', {
    part: 'contentDetails', playlistId: uploadsPlaylistId, maxResults: String(max),
  }, key);
  const ids = (pl.items || []).map(i => i.contentDetails?.videoId).filter(Boolean);
  if (!ids.length) return [];
  const vids = await yget('videos', { part: 'snippet,statistics,contentDetails', id: ids.join(',') }, key);
  return (vids.items || []).map(mapVideo);
}

// ── trending (most popular) for a region ────────────────────────────────────
export async function fetchTrending(regionCode, key, max = 20, videoCategoryId) {
  const data = await yget('videos', {
    part: 'snippet,statistics,contentDetails',
    chart: 'mostPopular',
    regionCode: regionCode || 'IN',
    maxResults: String(max),
    videoCategoryId,
  }, key);
  return (data.items || []).map(mapVideo);
}

// New Punjabi songs climbing YouTube's India music chart — the stage BEFORE
// status creators start remaking them.
const PUNJABI_LABELS = /speed records|white hill|geet mp3|desi melodies|brown studios|jass records|t-series apna punjab|humble music|sky digital|vip records|times music punjabi|saga music|amar audio|punjabi/i;

export async function fetchNewPunjabiReleases(key, { maxAgeDays = 21 } = {}) {
  const vids = await fetchTrending('IN', key, 50, '10');
  const cutoff = Date.now() - maxAgeDays * 86400000;
  return vids
    .filter(v => {
      const text = `${v.title} ${v.channel} ${(v.tags || []).join(' ')}`;
      const punjabi = /^pa/i.test(v.lang) || /[\u0A00-\u0A7F]/.test(v.title) || PUNJABI_LABELS.test(text);
      return punjabi && Date.parse(v.publishedAt) > cutoff;
    })
    .slice(0, 6);
}

// ── competitor search ───────────────────────────────────────────────────────
export async function searchVideos(query, key, { shortsOnly = true, max = 20, order = 'relevance', publishedAfter, relevanceLanguage, regionCode = 'IN' } = {}) {
  const s = await yget('search', {
    part: 'snippet', q: query, type: 'video',
    order, maxResults: String(max),
    videoDuration: shortsOnly ? 'short' : undefined,
    publishedAfter, relevanceLanguage, regionCode,
  }, key);
  const ids = (s.items || []).map(i => i.id?.videoId).filter(Boolean);
  if (!ids.length) return [];
  const vids = await yget('videos', { part: 'snippet,statistics,contentDetails', id: ids.join(',') }, key);
  return (vids.items || []).map(mapVideo).sort((a, b) => b.views - a.views);
}

// ── trend detection ──────────────────────────────────────────────────────────
// The strongest "make this now" signal: the SAME song remade by MULTIPLE
// creators, all pulling views this week. We cluster search results by a
// normalized song signature extracted from titles, then rank clusters.

const NOISE_WORDS = new Set([
  'new', 'song', 'video', 'whatsapp', 'status', 'lyrics', 'lyric', 'lyrical',
  'love', 'sad', 'short', 'shorts', 'punjabi', 'hindi', 'full', 'official',
  'trending', 'viral', 'reels', 'reel', 'best', 'latest', 'ft', 'feat', 'the',
]);

function songSignature(title) {
  // Take the part before the first "||" or "|" — that's usually the song name.
  const head = (title || '').split(/\|\|?|•|—|–/)[0];
  const tokens = head
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')      // strip emoji/punctuation, keep Gurmukhi/Devanagari
    .split(/\s+/)
    .filter(t => t.length > 1 && !NOISE_WORDS.has(t));
  return tokens.slice(0, 3).join(' ');
}

export async function detectTrends(key, queries, { days = 7, relevanceLanguage = 'pa' } = {}) {
  const publishedAfter = new Date(Date.now() - days * 86400000).toISOString();
  const batches = await Promise.all(
    queries.map(q =>
      searchVideos(q, key, { shortsOnly: true, max: 20, publishedAfter, relevanceLanguage })
        .catch(() => [])
    )
  );
  const seen = new Map(); // videoId → video (dedupe across queries)
  batches.flat().forEach(v => { if (v.id && !seen.has(v.id)) seen.set(v.id, v); });

  const clusters = new Map(); // signature → { videos, channels }
  for (const v of seen.values()) {
    const sig = songSignature(v.title);
    if (!sig) continue;
    if (!clusters.has(sig)) clusters.set(sig, { sig, videos: [], channels: new Set() });
    const c = clusters.get(sig);
    c.videos.push(v);
    c.channels.add(v.channelId || v.channel);
  }

  return [...clusters.values()]
    .map(c => ({
      song: c.videos[0].title.split(/\|\|?|•|—|–/)[0].trim(), // display name from the top video
      signature: c.sig,
      creators: c.channels.size,
      totalViews: c.videos.reduce((s, v) => s + v.views, 0),
      videos: c.videos.sort((a, b) => b.views - a.views).slice(0, 4),
      newest: Math.max(...c.videos.map(v => Date.parse(v.publishedAt) || 0)),
    }))
    .filter(c => c.creators >= 2)                      // the multi-creator signal
    .sort((a, b) => b.creators - a.creators || b.totalViews - a.totalViews)
    .slice(0, 5);
}

// ── verdict (public-data heuristic) ─────────────────────────────────────────
export function engagementRate(v) {
  return v.views ? ((v.likes + v.comments) / v.views) * 100 : 0;
}

// For your own channel: a video is a "winner" if it beats your channel's
// typical performance. Pass the median views of the set as the baseline.
function plural(n, word) {
  return `${(n || 0).toLocaleString()} ${n === 1 ? word : word + 's'}`;
}

export function ageDays(v) {
  const t = Date.parse(v.publishedAt || '');
  return Number.isFinite(t) ? (Date.now() - t) / 86400000 : null;
}

function ageText(days) {
  if (days == null) return '';
  if (days < 1) return `${Math.max(1, Math.round(days * 24))}h ago`;
  if (days < 60) return `${Math.round(days)} ${Math.round(days) === 1 ? 'day' : 'days'} ago`;
  return `${Math.round(days / 30)} months ago`;
}

export function verdictForOwn(v, baselineViews, videoCount = 0) {
  const er = engagementRate(v);
  const days = ageDays(v);
  const ratio = baselineViews ? v.views / baselineViews : 1;
  const posted = days != null ? `Posted ${ageText(days)}` : '';
  const notes = [
    [`${plural(v.views, 'view')} · ${plural(v.likes, 'like')} · ${plural(v.comments, 'comment')}`, posted].filter(Boolean).join(' · '),
  ];

  // Engagement % on a few dozen views is mostly noise — one like swings it.
  const erNote = v.views < 100
    ? 'Too few views to judge engagement yet.'
    : `Engagement ${er.toFixed(1)}% — ${er >= 4 ? 'strong' : er >= 1.5 ? 'okay' : 'weak, the hook/title isn\'t landing'}.`;

  // "Too early" means genuinely new — not just low views. Shorts get most of
  // their push in the first ~3 days.
  const isNew = days != null ? days < 3 : v.views < 100;
  // With only one or two videos, "your norm" is barely a norm.
  const thinBaseline = videoCount > 0 && videoCount < 3;

  let label, color;
  if (isNew) {
    label = 'Too early'; color = 'slate';
    notes.push(days != null
      ? `Shorts get most of their push in the first 3 days — check back ${days < 2 ? 'in a couple of days' : 'tomorrow'}.`
      : 'Give it a few days.');
  } else if (v.views < 100) {
    label = '📉 Low reach'; color = 'amber';
    notes.push(erNote);
    notes.push('YouTube didn\'t push this one. On the next video, make the first second stop the scroll and put the song name first in the title.');
  } else if (ratio >= 2 && er >= 2) {
    label = '🏆 Breakout — repeat this'; color = 'green';
    notes.push(erNote);
    notes.push(`${ratio.toFixed(1)}× your usual views. Copy this title style + mood.`);
  } else if (ratio >= 0.8) {
    label = '👍 Solid'; color = 'cyan';
    notes.push(erNote);
    notes.push('Around your normal. Sharpen the title to push it.');
  } else {
    label = '🔧 Underperformed'; color = 'amber';
    notes.push(erNote);
    notes.push('Below your usual. Rework the first frame and title.');
  }
  if (!isNew && thinBaseline) notes.push('Compared against only a couple of videos — this gets more reliable as you post more.');
  return { ...v, er, ratio, days, label, color, notes };
}

export function median(nums) {
  const a = [...nums].sort((x, y) => x - y);
  if (!a.length) return 0;
  const mid = Math.floor(a.length / 2);
  return a.length % 2 ? a[mid] : (a[mid - 1] + a[mid]) / 2;
}
