// Kit → finished vertical AI video, entirely in the browser and free:
//   1. AI writes one image prompt per overlay line (falls back to footage terms)
//   2. Free AI images (no key) for each scene
//   3. Canvas animation — slow zoom/pan, crossfades, mood grade, Gurmukhi lines
//   4. Your song mixed in, recorded with MediaRecorder (MP4 on iPhone)

import { callAI, hasValidKey } from './api.js';

export const W = 720;
export const H = 1280;
const FPS = 30;
const XFADE = 0.6; // seconds of crossfade between scenes

const MOOD_LOOK = {
  sad:        { prompt: 'cold blue night tones, lonely, soft rain light, melancholic', tint: 'rgba(15,25,60,0.28)' },
  love:       { prompt: 'warm golden hour glow, soft romantic light, dreamy bokeh',   tint: 'rgba(90,30,40,0.18)' },
  attitude:   { prompt: 'high contrast, dramatic shadows, gritty, bold',              tint: 'rgba(0,0,0,0.25)' },
  devotional: { prompt: 'soft divine golden light, peaceful, serene',                 tint: 'rgba(80,60,10,0.15)' },
  funny:      { prompt: 'bright, colourful, playful, daylight',                       tint: 'rgba(0,0,0,0)' },
};

export function lookFor(mood) {
  const m = String(mood || '').toLowerCase();
  return MOOD_LOOK[Object.keys(MOOD_LOOK).find(k => m.includes(k))] || MOOD_LOOK.sad;
}

// ── 1. scene prompts ────────────────────────────────────────────────────────
export async function writeScenePrompts(kit, { noPeople = true } = {}) {
  const lines = (kit.overlays || []).slice(0, 6);
  const fallback = lines.map((_, i) => (kit.footage || [])[i % Math.max(1, (kit.footage || []).length)] || 'lonely boy looking at phone at night');

  if (!hasValidKey()) return fallback;
  try {
    const out = await callAI(
      'You write prompts for an AI image generator. Respond with valid JSON only.',
      `Write one image prompt per line for a vertical Punjabi song-status video. Mood: ${kit.mood}. Angle: ${kit.angle || ''}.
Lines (in order):
${lines.map((o, i) => `${i + 1}. ${o.translit || o.pa}`).join('\n')}

Rules: each prompt is one concrete, cinematic, photorealistic scene that SHOWS the line's micro-moment (a phone screen glow in a dark room, an empty chair at a dhaba, a bike parked outside a college gate…). Punjabi/Indian everyday setting. ${noPeople ? 'NO people at all — show only places, objects, light and weather that carry the feeling (empty chair, phone on a bed, wet road at night, two cups on a table).' : 'People seen from behind, in silhouette or partly out of frame — never a clear face.'} Never any text, letters, words or screens with readable text. 15-30 words each.
Return ONLY: {"scenes": ["prompt 1", "prompt 2", ...]} with exactly ${lines.length} prompts.`,
      1200,
    );
    const m = out.match(/\{[\s\S]*\}/);
    const scenes = m ? JSON.parse(m[0]).scenes : null;
    if (Array.isArray(scenes) && scenes.length >= lines.length) return scenes.slice(0, lines.length);
  } catch { /* fall through */ }
  return fallback;
}

// ── 2. free AI images ───────────────────────────────────────────────────────
function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image failed to load'));
    img.src = src;
  });
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fetchImage(url, headers, timeoutMs = 70000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers });
    if (!res.ok) { const e = new Error(`HTTP ${res.status}`); e.status = res.status; e.retryAfter = +res.headers.get('retry-after') || 0; throw e; }
    const blob = await res.blob();
    if (!blob.type.startsWith('image/')) throw new Error('not an image');
    const img = await loadImage(URL.createObjectURL(blob)); // blob URL keeps the canvas untainted
    img._blob = blob; // kept so pictures can be saved and restored
    return img;
  } finally { clearTimeout(timer); }
}

