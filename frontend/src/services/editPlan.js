// Turns a kit into a second-by-second edit plan to follow in VN (or any
// editor), optionally snapped to the song's beat, and fetches vertical stock
// clips for it.

// ── beat finding ────────────────────────────────────────────────────────────
// Rough tempo from the song's energy pulses. Good enough to cut on the beat;
// not a DJ tool.
export async function findTempo(file, startSec = 0) {
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const ctx = new Ctx(1, 44100, 44100);
  const buf = await ctx.decodeAudioData(await file.arrayBuffer());
  const sr = buf.sampleRate;
  const data = buf.getChannelData(0);
  const from = Math.min(data.length - 1, Math.floor(startSec * sr));
  const to = Math.min(data.length, from + 45 * sr); // analyse 45s from the start point
  const hop = 512;
  const env = [];
  for (let i = from; i + hop < to; i += hop) {
    let e = 0;
    for (let j = 0; j < hop; j++) e += data[i + j] * data[i + j];
    env.push(Math.sqrt(e / hop));
  }
  const onset = env.map((v, i) => (i ? Math.max(0, v - env[i - 1]) : 0));
  const rate = sr / hop;
  let best = 0, bestLag = 0;
  for (let bpm = 70; bpm <= 180; bpm += 0.5) {
    const lag = Math.round((60 / bpm) * rate);
    let s = 0;
    for (let i = lag; i < onset.length; i++) s += onset[i] * onset[i - lag];
    s /= onset.length - lag;
    if (s > best) { best = s; bestLag = lag; }
  }
  if (!bestLag) return null;
  let bpm = (60 * rate) / bestLag;
  while (bpm > 150) bpm /= 2;
  while (bpm < 75) bpm *= 2;
  return { bpm: Math.round(bpm), duration: buf.duration };
}

// ── plan ────────────────────────────────────────────────────────────────────
function fmt(t) {
  const s = Math.round(t * 10) / 10;
  return `${Math.floor(s / 60)}:${String((s % 60).toFixed(1)).padStart(4, '0')}`;
}

export function buildPlan(kit, { length = 20, bpm = null, lyrics = null } = {}) {
  // Song lyrics (typed by the creator) replace the AI story lines when given.
  const lines = lyrics?.lines?.length ? lyrics.lines.map(t => ({ pa: t })) : (kit.overlays || []);
  const n = Math.max(1, lines.length);
  const footage = kit.footage?.length ? kit.footage : ['moody night city'];

  // With a tempo, each line lasts an even number of beats so every cut lands
  // on the beat; total length ends up close to what was asked.
  let per = length / n;
  let beatsPerLine = null;
  if (bpm) {
    const two = (60 / bpm) * 2;
    const units = Math.max(1, Math.round(per / two));
    beatsPerLine = units * 2;
    per = units * two;
  } else {
    per = Math.round(per * 2) / 2;
  }

  // Tap-synced lyrics: use the exact times the creator tapped.
  const times = lyrics?.times && lyrics.times.length === n + 1 ? lyrics.times : null;
  const at = k => (times ? times[k] : k * per);
  if (times) { per = times[n] / n; beatsPerLine = null; }

  const rows = lines.map((l, i) => {
    const clip = Math.min(footage.length - 1, Math.floor((i * footage.length) / n));
    return {
      i,
      start: at(i),
      end: at(i + 1),
      from: fmt(at(i)),
      to: fmt(at(i + 1)),
      line: l.pa,
      translit: l.translit,
      clip,
      clipTerm: footage[clip],
      sameClip: i > 0 && Math.min(footage.length - 1, Math.floor(((i - 1) * footage.length) / n)) === clip,
    };
  });
  return { rows, per, total: times ? times[n] : per * n, bpm: times ? null : bpm, beatsPerLine, clips: footage, synced: !!times };
}

export function planText(kit, plan, songStart = 0) {
  const head = [
    `EDIT PLAN — ${plan.total.toFixed(1)}s vertical (9:16)`,
    plan.synced ? 'Timed to the lyrics (tap-synced)' : plan.bpm ? `Song ~${plan.bpm} BPM · cut every ${plan.beatsPerLine} beats (${plan.per.toFixed(2)}s)` : `Cut every ${plan.per}s`,
    songStart ? `Start the song at ${songStart}s` : '',
    kit.firstFrame ? `First frame: ${kit.firstFrame}` : '',
    '',
  ].filter(Boolean);
  const body = plan.rows.map(r =>
    `${r.from}–${r.to}  Clip ${r.clip + 1}${r.sameClip ? ' (continue)' : ''} · ${r.clipTerm}\n   Text: ${r.line}`);
  return [...head, ...body].join('\n');
}

// ── vertical stock clips (Pexels, free key) ─────────────────────────────────
export function getPexelsKey() {
  try { return localStorage.getItem('pexels_key') || ''; } catch { return ''; }
}

export async function findVerticalClip(term, key, skip = 0) {
  const res = await fetch(
    `https://api.pexels.com/videos/search?query=${encodeURIComponent(term)}&orientation=portrait&per_page=8`,
    { headers: { Authorization: key } });
  if (!res.ok) throw new Error(res.status === 401 ? 'Pexels key not accepted — check it in 🔑 settings.' : `Pexels error ${res.status}`);
  const videos = (await res.json()).videos || [];
  if (!videos.length) return null;
  const v = videos[skip % videos.length];
  const files = (v.video_files || [])
    .filter(f => f.file_type === 'video/mp4' && f.height >= f.width)
    .sort((a, b) => Math.abs(a.width - 1080) - Math.abs(b.width - 1080));
  const file = files[0] || v.video_files?.[0];
  if (!file) return null;
  return { term, url: file.link, thumb: v.image, page: v.url, duration: v.duration, by: v.user?.name || '' };
}

// Download the clip so it can be handed to the share sheet (Save to Photos).
// Returns null when the browser isn't allowed to download it directly.
export async function downloadClip(clip, name) {
  try {
    const res = await fetch(clip.url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return new File([blob], `${name}.mp4`, { type: 'video/mp4' });
  } catch { return null; }
}