// Free AI image. The free service turns away bursts (HTTP 429), so callers
// load one at a time and this waits and retries with growing pauses.
export async function makeSceneImage(prompt, mood, seed, onWait, { noWait = false, noPeople = true } = {}) {
  const full = `${prompt}, ${lookFor(mood).prompt}, cinematic vertical photo, 35mm film still, shallow depth of field, ${noPeople ? 'no people, no person, no human, no face, empty scene, ' : ''}no text, no letters, no watermark`;
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(full)}?width=${W}&height=${H}&nologo=true&seed=${seed}`;
  // With a stock-photo backup there's no point sitting in the queue.
  const waits = noWait ? [] : [6000, 12000, 20000];
  for (let attempt = 0; attempt <= waits.length; attempt++) {
    try {
      return await fetchImage(url);
    } catch (e) {
      if (attempt === waits.length) return null;
      const ms = Math.max(waits[attempt], (e.retryAfter || 0) * 1000);
      onWait?.(Math.round(ms / 1000));
      await sleep(ms);
    }
  }
  return null;
}

// Backup when the free AI service won't answer: a real portrait stock photo
// from Pexels, if the user has saved a Pexels key in the app.
export async function stockSceneImage(query) {
  let key = '';
  try { key = localStorage.getItem('pexels_key') || ''; } catch {}
  if (!key || !query) return null;
  try {
    const res = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&orientation=portrait&per_page=10`, { headers: { Authorization: key } });
    if (!res.ok) return null;
    const photos = (await res.json()).photos || [];
    if (!photos.length) return null;
    const pick = photos[Math.floor(Math.random() * Math.min(5, photos.length))];
    return await fetchImage(pick.src?.portrait || pick.src?.large, undefined, 30000);
  } catch { return null; }
}

export function hasStockBackup() {
  try { return !!localStorage.getItem('pexels_key'); } catch { return false; }
}

// ── 3. drawing ──────────────────────────────────────────────────────────────
const FONT = "'Noto Sans Gurmukhi', 'Gurmukhi MN', 'Mukta Mahee', sans-serif";

export async function ensureFonts() {
  try {
    await Promise.all([
      document.fonts.load(`700 52px 'Noto Sans Gurmukhi'`, 'ਪੰਜਾਬੀ'),
      document.fonts.load(`500 26px 'Noto Sans Gurmukhi'`, 'abc'),
    ]);
  } catch { /* system font fallback */ }
}

function drawCover(ctx, img, scale, dx, dy) {
  const r = Math.max(W / img.width, H / img.height) * scale;
  const w = img.width * r, h = img.height * r;
  ctx.drawImage(img, (W - w) / 2 + dx, (H - h) / 2 + dy, w, h);
}

function drawFallbackBg(ctx, i) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  const hues = [230, 260, 200, 280, 210, 250];
  g.addColorStop(0, `hsl(${hues[i % 6]},45%,18%)`);
  g.addColorStop(1, `hsl(${hues[i % 6] + 30},50%,6%)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function wrap(ctx, text, maxW) {
  const words = String(text || '').split(/\s+/);
  const lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

function drawScene(ctx, img, i, p, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const zoomIn = i % 2 === 0;
  const scale = zoomIn ? 1.04 + 0.12 * p : 1.16 - 0.12 * p;
  const dx = (i % 3 === 0 ? 1 : i % 3 === 1 ? -1 : 0) * 26 * (p - 0.5);
  const dy = (i % 2 ? 1 : -1) * 18 * (p - 0.5);
  if (img) drawCover(ctx, img, scale, dx, dy); else drawFallbackBg(ctx, i);
  ctx.restore();
}

function drawText(ctx, line, local, opts) {
  if (!line) return;
  const a = Math.min(1, local / 0.35);
  const rise = (1 - a) * 22;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 52px ${FONT}`;
  const lines = wrap(ctx, line.pa, W - 110);
  const lh = 74;
  const top = H * 0.66 - ((lines.length - 1) * lh) / 2 + rise;
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  lines.forEach((l, k) => ctx.fillText(l, W / 2, top + k * lh));
  if (opts.translit && line.translit) {
    ctx.font = `500 26px ${FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    wrap(ctx, line.translit, W - 140).forEach((l, k) =>
      ctx.fillText(l, W / 2, top + lines.length * lh + 6 + k * 36));
  }
  ctx.restore();
}

// Fewer pictures than lines: each picture covers consecutive lines (with a
// different camera move each time). Missing pictures borrow the nearest one.
function imageFor(images, i, n) {
  const m = images.length;
  if (!m) return null;
  const j = Math.min(m - 1, Math.floor((i * m) / n));
  if (images[j]) return images[j];
  for (let k = 1; k < m; k++) {
    if (images[j - k]) return images[j - k];
    if (images[j + k]) return images[j + k];
  }
  return null;
}

// Draw the whole video at time t (seconds).
export function drawFrame(ctx, t, { images, lines, total, mood, translit, handle, times }) {
  const n = Math.max(1, lines.length);
  // times = tap-synced [start of each line…, end]; otherwise equal parts.
  const starts = times && times.length === n + 1 ? times : Array.from({ length: n + 1 }, (_, k) => (k * total) / n);
  let i = 0;
  while (i < n - 1 && t >= starts[i + 1]) i++;
  const d = Math.max(0.3, starts[i + 1] - starts[i]);
  const local = t - starts[i];

  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  drawScene(ctx, imageFor(images, i, n), i, (local + XFADE) / (d + XFADE), 1);
  if (i < n - 1 && local > d - XFADE) {
    const k = (local - (d - XFADE)) / XFADE;
    drawScene(ctx, imageFor(images, i + 1, n), i + 1, (k * XFADE) / (d + XFADE), k);
  }

  // Mood grade + legibility gradient + vignette
  ctx.fillStyle = lookFor(mood).tint; ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, H * 0.4, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.7)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);

  // Text — crossfades with the scene change
  if (i < n - 1 && local > d - XFADE) {
    const k = (local - (d - XFADE)) / XFADE;
    ctx.save(); ctx.globalAlpha = 1 - k; drawText(ctx, lines[i], 1, { translit }); ctx.restore();
  } else {
    drawText(ctx, lines[i], i === 0 ? local + 0.35 : local, { translit }); // first line visible from frame 1
  }

  if (handle) {
    ctx.save();
    ctx.font = `600 24px ${FONT}`; ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 8;
    ctx.fillText(handle.startsWith('@') ? handle : `@${handle}`, W / 2, 90);
    ctx.restore();
  }
}

// ── 4. record ───────────────────────────────────────────────────────────────
function pickMime() {
  const types = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  return types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || '';
}

export function canRecord() {
  return !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
}

// Must be called from a tap: creates the AudioContext synchronously so iOS allows sound.
export function prepareAudio() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ac = new Ctx();
  ac.resume?.();
  return ac;
}

export function recordVideo(canvas, scene, opts) {
  return recordCanvas(canvas, (ctx, t) => drawFrame(ctx, t, scene), scene.total, opts);
}

// Records any canvas animation: draw(ctx, t) is called every frame for `total`
// seconds, with an optional song mixed in (faded out at the end). `audioBuffer`
// is a ready-made soundtrack (e.g. synthesised in the browser) used instead of a song file.
export async function recordCanvas(canvas, draw, total, { audioCtx, songFile, songStart = 0, audioBuffer, videoBitsPerSecond = 5_000_000, onProgress } = {}) {
  const ctx = canvas.getContext('2d');
  const stream = canvas.captureStream(FPS);

  let src = null, gain = null;
  if ((songFile || audioBuffer) && audioCtx) {
    const buf = audioBuffer || await audioCtx.decodeAudioData(await songFile.arrayBuffer());
    const dest = audioCtx.createMediaStreamDestination();
    src = audioCtx.createBufferSource();
    src.buffer = buf;
    gain = audioCtx.createGain();
    src.connect(gain); gain.connect(dest); gain.connect(audioCtx.destination);
    dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  }

  const mimeType = pickMime();
  const rec = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond });
  const chunks = [];
  rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const stopped = new Promise(r => { rec.onstop = r; });

  draw(ctx, 0);
  rec.start(250);
  if (src) {
    const now = audioCtx.currentTime;
    gain.gain.setValueAtTime(1, now);
    gain.gain.setValueAtTime(1, now + Math.max(0, total - 0.9));
    gain.gain.linearRampToValueAtTime(0, now + total);
    src.start(now, Math.max(0, Math.min(songStart, src.buffer.duration - 1)));
  }

  const t0 = performance.now();
  await new Promise(resolve => {
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      if (t >= total) { draw(ctx, total - 0.001); resolve(); return; }
      draw(ctx, t);
      onProgress?.(t / total);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  rec.stop();
  await stopped;
  try { src?.stop(); } catch {}
  stream.getTracks().forEach(t => t.stop());
  const type = (mimeType || chunks[0]?.type || 'video/webm').split(';')[0];
  return new Blob(chunks, { type });
}
