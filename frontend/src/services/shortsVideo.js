// Three more Shorts made from real monthly prices (shortsData.json), drawn on a 1080×1920 canvas:
//   🏁 Market Race   — $1,000 in each market, a line race with a live leaderboard
//   💰 $1,000 If     — $1,000 in one market from a famous moment, the money counts up or down
//   🤔 Guess the Market — a chart with no name and no prices, 4 choices, then the answer
//   ⏰ Recovery Clock — a fall from an old high, and a clock that counts until the price is back
//   📖 Story — a short market story: captions beat by beat over a real chart (or a timeline), a big counter
// Same look, safe area and rules as the Chart Game: frame(t) depends only on t, so the
// preview and the recording match; the music is synthesised (no copyright).
import { LW, LH, FPS, rr, text, rich, pill, F, COL, clamp, sm, outCubic, outBack, win, DISCLAIMER } from './chartGame.js';
import { raceScore, thousandScore, guessScore, recoveryScore, storyScore } from './shortsSound.js';

const MID = 490;                                   // the content column (clear of the Shorts buttons)
const PANEL = { x: 36, y: 530, w: 908, h: 640 };
const PLOT = { top: 618, bottom: 1100 };
const CAP = { x: 36, y: 1205, w: 908, h: 330 };
const MON = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

// ── months and money ────────────────────────────────────────────────────────
export const addM = (ym, n) => { const [y, m] = ym.split('-').map(Number); const i = y * 12 + m - 1 + n; return `${Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`; };
const months = (a, b) => { const [ya, ma] = a.split('-').map(Number), [yb, mb] = b.split('-').map(Number); return (yb - ya) * 12 + mb - ma; };
export const monthsBetween = months;
export const labM = ym => { const [y, m] = ym.split('-'); return `${MON[+m - 1]} ${y}`; };
export const longMonth = ym => { const [y, m] = ym.split('-'); return `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+m - 1]} ${y}`; };
export const money = v => '$' + Math.round(v).toLocaleString('en-US');
export const kmoney = v => (v >= 1e6 ? `$${+(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}M` : v >= 1e4 ? `$${+(v / 1e3).toFixed(v >= 1e5 ? 0 : 1)}k` : money(v));
// what $1,000 became, said simply: 185×, 2.4×, +45%, −64%
export const multText = v => { const x = v / 1000; return x >= 10 ? `${Math.round(x).toLocaleString('en-US')}×` : x >= 2 ? `${x.toFixed(1)}×` : `${x >= 1 ? '+' : '−'}${Math.abs(Math.round((x - 1) * 100))}%`; };
// the closes from the start of month `start` (= close of the month before) to the end of `end`
export function seriesOf(data, key, start, end = data.end) {
  const a = data.assets[key]; const i0 = months(a.start, addM(start, -1)), i1 = months(a.start, end);
  return a.c.slice(i0, i1 + 1);
}
// point i is the start of month start+i (= the end of the month before); the last one is the end of `end`
const dateAt = (start, i) => labM(addM(start, Math.max(0, i - 1)));
const years = (start, n) => Math.round((n - 1) / 12);

// ── drawing helpers ─────────────────────────────────────────────────────────
const lineCache = new Map();
function wrap(ctx, s, font, maxW) {
  const key = `${font}|${maxW}|${s}`;
  if (lineCache.has(key)) return lineCache.get(key);
  ctx.save(); ctx.font = font;
  const lines = []; let cur = '';
  for (const w of s.split(' ')) { const tr = cur ? `${cur} ${w}` : w; if (cur && ctx.measureText(tr).width > maxW) { lines.push(cur); cur = w; } else cur = tr; }
  if (cur) lines.push(cur);
  ctx.restore(); lineCache.set(key, lines);
  return lines;
}
function background(ctx, rgb, amt) {
  const g = ctx.createLinearGradient(0, 0, 0, LH); g.addColorStop(0, '#0B1222'); g.addColorStop(1, '#03050A');
  ctx.fillStyle = g; ctx.fillRect(0, 0, LW, LH);
  const rg = ctx.createRadialGradient(MID, 860, 40, MID, 860, 760);
  rg.addColorStop(0, `rgba(${rgb},${amt})`); rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, LW, LH);
}
function badge(ctx, label) {
  ctx.save(); ctx.font = F(800, 32); try { ctx.letterSpacing = '3px'; } catch { /* old Safari */ } const bw = ctx.measureText(label).width; ctx.restore();
  const pw = clamp(bw + 60, 420, 900);
  pill(ctx, MID - pw / 2, 112, pw, 64, 'rgba(251,191,36,0.12)', 'rgba(251,191,36,0.55)');
  text(ctx, label, MID, 157, F(800, 32), COL.amber, 'center', 1, '3px', pw - 40);
}
function panel(ctx) {
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.035)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2; ctx.stroke();
}
function capBox(ctx, a, glow = 0) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha *= a;
  rr(ctx, CAP.x, CAP.y, CAP.w, CAP.h, 30); ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
  ctx.strokeStyle = glow > 0 ? `rgba(251,191,36,${0.15 + 0.5 * glow})` : 'rgba(255,255,255,0.08)'; ctx.lineWidth = glow > 0 ? 3 : 2; ctx.stroke();
  ctx.restore();
}
// a title and up to 3 lines in the bottom box (your own line breaks are kept, long lines wrap)
function lesson(ctx, t, t0, X, col = COL.white, titleId = 'lessonTitle', bodyId = 'lesson') {
  const a = sm((t - t0) / 0.3);
  if (a <= 0) return;
  if (X.on(titleId)) text(ctx, X.say(titleId), MID, CAP.y + 74, F(900, 38), COL.amber, 'center', a, '4px', 860);
  if (!X.on(bodyId)) return;
  const ls = X.say(bodyId).split('\n').filter(l => l.trim()).flatMap(l => wrap(ctx, l, F(800, 52), 840)).slice(0, 3);
  const y0 = CAP.y + (ls.length >= 3 ? 146 : ls.length === 2 ? 170 : 200);
  ls.forEach((l, i) => text(ctx, l, MID, y0 + i * 66, F(800, 52), i === 0 ? COL.white : col, 'center', a * sm((t - t0 - 0.25 * i) / 0.3), '0px', 860));
}
// the end screen over the chart
function endScreen(ctx, t, t0, lines) {
  const a = sm((t - t0) / 0.25);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha *= a;
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 30); ctx.fillStyle = 'rgba(3,5,10,0.84)'; ctx.fill();
  const s = 0.85 + 0.15 * outBack((t - t0) / 0.4);
  ctx.translate(MID, 880); ctx.scale(s, s); ctx.translate(-MID, -880);
  if (!lines.length) { ctx.restore(); return; }
  const ys = []; let y = 0;
  lines.forEach(([, , , gap]) => { ys.push(y); y += gap; });
  const shift = 890 - (ys[0] + ys[ys.length - 1]) / 2;
  lines.forEach(([str, font, col], i) => text(ctx, str, MID, ys[i] + shift, font, col, 'center', 1, '0px', 860));
  ctx.restore();
}
const END_LINES = X => {
  const L = [['endAsk', F(900, 66), COL.white, 110], ['endComment', F(900, 64), COL.white, 100], ['share', F(800, 46), COL.blue, 82], ['follow', F(700, 42), COL.amber, 0]]
    .filter(([id]) => X.on(id) && X.say(id).trim()).map(([id, f, c, g]) => [X.say(id), f, c, g]);
  if (L.length) L[L.length - 1][3] = 0;
  return L;
};
const disclaimer = (ctx, X) => { if (X.on('disclaimer')) text(ctx, X.say('disclaimer'), MID, CAP.y + CAP.h + 46, F(600, 24), 'rgba(148,163,184,0.75)', 'center', 1, '0px', 860); };
const hexRGB = h => `${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)}`;

// a y scale: log when the values spread a lot, else linear; ticks for the grid
function yScale(lo, hi, log, top = PLOT.top, bottom = PLOT.bottom) {
  const f = log ? Math.log10 : v => v;
  const a = f(lo), b = f(hi);
  const y = v => bottom - (f(Math.max(v, 1e-9)) - a) / (b - a || 1) * (bottom - top);
  const ticks = [];
  if (log) {
    for (let e = Math.floor(a) - 1; e <= Math.ceil(b); e++) for (const m of [1, 2, 5]) { const v = m * 10 ** e; if (v >= lo && v <= hi) ticks.push(v); }
    if (ticks.length > 7) return { y, ticks: ticks.filter(v => /^1/.test(String(v))) };
  } else {
    const raw = (hi - lo) / 4, mag = 10 ** Math.floor(Math.log10(raw || 1));
    const step = [1, 2, 2.5, 5, 10].find(s => s * mag >= raw) * mag;
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) ticks.push(v);
  }
  return { y, ticks };
}
// year labels along the bottom: x of the start of each shown year
function yearTicks(start, n) {
  const Y = (n - 1) / 12, step = Y <= 6 ? 1 : Y <= 12 ? 2 : Y <= 30 ? 5 : 10;
  const out = [];
  for (let i = 0; i < n; i++) { const ym = addM(start, i); if (ym.endsWith('-01') && +ym.slice(0, 4) % step === 0) out.push([i, ym.slice(0, 4)]); }
  return out;
}
// smooth a per-frame value (camera, rank) so it glides instead of jumping
function glide(NF, target, tau) {
  const out = new Float64Array(NF + 1), k = 1 - Math.exp(-1 / FPS / tau);
  let v = target(0);
  for (let f = 0; f <= NF; f++) { const g = target(f); v = f === 0 ? g : v + (g - v) * k; out[f] = v; }
  return out;
}
const interp = (s, u) => { const i = clamp(Math.floor(u), 0, s.length - 1), j = Math.min(s.length - 1, i + 1), w = u - i; return s[i] + (s[j] - s[i]) * w; };

// a line with a soft glow, drawn from point 0 to u (fractional)
function drawLine(ctx, s, u, X, Y, col, width = 6) {
  const k = Math.floor(u);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = width;
  ctx.shadowColor = col; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.moveTo(X(0), Y(s[0]));
  for (let i = 1; i <= k; i++) ctx.lineTo(X(i), Y(s[i]));
  if (u > k) ctx.lineTo(X(u), Y(interp(s, u)));
  ctx.stroke(); ctx.restore();
}
function tipDot(ctx, x, y, col, t) {
  const halo = 16 + 5 * Math.sin(t * 9);
  ctx.save(); ctx.fillStyle = col; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(x, y, halo, 0, 7); ctx.fill();
  ctx.globalAlpha = 1; ctx.shadowColor = col; ctx.shadowBlur = 22; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.restore();
}
function grid(ctx, sc, fmt, x0, x1, alpha = 1) {
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
  for (const v of sc.ticks) {
    const y = Math.round(sc.y(v)) + 0.5;
    if (y < PLOT.top - 4 || y > PLOT.bottom + 4) continue;
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    if (fmt) text(ctx, fmt(v), PANEL.x + 22, y - 8, F(700, 22), 'rgba(148,163,184,0.8)', 'left', alpha);
  }
  ctx.restore();
}
function yearLabels(ctx, ticks, X, maxI, alpha = 1) {
  ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
  for (const [i, y] of ticks) {
    const x = Math.round(X(i)) + 0.5;
    ctx.beginPath(); ctx.moveTo(x, PLOT.top - 10); ctx.lineTo(x, PLOT.bottom + 8); ctx.stroke();
    if (i <= maxI) text(ctx, y, x, PANEL.y + PANEL.h - 22, F(700, 26), COL.muted, 'center', alpha);
  }
  ctx.restore();
}
function dashed(ctx, y, x0, x1, col, label) {
  ctx.save(); ctx.setLineDash([10, 10]); ctx.strokeStyle = col; ctx.globalAlpha *= 0.7; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.restore();
  if (label) text(ctx, label, x1, y - 10, F(800, 24), col, 'right', 0.9);
}

// ════════════════════════════════════════════════════════════════════════════
// 🏁 MARKET RACE
// ════════════════════════════════════════════════════════════════════════════
const RT = { go: 1.8, end: 15.4, lesson: 17.6, cta: 20.2, loop: 21.6, total: 22.1 };
function raceModel(ep, data) {
  const T = RT, NF = Math.round(T.total * FPS);
  const keys = ep.keys, A = keys.map(k => data.assets[k]);
  const S = keys.map(k => seriesOf(data, k, ep.start, ep.end || data.end).map((c, _, s) => 1000 * c / s[0]));
  const n = S[0].length;
  const uAt = t => (n - 1) * clamp((t - T.go) / (T.end - T.go), 0, 1);
  let mn = Infinity, mx = -Infinity; for (const s of S) for (const v of s) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
  const log = mx / mn > 6;
  // camera: the range of what's drawn so far, with room above and below
  const rangeAt = f => {
    const u = uAt(f / FPS); let lo = Infinity, hi = -Infinity;
    for (const s of S) { for (let i = 0; i <= Math.floor(u); i++) { lo = Math.min(lo, s[i]); hi = Math.max(hi, s[i]); } const v = interp(s, u); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    if (log) { const a = Math.log10(Math.min(lo, 1000)), b = Math.log10(Math.max(hi, 1000)), pad = Math.max(0.08, (b - a) * 0.1); return [a - pad, Math.max(b + pad, a + 0.6)]; }
    lo = Math.min(lo, 1000); hi = Math.max(hi, 1000); const pad = Math.max(60, (hi - lo) * 0.12); return [Math.max(0, lo - pad), Math.max(hi + pad, lo + 400)];
  };
  const R = []; for (let f = 0; f <= NF; f++) R.push(rangeAt(f));
  const camLo = glide(NF, f => R[f][0], 0.3), camHi = glide(NF, f => R[f][1], 0.3);
  // ranks (0 = leader), glided so rows swap smoothly; lead changes for the flashes and the sound
  const rankAt = f => { const u = uAt(f / FPS); const v = S.map(s => interp(s, u)); return v.map((x, j) => v.filter((y, i) => y > x || (y === x && i < j)).length); };
  const ranks = keys.map((_, j) => glide(NF, f => rankAt(f)[j], 0.09));
  const leadTimes = []; let lead = -1, last = -9;
  for (let f = 0; f <= NF; f++) {
    const t = f / FPS; if (t < T.go || t > T.end) continue;
    const r = rankAt(f), L = r.indexOf(0);
    if (lead >= 0 && L !== lead && t - last > 0.7) { leadTimes.push(t); last = t; }
    lead = L;
  }
  const finals = S.map(s => s[n - 1]);
  const winner = finals.indexOf(Math.max(...finals));
  return { kind: 'race', ep, T, NF, keys, A, S, n, uAt, log, camLo, camHi, ranks, leadTimes, finals, winner, yt: yearTicks(ep.start, n) };
}

function drawRace(ctx, t, m, n0, X) {
  const { ep, T, A, S, n } = m;
  const f = clamp(Math.round(t * FPS), 0, m.NF), u = m.uAt(t);
  const wc = A[m.winner].color, done = t >= T.end;
  background(ctx, done ? hexRGB(wc) : '56,189,248', done ? 0.06 + 0.08 * sm((t - T.end) / 0.6) : 0.08);
  // a punch on the finish
  const punch = t >= T.end ? 0.03 * Math.exp(-(t - T.end) / 0.14) : 0;
  ctx.save(); if (punch > 0.0005) { ctx.translate(MID, 860); ctx.scale(1 + punch, 1 + punch); ctx.translate(-MID, -860); }

  if (X.on('badge')) badge(ctx, X.say('badge'));
  // ── top: the question → the date → the winner ──
  const winA = sm((t - T.end) / 0.35);
  if (winA < 1) {
    ctx.save(); ctx.globalAlpha *= 1 - winA;
    const title = X.say('title');
    if (X.on('title')) text(ctx, title, MID, 300, F(900, title.length > 22 ? 70 : 92), COL.white, 'center', 1, '0px', 900);
    if (X.on('sub')) text(ctx, X.say('sub'), MID, 382, F(800, 48), COL.amber, 'center', 1, '0px', 900);
    const qA = 1 - sm((t - T.go) / 0.3);
    if (qA > 0 && X.on('question')) text(ctx, X.say('question'), MID, 462, F(700, 46), COL.white, 'center', 0.9 * qA, '0px', 900);
    const dA = sm((t - T.go) / 0.3);
    if (dA > 0 && X.on('date')) text(ctx, `📅 ${dateAt(ep.start, Math.round(u))}`, MID, 466, F(900, 58), COL.white, 'center', dA, '0px', 900);
    ctx.restore();
  }
  if (winA > 0) {
    const s = 1.15 - 0.15 * outBack((t - T.end) / 0.45);
    ctx.save(); ctx.globalAlpha *= winA; ctx.translate(MID, 320); ctx.scale(s, s); ctx.translate(-MID, -320);
    if (X.on('winner')) rich(ctx, [{ text: X.say('winner'), font: F(900, 104), color: COL.white, glow: `rgba(${hexRGB(wc)},0.8)`, blur: 34 }], MID, 320, 900);
    ctx.restore();
    if (X.on('winDates')) text(ctx, X.say('winDates'), MID, 410, F(700, 46), COL.muted, 'center', winA, '0px', 900);
    if (X.on('winMoney')) text(ctx, X.say('winMoney'), MID, 478, F(900, 54), wc, 'center', winA, '0px', 900);
  }

  // ── chart ──
  panel(ctx);
  if (X.on('panelLabel')) text(ctx, X.say('panelLabel'), PANEL.x + 26, PANEL.y + 48, F(700, 24), COL.muted, 'left', 1, '2px', 520);
  if (X.on('scale')) text(ctx, X.say('scale'), PANEL.x + PANEL.w - 26, PANEL.y + 48, F(800, 24), 'rgba(148,163,184,0.7)', 'right', 1, '2px', 300);
  const X0 = PANEL.x + 100, X1 = PANEL.x + PANEL.w - 196;
  const Xi = i => X0 + (X1 - X0) * i / (n - 1);
  const lo = m.log ? 10 ** m.camLo[f] : m.camLo[f], hi = m.log ? 10 ** m.camHi[f] : m.camHi[f];
  const sc = yScale(lo, hi, m.log);
  ctx.save(); rr(ctx, PANEL.x + 2, PANEL.y + 70, PANEL.w - 4, PANEL.h - 72, 26); ctx.clip();
  grid(ctx, sc, X.on('prices') ? kmoney : null, PANEL.x + 14, PANEL.x + PANEL.w - 14);
  yearLabels(ctx, m.yt, Xi, Math.max(0, u), X.on('years') ? 1 : 0);
  dashed(ctx, sc.y(1000), X0, X1 + 170, 'rgba(251,191,36,0.9)', '');
  // lines: the leader drawn last (on top)
  const order = S.map((_, j) => j).sort((a, b) => m.ranks[b][f] - m.ranks[a][f]);
  for (const j of order) drawLine(ctx, S[j], u, Xi, sc.y, A[j].color, j === m.winner && done ? 8 : 6);
  // value tags at the tips, pushed apart so they never overlap
  const tips = S.map((s, j) => ({ j, x: Xi(u), y: sc.y(interp(s, u)), v: interp(s, u) }));
  for (const p of tips) tipDot(ctx, p.x, p.y, A[p.j].color, t);
  const tags = X.on('tags') ? [...tips].sort((a, b) => a.y - b.y) : [];
  const H = 46, G = 6;
  for (let i = 0; i < tags.length; i++) tags[i].ty = clamp(tags[i].y, PLOT.top + H / 2, PLOT.bottom - H / 2);
  for (let i = 1; i < tags.length; i++) tags[i].ty = Math.max(tags[i].ty, tags[i - 1].ty + H + G);
  const over = tags.length ? tags[tags.length - 1].ty - (PLOT.bottom - H / 2) : 0;
  if (over > 0) { tags[tags.length - 1].ty -= over; for (let i = tags.length - 2; i >= 0; i--) tags[i].ty = Math.min(tags[i].ty, tags[i + 1].ty - H - G); }
  ctx.font = F(900, 30);
  for (const p of tags) {
    const label = kmoney(p.v), w = ctx.measureText(label).width + 26, x = p.x + 18;
    pill(ctx, x, p.ty - H / 2, w, H, A[p.j].color);
    text(ctx, label, x + w / 2, p.ty + 11, F(900, 30), '#0B1222');
  }
  ctx.restore();
  // lead change flash
  if (X.on('newLeader')) for (const lt of m.leadTimes) if (t >= lt && t < lt + 0.9) {
    const a = win(t, lt, lt + 0.9, 0.15), s = 0.8 + 0.2 * outBack((t - lt) / 0.25);
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(MID, CAP.y); ctx.scale(s, s);
    pill(ctx, -170, -30, 340, 60, 'rgba(251,191,36,0.95)'); text(ctx, X.say('newLeader'), 0, 12, F(900, 32), '#111827', 'center', 1, '2px', 320);
    ctx.restore();
  }

  // ── leaderboard (bottom box) → lesson ──
  const lessonA = sm((t - T.lesson) / 0.3);
  capBox(ctx, 1, lessonA);
  const boardA = 1 - lessonA;
  if (boardA > 0 && X.on('board')) {
    ctx.save(); ctx.globalAlpha *= boardA;
    const k = S.length, rowH = Math.min(84, 290 / k), y0 = CAP.y + (CAP.h - rowH * k) / 2;
    const vals = S.map(s => interp(s, u)), top = Math.max(...vals);
    const BX = 330, BW = 340;
    S.forEach((_, j) => {
      const r = m.ranks[j][f], y = y0 + r * rowH + rowH / 2, lead = Math.round(r) === 0;
      text(ctx, lead ? '👑' : String(Math.round(r) + 1), PANEL.x + 46, y + 14, F(900, 38), COL.muted, 'center');
      text(ctx, A[j].name, PANEL.x + 82, y + 14, F(800, 40), COL.white, 'left', 1, '0px', BX - PANEL.x - 92);
      const w = Math.max(8, BW * (m.log ? Math.log10(vals[j] / (lo * 0.9)) / Math.log10(top / (lo * 0.9)) : vals[j] / top));
      rr(ctx, BX, y - 18, w, 36, 18); ctx.fillStyle = A[j].color; ctx.globalAlpha = boardA * (lead ? 1 : 0.75); ctx.fill(); ctx.globalAlpha = boardA;
      text(ctx, money(vals[j]), PANEL.x + PANEL.w - 28, y + 15, F(900, 42), A[j].color, 'right', 1, '0px', 220);
      if (done && X.on('mult')) { const inside = w > 120; text(ctx, multText(m.finals[j]), inside ? BX + w - 14 : BX + w + 12, y + 11, F(900, 30), inside ? '#0B1222' : COL.white, inside ? 'right' : 'left', sm((t - T.end - 0.4) / 0.3)); }
    });
    ctx.restore();
  }
  lesson(ctx, t, T.lesson, X, wc);
  endScreen(ctx, t, T.cta, END_LINES(X));
  disclaimer(ctx, X);
  ctx.restore();
  // flash at the finish
  const fl = t >= T.end ? 0.35 * Math.exp(-(t - T.end) / 0.12) : 0;
  if (fl > 0.005) { ctx.fillStyle = `rgba(255,255,255,${fl})`; ctx.fillRect(0, 0, LW, LH); }
}

// ════════════════════════════════════════════════════════════════════════════
// 💰 $1,000 IF
// ════════════════════════════════════════════════════════════════════════════
const KT = { go: 2.2, end: 12.8, final: 12.8, lesson: 15.8, cta: 18.2, loop: 19.6, total: 20.1 };
function thousandModel(ep, data) {
  const T = KT, NF = Math.round(T.total * FPS);
  const a = data.assets[ep.key];
  const s = seriesOf(data, ep.key, ep.start, ep.end || data.end).map((c, _, x) => 1000 * c / x[0]);
  const n = s.length;
  const uAt = t => (n - 1) * clamp((t - T.go) / (T.end - T.go), 0, 1);
  const valueAt = u => interp(s, u);
  const hiAt = f => { const u = uAt(f / FPS + 0.35); let h = 1000; for (let i = 0; i <= Math.floor(u); i++) h = Math.max(h, s[i]); return Math.max(h, valueAt(u)) * 1.1; };
  const camHi = glide(NF, hiAt, 0.18);
  let ip = 0, il = 0; s.forEach((v, i) => { if (v > s[ip]) ip = i; if (v < s[il]) il = i; });
  // running drop from the best value so far (for "biggest drop so far")
  const dd = []; let pk = s[0], worst = 0; for (const v of s) { pk = Math.max(pk, v); worst = Math.min(worst, v / pk - 1); dd.push(worst); }
  const fin = s[n - 1], up = fin >= 1000;
  return { kind: 'thousand', ep, T, NF, a, s, n, uAt, valueAt, camHi, ip, il, dd, fin, up, yt: yearTicks(ep.start, n) };
}

function drawThousand(ctx, t, m, n0, X) {
  const { ep, T, a, s, n } = m;
  const f = clamp(Math.round(t * FPS), 0, m.NF), u = m.uAt(t), v = m.valueAt(u);
  const gain = v >= 1000, col = gain ? COL.green : COL.red, rgb = gain ? '34,197,94' : '239,68,68';
  const final = t >= T.final, fc = m.up ? COL.green : COL.red;
  background(ctx, t < T.go ? hexRGB(a.color) : rgb, t < T.go ? 0.08 : 0.06 + 0.06 * Math.min(1, Math.abs(Math.log10(v / 1000))));
  let sx = 0, sy = 0;
  if (final) { const d = t - T.final, amp = 14 * Math.exp(-d / 0.09) * (m.up ? 0.4 : 1); sx = amp * Math.sin(2 * Math.PI * 23 * d); sy = amp * Math.cos(2 * Math.PI * 19 * d); }
  ctx.save(); ctx.translate(Math.round(sx), Math.round(sy));

  if (X.on('badge')) badge(ctx, X.say('badge'));
  // ── top: the hook → the live counter ──
  const goA = sm((t - T.go) / 0.35);
  if (goA < 1) {
    ctx.save(); ctx.globalAlpha *= 1 - goA;
    if (X.on('hook1')) text(ctx, X.say('hook1'), MID, 262, F(700, 56), COL.white, 'center', 1, '0px', 900);
    if (X.on('hookName')) rich(ctx, [{ text: X.say('hookName'), font: F(900, 118), color: a.color, glow: `rgba(${hexRGB(a.color)},0.6)`, blur: 30 }], MID, 380, 900);
    if (X.on('hookWhen')) text(ctx, X.say('hookWhen'), MID, 456, F(800, 54), COL.amber, 'center', 1, '0px', 900);
    ctx.restore();
  }
  if (goA > 0) {
    ctx.save(); ctx.globalAlpha *= goA;
    if (X.on('topLine')) text(ctx, X.say('topLine'), MID, 248, F(800, 46), COL.muted, 'center', 1, '0px', 900);
    const pop = final ? 1.12 - 0.12 * outBack((t - T.final) / 0.45) : 1;
    ctx.save(); ctx.translate(MID, 395); ctx.scale(pop, pop); ctx.translate(-MID, -395);
    if (X.on('counter')) rich(ctx, [{ text: money(v), font: F(900, 150), color: col, glow: `rgba(${rgb},0.65)`, blur: 30 }], MID, 395, 900);
    ctx.restore();
    if (!final) { if (X.on('date')) text(ctx, `📅 ${dateAt(ep.start, Math.round(u))}`, MID, 476, F(800, 48), COL.white, 'center', 0.9, '0px', 900); }
    else if (X.on('result')) text(ctx, X.say('result'), MID, 480, F(900, 54), fc, 'center', sm((t - T.final - 0.2) / 0.3), '0px', 900);
    ctx.restore();
  }

  // ── chart ──
  panel(ctx);
  if (X.on('panelLabel')) text(ctx, X.say('panelLabel'), PANEL.x + 26, PANEL.y + 48, F(700, 24), COL.muted, 'left', 1, '2px', 640);
  const X0 = PANEL.x + 24, X1 = PANEL.x + PANEL.w - 24;
  const Xi = i => X0 + (X1 - X0) * i / (n - 1);
  const sc = yScale(0, m.camHi[f], false);
  ctx.save(); rr(ctx, PANEL.x + 2, PANEL.y + 70, PANEL.w - 4, PANEL.h - 72, 26); ctx.clip();
  grid(ctx, sc, X.on('prices') ? kmoney : null, PANEL.x + 14, PANEL.x + PANEL.w - 14);
  yearLabels(ctx, m.yt, Xi, u, X.on('years') ? 1 : 0);
  dashed(ctx, sc.y(1000), X0, X1, 'rgba(251,191,36,0.9)', X.on('baseLine') ? X.say('baseLine') : '');
  // area: green above $1,000, red below
  const k = Math.floor(u);
  const path = () => { ctx.beginPath(); ctx.moveTo(Xi(0), sc.y(s[0])); for (let i = 1; i <= k; i++) ctx.lineTo(Xi(i), sc.y(s[i])); if (u > k) ctx.lineTo(Xi(u), sc.y(v)); };
  const yb = sc.y(1000);
  for (const [c, clipTop] of [['34,197,94', true], ['239,68,68', false]]) {
    ctx.save(); ctx.beginPath(); if (clipTop) ctx.rect(0, 0, LW, yb); else ctx.rect(0, yb, LW, LH); ctx.clip();
    path(); ctx.lineTo(Xi(u), yb); ctx.lineTo(Xi(0), yb); ctx.closePath();
    const g = ctx.createLinearGradient(0, clipTop ? PLOT.top : PLOT.bottom, 0, yb); g.addColorStop(0, `rgba(${c},0.32)`); g.addColorStop(1, `rgba(${c},0.04)`);
    ctx.fillStyle = g; ctx.fill(); ctx.restore();
  }
  drawLine(ctx, s, u, Xi, sc.y, '#F8FAFC', 5);
  // the top and the bottom, marked once the line has passed them
  const mark = (i, label, c, above) => {
    const a2 = sm((u - i) / 3) * (1 - sm((t - T.cta) / 0.25));
    if (a2 <= 0 || i === 0 || !X.on('marks')) return;
    const x = Xi(i), y = sc.y(s[i]);
    ctx.save(); ctx.globalAlpha *= a2; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.stroke();
    ctx.font = F(800, 26); const w = ctx.measureText(label).width + 24;
    const px = clamp(x - w / 2, PANEL.x + 12, PANEL.x + PANEL.w - 12 - w), py = above ? Math.max(PLOT.top - 8, y - 62) : Math.min(PLOT.bottom - 32, y + 20);
    pill(ctx, px, py, w, 42, 'rgba(3,5,10,0.8)', c); text(ctx, label, px + w / 2, py + 30, F(800, 26), c);
    ctx.restore();
  };
  if (m.ip > 0 && s[m.ip] > 1000 * 1.05) mark(m.ip, `Top ${kmoney(s[m.ip])} · ${dateAt(ep.start, m.ip)}`, COL.green, true);
  if (m.il > 0 && s[m.il] < 1000 * 0.95) mark(m.il, `Low ${kmoney(s[m.il])} · ${dateAt(ep.start, m.il)}`, COL.red, false);
  tipDot(ctx, Xi(u), sc.y(v), col, t);
  ctx.restore();

  // ── bottom box: running stats → the result → the lesson ──
  const lessonA = sm((t - T.lesson) / 0.3);
  capBox(ctx, 1, lessonA);
  const runA = win(t, -1, T.final, 0.25);
  if (runA > 0) {
    const ddv = m.dd[Math.min(m.n - 1, Math.floor(u))];
    if (t < T.go && X.on('guessAsk')) {
      const [g1 = '', g2 = ''] = X.say('guessAsk').split('\n');
      text(ctx, g1, MID, CAP.y + (g2 ? 130 : 170), F(800, 58), COL.white, 'center', runA * (1 - goA), '0px', 860);
      if (g2) text(ctx, g2, MID, CAP.y + 210, F(800, 58), COL.amber, 'center', runA * (1 - goA), '0px', 860);
    }
    if (goA > 0) {
      let best = 1000; for (let i = 0; i <= Math.floor(u); i++) best = Math.max(best, s[i]); best = Math.max(best, v);
      if (X.on('highLabel')) text(ctx, X.say('highLabel'), MID - 222, CAP.y + 96, F(700, 34), COL.muted, 'center', runA * goA, '0px', 420);
      if (X.on('stats')) text(ctx, kmoney(best), MID - 222, CAP.y + 178, F(900, 76), COL.green, 'center', runA * goA, '0px', 400);
      if (X.on('dropLabel')) text(ctx, X.say('dropLabel'), MID + 222, CAP.y + 96, F(700, 34), COL.muted, 'center', runA * goA, '0px', 420);
      if (X.on('stats')) text(ctx, ddv < -0.005 ? `−${Math.round(-ddv * 100)}%` : '0%', MID + 222, CAP.y + 178, F(900, 76), COL.red, 'center', runA * goA, '0px', 400);
      if (X.on('heldAsk')) text(ctx, X.say('heldAsk'), MID, CAP.y + 268, F(700, 40), COL.white, 'center', runA * goA * 0.85, '0px', 860);
    }
  }
  const resA = win(t, T.final, T.lesson, 0.25);
  if (resA > 0) {
    if (X.on('resDates')) text(ctx, X.say('resDates'), MID, CAP.y + 84, F(700, 40), COL.muted, 'center', resA, '0px', 860);
    const glowC = m.up ? 'rgba(34,197,94,0.6)' : 'rgba(239,68,68,0.6)';
    if (X.on('resMoney')) {
      ctx.save(); ctx.globalAlpha *= resA;
      if (X.own('resMoney')) rich(ctx, [{ text: X.say('resMoney'), font: F(900, 74), color: fc, glow: glowC, blur: 20 }], MID, CAP.y + 184, 860);
      else rich(ctx, [{ text: '$1,000', font: F(900, 74), color: COL.white }, { text: '  →  ', font: F(700, 62), color: COL.muted },
        { text: money(m.fin), font: F(900, 74), color: fc, glow: glowC, blur: 20 }], MID, CAP.y + 184, 860);
      ctx.restore();
    }
    if (X.on('resNote')) text(ctx, X.say('resNote'), MID, CAP.y + 266, F(700, 38), COL.amber, 'center', resA * sm((t - T.final - 0.5) / 0.3), '0px', 860);
  }
  lesson(ctx, t, T.lesson, X, fc);
  endScreen(ctx, t, T.cta, END_LINES(X));
  disclaimer(ctx, X);
  ctx.restore();
  const fl = final ? 0.4 * Math.exp(-(t - T.final) / 0.12) : 0;
  if (fl > 0.005) { ctx.fillStyle = `rgba(255,255,255,${fl})`; ctx.fillRect(0, 0, LW, LH); }
}

// ════════════════════════════════════════════════════════════════════════════
// 🤔 GUESS THE MARKET
// ════════════════════════════════════════════════════════════════════════════
const GT = { draw0: 0.4, draw1: 6.4, opts: 2.4, count: 6.8, reveal: 9.8, fact: 13.4, cta: 16.4, loop: 18.4, total: 18.9 };
function guessModel(ep, data) {
  const T = GT, NF = Math.round(T.total * FPS);
  const a = data.assets[ep.key], s = seriesOf(data, ep.key, ep.start), n = s.length;
  let lo = Infinity, hi = -Infinity; for (const v of s) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const pad = (hi - lo) * 0.08;
  const uAt = t => (n - 1) * outCubic(clamp((t - T.draw0) / (T.draw1 - T.draw0), 0, 1) * 0.6 + 0.4 * clamp((t - T.draw0) / (T.draw1 - T.draw0), 0, 1));
  const optTimes = [0, 1, 2, 3].map(i => T.opts + 0.35 * i);
  return { kind: 'guess', ep, T, NF, a, s, n, uAt, lo: Math.max(0, lo - pad), hi: hi + pad, optTimes, opts: ep.options.map(k => data.assets[k]), yt: yearTicks(ep.start, n) };
}

function drawGuess(ctx, t, m, n0, X) {
  const { ep, T, a, s, n } = m;
  const u = m.uAt(t), rev = t >= T.reveal, ra = sm((t - T.reveal) / 0.4);
  background(ctx, rev ? hexRGB(a.color) : '56,189,248', rev ? 0.06 + 0.08 * ra : 0.08);
  const punch = rev ? 0.03 * Math.exp(-(t - T.reveal) / 0.14) : 0;
  ctx.save(); if (punch > 0.0005) { ctx.translate(MID, 860); ctx.scale(1 + punch, 1 + punch); ctx.translate(-MID, -860); }

  if (X.on('badge')) badge(ctx, X.say('badge'));
  if (ra < 1) {
    ctx.save(); ctx.globalAlpha *= 1 - ra;
    const beat = t >= T.count ? 1 + 0.03 * Math.sin(2 * Math.PI * 1.6 * (t - T.count)) : 1;
    ctx.save(); ctx.translate(MID, 310); ctx.scale(beat, beat); ctx.translate(-MID, -310);
    if (X.on('question')) text(ctx, X.say('question'), MID, 310, F(900, 84), COL.white, 'center', 1, '0px', 900);
    ctx.restore();
    if (X.on('hidden')) text(ctx, X.say('hidden'), MID, 392, F(700, 46), COL.amber, 'center', 1, '0px', 900);
    if (X.on('commentAsk')) text(ctx, X.say('commentAsk'), MID, 464, F(800, 46), COL.white, 'center', 0.9, '0px', 900);
    ctx.restore();
  }
  if (ra > 0) {
    const sc = 1.15 - 0.15 * outBack((t - T.reveal) / 0.45);
    ctx.save(); ctx.globalAlpha *= ra; ctx.translate(MID, 330); ctx.scale(sc, sc); ctx.translate(-MID, -330);
    if (X.on('answer')) rich(ctx, [{ text: X.say('answer'), font: F(900, 130), color: COL.white, glow: `rgba(${hexRGB(a.color)},0.8)`, blur: 34 }], MID, 330, 900);
    ctx.restore();
    if (X.on('ansDates')) text(ctx, X.say('ansDates'), MID, 418, F(700, 44), COL.muted, 'center', ra, '0px', 900);
    if (X.on('ansMove')) text(ctx, X.say('ansMove'), MID, 482, F(900, 52), a.color, 'center', sm((t - T.reveal - 0.3) / 0.3), '0px', 900);
  }

  // ── chart ──
  panel(ctx);
  const pl = rev ? 'panelName' : 'panelLabel';
  if (X.on(pl)) text(ctx, X.say(pl), PANEL.x + 26, PANEL.y + 48, F(700, 24), COL.muted, 'left', 1, '2px', 520);
  if (!rev && X.on('nameTag')) text(ctx, X.say('nameTag'), PANEL.x + PANEL.w - 26, PANEL.y + 48, F(800, 26), COL.amber, 'right', 1, '2px', 320);
  const X0 = PANEL.x + 30, X1 = PANEL.x + PANEL.w - 30;
  const Xi = i => X0 + (X1 - X0) * i / (n - 1);
  const sc = yScale(m.lo, m.hi, false);
  ctx.save(); rr(ctx, PANEL.x + 2, PANEL.y + 70, PANEL.w - 4, PANEL.h - 72, 26); ctx.clip();
  grid(ctx, sc, rev && X.on('prices') ? (INDEXES.has(ep.key) ? gridFmt(ep.key) : v => (v >= 100 ? kmoney(v) : `$${+v.toFixed(2)}`)) : null, PANEL.x + 14, PANEL.x + PANEL.w - 14, ra);
  yearLabels(ctx, m.yt, Xi, u, X.on('years') ? 1 : 0);
  // area + line: blue before the answer, the market's colour after
  const k = Math.floor(u), lc = rev ? a.color : '#93C5FD';
  ctx.beginPath(); ctx.moveTo(Xi(0), PLOT.bottom + 60);
  for (let i = 0; i <= k; i++) ctx.lineTo(Xi(i), sc.y(s[i]));
  if (u > k) ctx.lineTo(Xi(u), sc.y(interp(s, u)));
  ctx.lineTo(Xi(u), PLOT.bottom + 60); ctx.closePath();
  const ag = ctx.createLinearGradient(0, PLOT.top, 0, PLOT.bottom + 60); ag.addColorStop(0, `rgba(${hexRGB(lc)},0.24)`); ag.addColorStop(1, `rgba(${hexRGB(lc)},0)`);
  ctx.fillStyle = ag; ctx.fill();
  drawLine(ctx, s, u, Xi, sc.y, lc, 6);
  tipDot(ctx, Xi(u), sc.y(interp(s, u)), lc, t);
  ctx.restore();
  // 3-2-1
  if (t >= T.count && t < T.reveal && X.on('countdown')) {
    const i = Math.floor(t - T.count), w = (t - T.count) - i, num = 3 - i;
    const z = 0.6 + 0.4 * outBack(w / 0.3);
    ctx.save(); ctx.translate(MID, 860); ctx.scale(z, z);
    ctx.fillStyle = 'rgba(3,5,10,0.75)'; ctx.beginPath(); ctx.arc(0, 0, 104, 0, 7); ctx.fill();
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(0, 0, 88, 0, 7); ctx.stroke();
    ctx.strokeStyle = COL.amber; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, 88, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * (1 - w)); ctx.stroke();
    text(ctx, String(num), 0, 50, F(900, 140), COL.white);
    ctx.restore();
  }

  // ── bottom box: the four choices → the fact ──
  const factA = sm((t - T.fact) / 0.3);
  capBox(ctx, 1, factA);
  const optA = 1 - factA;
  if (t < T.opts && X.on('watch')) {
    const [w1 = '', w2 = ''] = X.say('watch').split('\n'), wa = optA * (1 - sm((t - T.opts + 0.3) / 0.3));
    text(ctx, w1, MID, CAP.y + (w2 ? 150 : 186), F(800, 58), COL.white, 'center', wa, '0px', 860);
    if (w2) text(ctx, w2, MID, CAP.y + 222, F(700, 46), COL.muted, 'center', wa, '0px', 860);
  }
  if (optA > 0 && X.on('options')) m.opts.forEach((o, i) => {
    const a0 = sm((t - m.optTimes[i]) / 0.25);
    if (a0 <= 0) return;
    const x = PANEL.x + 22 + (i % 2) * 444, y = CAP.y + 22 + Math.floor(i / 2) * 146, w = 420, h = 128;
    const right = i === ep.answer;
    const s0 = 0.85 + 0.15 * outBack((t - m.optTimes[i]) / 0.35);
    const pulse = !rev && t >= T.count ? 1 + 0.025 * Math.sin(2 * Math.PI * 1.6 * (t - T.count) + i) : 1;
    const big = rev && right ? 1 + 0.06 * outBack((t - T.reveal) / 0.4) : 1;
    ctx.save(); ctx.globalAlpha *= a0 * optA * (rev && !right ? 1 - 0.65 * ra : 1);
    ctx.translate(x + w / 2, y + h / 2); ctx.scale(s0 * pulse * big, s0 * pulse * big); ctx.translate(-x - w / 2, -y - h / 2);
    rr(ctx, x, y, w, h, 26);
    ctx.fillStyle = rev && right ? `rgba(34,197,94,${0.2 + 0.6 * ra})` : 'rgba(255,255,255,0.06)'; ctx.fill();
    ctx.strokeStyle = rev && right ? COL.green : 'rgba(255,255,255,0.18)'; ctx.lineWidth = rev && right ? 4 : 2; ctx.stroke();
    pill(ctx, x + 18, y + h / 2 - 34, 68, 68, rev && right ? '#FFFFFF' : 'rgba(251,191,36,0.9)');
    text(ctx, 'ABCD'[i], x + 52, y + h / 2 + 15, F(900, 42), '#0B1222');
    text(ctx, o.name + (rev && right ? ' ✓' : ''), x + 104, y + h / 2 + 16, F(800, 44), COL.white, 'left', 1, '0px', w - 120);
    ctx.restore();
  });
  lesson(ctx, t, T.fact, X, a.color, 'factTitle', 'fact');
  endScreen(ctx, t, T.cta, END_LINES(X));
  disclaimer(ctx, X);
  ctx.restore();
  const fl = rev ? 0.4 * Math.exp(-(t - T.reveal) / 0.12) : 0;
  if (fl > 0.005) { ctx.fillStyle = `rgba(255,255,255,${fl})`; ctx.fillRect(0, 0, LW, LH); }
}


// ════════════════════════════════════════════════════════════════════════════
// ⏰ RECOVERY CLOCK
// ════════════════════════════════════════════════════════════════════════════
// The high = the highest monthly close so far. Point i of the chart = the close of month from+i.
const CT = { go: 2.2, end: 13.2, final: 13.2, lesson: 16.2, cta: 18.6, loop: 20.0, total: 20.5 };
export const price = v => (v >= 1000 ? money(v) : v >= 100 ? `$${Math.round(v)}` : `$${v.toFixed(2)}`);
// the S&P 500, Nasdaq 100 and Dow are index points, not dollars
const INDEXES = new Set(['spx', 'ndx', 'dji']);
const pts = v => Math.round(v).toLocaleString('en-US');
export const priceOf = key => (INDEXES.has(key) ? pts : price);
// grid labels: $40k, $2,000, $2.50 (or 40,000 points for an index)
const gridFmt = key => (INDEXES.has(key) ? (w => (w >= 1e5 ? `${+(w / 1e3).toFixed(0)}k` : pts(w))) : (w => (w >= 1e4 ? kmoney(w) : Number.isInteger(w) ? money(w) : `$${+w.toFixed(2)}`)));
// 179 months → "14 yrs 11 mo"
export const clockText = mo => { const y = Math.floor(mo / 12), r = Math.floor(mo % 12); return y ? `${y} yr${y === 1 ? '' : 's'}${r ? ` ${r} mo` : ''}` : `${r} mo`; };
function recoveryModel(ep, data) {
  const T = CT, NF = Math.round(T.total * FPS);
  const a = data.assets[ep.key];
  const from = months(a.start, addM(ep.peak, -12)) >= 0 ? addM(ep.peak, -12) : a.start;
  // after it's back: up to 4 more months, but stop before a spike that would squash the chart
  let to = data.end;
  if (ep.back) {
    const ib0 = months(a.start, ep.back), cap = 1.3 * a.c[months(a.start, ep.peak)];
    let k = 0; while (k < 4 && ib0 + k + 1 < a.c.length && a.c[ib0 + k + 1] <= cap) k++;
    to = addM(ep.back, k);
  }
  const s = a.c.slice(months(a.start, from), months(a.start, to) + 1), n = s.length;
  const ip = months(from, ep.peak), ib = ep.back ? months(from, ep.back) : null, it = months(from, ep.trough);
  const high = s[ip];
  const uAt = t => (n - 1) * clamp((t - T.go) / (T.end - T.go), 0, 1);
  const tAt = i => T.go + (T.end - T.go) * i / (n - 1);
  // the lowest close since the high, at each point (for "biggest fall so far")
  const rm = s.map((_, i) => (i < ip ? high : Math.min(...s.slice(ip, i + 1))));
  let mx = 0; for (const v of s) mx = Math.max(mx, v);
  return {
    kind: 'recovery', ep, T, NF, a, s, n, from, end: data.end, pf: priceOf(ep.key), ip, ib, it, high, low: s[it], uAt, rm, back: ib != null, mo: ep.months,
    tPeak: tAt(ip), tBack: ib != null ? tAt(ib) : null, tRes: ib != null ? Math.max(T.final, tAt(ib) + 1.4) : T.final, sc: yScale(0, mx * 1.12, false), yt: yearTicks(from, n),
  };
}

function drawRecovery(ctx, t, m, n0, X) {
  const { ep, T, a, s, n, ip, ib, high } = m;
  const u = m.uAt(t), v = interp(s, u);
  const backNow = m.tBack != null && t >= m.tBack;
  const tHit = m.tBack ?? T.final, done = t >= tHit;          // the moment the clock stops (or the video ends with it still running)
  const el = clamp(u - ip, 0, (ib ?? n - 1) - ip);           // months since the high
  const ccol = u <= ip ? COL.white : backNow ? COL.green : COL.red, crgb = backNow ? '34,197,94' : '239,68,68';
  background(ctx, u <= ip ? hexRGB(a.color) : crgb, u <= ip ? 0.08 : 0.07 + 0.05 * clamp((ip - u) / -24, 0, 1));
  const punch = done ? 0.03 * Math.exp(-(t - tHit) / 0.14) : 0;
  ctx.save(); if (punch > 0.0005) { ctx.translate(MID, 860); ctx.scale(1 + punch, 1 + punch); ctx.translate(-MID, -860); }

  if (X.on('badge')) badge(ctx, X.say('badge'));
  // ── top: the question → the clock ──
  const goA = sm((t - T.go) / 0.35);
  if (goA < 1) {
    ctx.save(); ctx.globalAlpha *= 1 - goA;
    if (X.on('hook1')) text(ctx, X.say('hook1'), MID, 262, F(800, 52), COL.white, 'center', 1, '0px', 900);
    if (X.on('hook2')) rich(ctx, [{ text: X.say('hook2'), font: F(900, 80), color: COL.white, glow: `rgba(${hexRGB(a.color)},0.55)`, blur: 26 }], MID, 368, 900);
    if (X.on('hook3')) text(ctx, X.say('hook3'), MID, 452, F(700, 46), COL.amber, 'center', 1, '0px', 900);
    ctx.restore();
  }
  if (goA > 0) {
    ctx.save(); ctx.globalAlpha *= goA;
    if (X.on('topLine')) text(ctx, X.say('topLine'), MID, 248, F(800, 44), COL.muted, 'center', 1, '0px', 900);
    if (X.on('clock')) {
      const pop = done ? 1.12 - 0.12 * outBack((t - tHit) / 0.45) : 1, yy = Math.floor(el / 12), mm = Math.floor(el % 12);
      const glow = u > ip ? `rgba(${crgb},0.6)` : undefined;
      ctx.save(); ctx.translate(MID, 395); ctx.scale(pop, pop); ctx.translate(-MID, -395);
      rich(ctx, [{ text: String(yy), font: F(900, 150), color: ccol, glow, blur: 28 }, { text: yy === 1 ? ' yr  ' : ' yrs  ', font: F(800, 62), color: ccol },
        { text: String(mm), font: F(900, 150), color: ccol, glow, blur: 28 }, { text: ' mo', font: F(800, 62), color: ccol }], MID, 395, 900);
      ctx.restore();
    }
    if (!done) {
      if (X.on('date')) {
        const off = v / high - 1, tail = u > ip + 0.5 ? `  ·  ${off < 0 ? `−${Math.round(-off * 100)}%` : `+${Math.round(off * 100)}%`} vs the high` : '';
        text(ctx, `📅 ${labM(addM(m.from, Math.round(u)))}${tail}`, MID, 476, F(800, 46), COL.white, 'center', 0.9, '0px', 900);
      }
    } else if (X.on('result')) text(ctx, X.say('result'), MID, 480, F(900, 52), m.back ? COL.green : COL.red, 'center', sm((t - tHit - 0.2) / 0.3), '0px', 900);
    ctx.restore();
  }

  // ── chart ──
  panel(ctx);
  if (X.on('panelLabel')) text(ctx, X.say('panelLabel'), PANEL.x + 26, PANEL.y + 48, F(700, 24), COL.muted, 'left', 1, '2px', 640);
  const X0 = PANEL.x + 100, X1 = PANEL.x + PANEL.w - 30;
  const Xi = i => X0 + (X1 - X0) * i / (n - 1), sc = m.sc;
  ctx.save(); rr(ctx, PANEL.x + 2, PANEL.y + 70, PANEL.w - 4, PANEL.h - 72, 26); ctx.clip();
  grid(ctx, sc, X.on('prices') ? gridFmt(ep.key) : null, PANEL.x + 14, PANEL.x + PANEL.w - 14);
  yearLabels(ctx, m.yt, Xi, u, X.on('years') ? 1 : 0);
  const yH = sc.y(high);
  // under water: red between the line and the old high, from the high until it's back
  if (u > ip) {
    const k1 = Math.min(u, ib ?? Infinity), kf = Math.floor(k1);
    ctx.save(); ctx.beginPath(); ctx.rect(0, yH, LW, LH); ctx.clip();
    ctx.beginPath(); ctx.moveTo(Xi(ip), yH);
    for (let i = ip; i <= kf; i++) ctx.lineTo(Xi(i), sc.y(s[i]));
    if (k1 > kf) ctx.lineTo(Xi(k1), sc.y(interp(s, k1)));
    ctx.lineTo(Xi(k1), yH); ctx.closePath();
    const g = ctx.createLinearGradient(0, yH, 0, PLOT.bottom); g.addColorStop(0, 'rgba(239,68,68,0.10)'); g.addColorStop(1, 'rgba(239,68,68,0.34)');
    ctx.fillStyle = g; ctx.fill(); ctx.restore();
  }
  const hA = sm((u - ip) / 2);
  if (hA > 0) {
    // the label makes room for the green "Back" tag once it's back
    ctx.save(); ctx.globalAlpha *= hA; dashed(ctx, yH, Xi(ip), X1, 'rgba(251,191,36,0.95)', '');
    if (X.on('highLine')) text(ctx, X.say('highLine'), X1, yH - 10, F(800, 24), 'rgba(251,191,36,0.95)', 'right', 0.9 * (ib != null ? 1 - sm((u - ib + 0.5) / 1.5) : 1), '0px', 560);
    ctx.restore();
  }
  drawLine(ctx, s, u, Xi, sc.y, '#F8FAFC', 5);
  const mark = (i, label, c, above, from, at) => {
    const a2 = (at != null ? sm((t - at) / 0.4) : sm((u - from) / 2)) * (1 - sm((t - T.cta) / 0.25));
    if (a2 <= 0 || !X.on('marks')) return;
    const x = Xi(i), y = sc.y(s[i]);
    ctx.save(); ctx.globalAlpha *= a2; ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.stroke();
    ctx.font = F(800, 26); const w = ctx.measureText(label).width + 24;
    const px = clamp(x - w / 2, PANEL.x + 12, PANEL.x + PANEL.w - 12 - w), py = above ? Math.max(PLOT.top - 8, y - 62) : Math.min(PLOT.bottom - 32, y + 20);
    pill(ctx, px, py, w, 42, 'rgba(3,5,10,0.8)', c); text(ctx, label, px + w / 2, py + 30, F(800, 26), c);
    ctx.restore();
  };
  mark(ip, `Top ${m.pf(high)} · ${labM(ep.peak)}`, COL.amber, true, ip + 0.5);
  mark(m.it, `Low ${m.pf(m.low)} · ${labM(ep.trough)}`, COL.red, false, m.it + 1);
  if (ib != null) mark(ib, `Back · ${labM(ep.back)}`, COL.green, true, ib, m.tBack);
  tipDot(ctx, Xi(u), sc.y(v), u <= ip ? a.color : backNow ? COL.green : COL.red, t);
  ctx.restore();
  // the moment it's back
  if (m.tBack != null && X.on('backFlash') && t >= m.tBack && t < m.tBack + 1.4) {
    const fa = win(t, m.tBack, m.tBack + 1.4, 0.15), z = 0.8 + 0.2 * outBack((t - m.tBack) / 0.25);
    ctx.save(); ctx.globalAlpha *= fa; ctx.translate(MID, CAP.y); ctx.scale(z, z);
    ctx.font = F(900, 32); const w = Math.min(820, ctx.measureText(X.say('backFlash')).width + 60);
    pill(ctx, -w / 2, -30, w, 60, 'rgba(34,197,94,0.95)'); text(ctx, X.say('backFlash'), 0, 12, F(900, 32), '#052E16', 'center', 1, '2px', w - 30);
    ctx.restore();
  }

  // ── bottom box: the fall so far → the result → the lesson ──
  const lessonA = sm((t - T.lesson) / 0.3);
  capBox(ctx, 1, lessonA);
  const runA = win(t, -1, m.tRes, 0.25);
  if (runA > 0) {
    if (t < T.go && X.on('guessAsk')) {
      const [g1 = '', g2 = ''] = X.say('guessAsk').split('\n');
      text(ctx, g1, MID, CAP.y + (g2 ? 130 : 170), F(800, 58), COL.white, 'center', runA * (1 - goA), '0px', 860);
      if (g2) text(ctx, g2, MID, CAP.y + 210, F(800, 58), COL.amber, 'center', runA * (1 - goA), '0px', 860);
    }
    if (goA > 0) {
      const lo = Math.min(m.rm[Math.min(n - 1, Math.floor(u))], u >= ip ? v : high), fall = lo / high - 1, need = high / lo - 1;
      if (X.on('fallLabel')) text(ctx, X.say('fallLabel'), MID - 222, CAP.y + 96, F(700, 34), COL.muted, 'center', runA * goA, '0px', 420);
      if (X.on('stats')) text(ctx, fall < -0.005 ? `−${Math.round(-fall * 100)}%` : '0%', MID - 222, CAP.y + 178, F(900, 76), COL.red, 'center', runA * goA, '0px', 400);
      if (X.on('needLabel')) text(ctx, X.say('needLabel'), MID + 222, CAP.y + 96, F(700, 34), COL.muted, 'center', runA * goA, '0px', 420);
      if (X.on('stats')) text(ctx, need > 0.005 ? `+${Math.round(need * 100).toLocaleString('en-US')}%` : '0%', MID + 222, CAP.y + 178, F(900, 76), COL.amber, 'center', runA * goA, '0px', 400);
      if (X.on('rule')) text(ctx, X.say('rule'), MID, CAP.y + 268, F(700, 38), COL.white, 'center', runA * goA * 0.85, '0px', 860);
    }
  }
  const resA = win(t, m.tRes, T.lesson, 0.25);
  if (resA > 0) {
    const fc = m.back ? COL.green : COL.red;
    if (X.on('resDates')) text(ctx, X.say('resDates'), MID, CAP.y + 84, F(700, 40), COL.muted, 'center', resA, '0px', 860);
    if (X.on('resTime')) { ctx.save(); ctx.globalAlpha *= resA; rich(ctx, [{ text: X.say('resTime'), font: F(900, 80), color: fc, glow: m.back ? 'rgba(34,197,94,0.6)' : 'rgba(239,68,68,0.6)', blur: 20 }], MID, CAP.y + 186, 860); ctx.restore(); }
    if (X.on('resNote')) text(ctx, X.say('resNote'), MID, CAP.y + 266, F(700, 38), COL.amber, 'center', resA * sm((t - m.tRes - 0.5) / 0.3), '0px', 860);
  }
  lesson(ctx, t, T.lesson, X, m.back ? COL.green : COL.red);
  endScreen(ctx, t, T.cta, END_LINES(X));
  disclaimer(ctx, X);
  ctx.restore();
  const fl = done ? 0.4 * Math.exp(-(t - tHit) / 0.12) : 0;
  if (fl > 0.005) { ctx.fillStyle = `rgba(255,255,255,${fl})`; ctx.fillRect(0, 0, LW, LH); }
}


// Your own Recovery Clock: the month you pick is "the high"; the clock runs until a close is back above it.
export function recoveryStats(data, key, peak) {
  const a = data.assets[key], c = a.c, ip = months(a.start, peak);
  if (ip < 0 || ip >= c.length - 1) return null;
  let ib = null; for (let i = ip + 1; i < c.length; i++) if (c[i] >= c[ip]) { ib = i; break; }
  const seg = c.slice(ip, ib ?? c.length), it = ip + seg.indexOf(Math.min(...seg));
  return {
    high: c[ip], trough: addM(a.start, it), low: c[it], dd: Math.round((c[it] / c[ip] - 1) * 100), need: Math.round((c[ip] / c[it] - 1) * 100),
    back: ib != null ? addM(a.start, ib) : null, months: (ib ?? c.length - 1) - ip, below: ib != null ? null : Math.round((1 - c[c.length - 1] / c[ip]) * 100),
  };
}

// ════════════════════════════════════════════════════════════════════════════
// 📖 STORY
// ════════════════════════════════════════════════════════════════════════════
// ep.chart: { key, start, end } (monthly closes in the data file), { name, color, lab[], s[], src } (an
// embedded series, e.g. weekly), or null (no price series exists: a timeline instead).
// ep.beats: [{ i (point on the chart) | when (timeline), text, n? }]; ep.counter: { kind: price | change | beats }.
// The chart moves from beat to beat with equal time for each caption, easing into every beat.
const ST = { go: 2.2, end: 17.0, final: 17.0, lesson: 19.6, cta: 22.4, loop: 23.8, total: 24.3 };
export const STORY_BEATS = 6;
function storyChart(ep, data) {
  const c = ep.chart;
  if (!c) return null;
  if (c.key) {
    const a = data.assets[c.key], s = a.c.slice(months(a.start, c.start), months(a.start, c.end || data.end) + 1);
    return { name: a.name, color: a.color, s, lab: s.map((_, i) => labM(addM(c.start, i))), src: `${a.name.toUpperCase()} · MONTHLY CLOSE`, pf: priceOf(c.key), gf: gridFmt(c.key), monthly: c.start };
  }
  return { name: c.name, color: c.color, s: c.s, lab: c.lab, src: c.src, pf: price, gf: gridFmt('') };
}
function storyModel(ep, data) {
  const T = ST, NF = Math.round(T.total * FPS);
  const ch = storyChart(ep, data), beats = ep.beats.slice(0, STORY_BEATS), B = beats.length;
  const n = ch ? ch.s.length : B;
  const bi = beats.map((b, k) => (ch ? clamp(Math.round(b.i ?? 0), 0, n - 1) : k));
  // knots: the start, every beat, the end; equal time for each step (a short pause where the chart
  // does not move, e.g. a caption on the very first point, so it never stands still for long)
  const knots = [0, ...bi, n - 1];
  const w = knots.map((x, k) => (k === 0 ? 0 : x === knots[k - 1] ? 0.4 : 1)), W = w.reduce((a, b) => a + b, 0);
  let acc = 0;
  const tk = w.map(v => { acc += v; return T.go + (T.end - T.go) * acc / W; });
  const uAt = t => {
    if (t <= tk[0]) return 0;
    for (let k = 1; k < knots.length; k++) if (t <= tk[k]) return knots[k - 1] + (knots[k] - knots[k - 1]) * sm((t - tk[k - 1]) / (tk[k] - tk[k - 1]));
    return n - 1;
  };
  const bt = beats.map((_, k) => tk[k + 1]);                    // when each caption comes in
  let lo = 0, hi = 1, sc = null;
  if (ch) { lo = Math.min(...ch.s); hi = Math.max(...ch.s); const pad = (hi - lo) * 0.1 || hi * 0.1; sc = yScale(Math.max(0, lo - pad), hi + pad, false); }
  // x labels: years for long charts, months for short ones
  let xt = [];
  if (ch?.monthly) xt = yearTicks(ch.monthly, n);
  else if (ch) {
    const firsts = []; let last = '';
    ch.lab.forEach((l, i) => { const k = l.slice(0, 3) + l.slice(-4); if (k !== last) { firsts.push([i, l.slice(0, 3)]); last = k; } });
    const step = Math.ceil(firsts.length / 6); xt = firsts.filter((_, j) => j % step === 0 && firsts[j][0] > 0);
  }
  const nb = beats.map(b => (typeof b.n === 'number' ? b.n : null));
  return { kind: 'story', ep, T, NF, ch, n, beats, B, bi, bt, uAt, sc, xt, nb, cnt: ep.counter || { kind: ch ? 'price' : 'beats' } };
}
const beatAt = (m, t) => { let k = -1; m.bt.forEach((b, j) => { if (t >= b - 0.05) k = j; }); return k; };
// the big counter: the price on the chart, the % since the start, or the numbers set on the beats (ticking)
function storyCounter(m, t, u) {
  const c = m.cnt;
  // green while it is up from the start and near its high so far; red once it is 10% or more below that high
  const down = v => v < m.ch.s[0] || v < 0.9 * Math.max(...m.ch.s.slice(0, Math.floor(u) + 1), v);
  if (c.kind === 'price' && m.ch) { const v = interp(m.ch.s, u); return { text: m.ch.pf(v), col: down(v) ? COL.red : COL.green }; }
  if (c.kind === 'change' && m.ch) { const x = interp(m.ch.s, u) / m.ch.s[0] - 1; return { text: `${x >= 0 ? '+' : '−'}${Math.abs(Math.round(x * 100))}%`, col: x >= 0 ? COL.green : COL.red }; }
  // a beat can show words instead ("Pennies"); before the first number, the timeline shows the date
  const k = beatAt(m, t);
  if (k >= 0 && m.beats[k].big) return { text: m.beats[k].big, col: COL.red };
  let prev = null, cur = null, t0 = 0;
  m.bt.forEach((b, j) => { if (m.nb[j] != null && t >= b - 0.05) { prev = cur; cur = m.nb[j]; t0 = b; } });
  if (cur == null) return k >= 0 && !m.ch ? { text: m.beats[k].when || '', col: COL.white, when: true } : null;
  const v = (prev ?? 0) + (cur - (prev ?? 0)) * sm((t - t0) / 0.9), dec = c.dec ?? 0;
  return { text: `${c.pre ?? ''}${v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })}${c.suf ?? ''}`, col: COL.amber };
}

function drawStory(ctx, t, m, n0, X) {
  const { ep, T, ch, n } = m;
  const u = m.uAt(t), k = beatAt(m, t), col = ch?.color || '#FBBF24';
  background(ctx, hexRGB(col), 0.08);
  const pulse = k >= 0 ? 0.02 * Math.exp(-(t - m.bt[k]) / 0.14) : 0;
  ctx.save(); if (pulse > 0.0005) { ctx.translate(MID, 860); ctx.scale(1 + pulse, 1 + pulse); ctx.translate(-MID, -860); }

  if (X.on('badge')) badge(ctx, X.say('badge'));
  // ── top: the title → the counter ──
  const goA = sm((t - T.go) / 0.35);
  if (goA < 1) {
    ctx.save(); ctx.globalAlpha *= 1 - goA;
    if (X.on('title')) {
      const ls = X.say('title').split('\n').flatMap(l => wrap(ctx, l, F(900, 76), 880)).slice(0, 2);
      ls.forEach((l, i) => rich(ctx, [{ text: l, font: F(900, 76), color: COL.white, glow: `rgba(${hexRGB(col)},0.5)`, blur: 24 }], MID, (ls.length > 1 ? 300 : 340) + i * 86, 900));
    }
    if (X.on('hookSub')) text(ctx, X.say('hookSub'), MID, 466, F(700, 46), COL.amber, 'center', 1, '0px', 900);
    ctx.restore();
  }
  if (goA > 0) {
    ctx.save(); ctx.globalAlpha *= goA;
    if (X.on('topLine')) text(ctx, X.say('topLine'), MID, 248, F(800, 44), COL.muted, 'center', 1, '0px', 900);
    const c = storyCounter(m, t, u);
    if (c && X.on('counter')) {
      const pop = 1 + 0.08 * (k >= 0 ? Math.exp(-(t - m.bt[k]) / 0.18) : 0);
      ctx.save(); ctx.translate(MID, 395); ctx.scale(pop, pop); ctx.translate(-MID, -395);
      rich(ctx, [{ text: c.when ? X.say(`when${k + 1}`) : c.text, font: F(900, c.when ? 110 : 140), color: c.col, glow: `rgba(${hexRGB(c.col.startsWith('#') ? c.col : '#FBBF24')},0.55)`, blur: 28 }], MID, 395, 900);
      ctx.restore();
    }
    if (X.on('counterLine')) {
      const line = ch ? `📅 ${ch.lab[Math.round(u)]}` : m.cnt.kind === 'beats' && X.on('counterLabel') && c && !c.when && !(k >= 0 && m.beats[k].big) ? X.say('counterLabel') : '';
      text(ctx, line, MID, 476, F(800, 46), COL.white, 'center', 0.9, '0px', 900);
    }
    ctx.restore();
  }

  // ── chart (or the timeline) ──
  panel(ctx);
  if (X.on('panelLabel')) text(ctx, X.say('panelLabel'), PANEL.x + 26, PANEL.y + 48, F(700, 24), COL.muted, 'left', 1, '2px', 860);
  ctx.save(); rr(ctx, PANEL.x + 2, PANEL.y + 70, PANEL.w - 4, PANEL.h - 72, 26); ctx.clip();
  if (ch) {
    const X0 = PANEL.x + 100, X1 = PANEL.x + PANEL.w - 40, Xi = i => X0 + (X1 - X0) * i / Math.max(1, n - 1), sc = m.sc;
    grid(ctx, sc, X.on('prices') ? ch.gf : null, PANEL.x + 14, PANEL.x + PANEL.w - 14);
    if (X.on('years')) for (const [i, l] of m.xt) {
      const x = Math.round(Xi(i)) + 0.5;
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.beginPath(); ctx.moveTo(x, PLOT.top - 10); ctx.lineTo(x, PLOT.bottom + 8); ctx.stroke(); ctx.restore();
      if (i <= u + 0.5) text(ctx, l, x, PANEL.y + PANEL.h - 22, F(700, 26), COL.muted, 'center');
    }
    const kf = Math.floor(u);
    ctx.beginPath(); ctx.moveTo(Xi(0), PLOT.bottom + 60);
    for (let i = 0; i <= kf; i++) ctx.lineTo(Xi(i), sc.y(ch.s[i]));
    if (u > kf) ctx.lineTo(Xi(u), sc.y(interp(ch.s, u)));
    ctx.lineTo(Xi(u), PLOT.bottom + 60); ctx.closePath();
    const ag = ctx.createLinearGradient(0, PLOT.top, 0, PLOT.bottom + 60); ag.addColorStop(0, `rgba(${hexRGB(col)},0.22)`); ag.addColorStop(1, `rgba(${hexRGB(col)},0)`);
    ctx.fillStyle = ag; ctx.fill();
    drawLine(ctx, ch.s, u, Xi, sc.y, col, 6);
    // a numbered dot on the chart for each beat already reached
    if (X.on('dots')) m.bi.forEach((i, j) => {
      const a2 = sm((t - m.bt[j]) / 0.3) * (1 - sm((t - T.cta) / 0.25));
      if (a2 <= 0) return;
      const x = Xi(i), y = sc.y(ch.s[i]), z = 1 + 0.4 * Math.exp(-(t - m.bt[j]) / 0.15), above = y > PLOT.top + 80;
      ctx.save(); ctx.globalAlpha *= a2;
      ctx.strokeStyle = COL.amber; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 10 * z, 0, 7); ctx.stroke();
      const by = above ? y - 52 : y + 52;
      ctx.fillStyle = j === k ? COL.amber : 'rgba(3,5,10,0.85)'; ctx.beginPath(); ctx.arc(x, by, 22, 0, 7); ctx.fill();
      ctx.strokeStyle = COL.amber; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, String(j + 1), x, by + 10, F(900, 28), j === k ? '#0B1222' : COL.amber);
      ctx.restore();
    });
    tipDot(ctx, Xi(u), sc.y(interp(ch.s, u)), col, t);
  } else {
    // timeline: one row per beat, filled up to the current one
    const B = m.B, top = PANEL.y + 110, bot = PANEL.y + PANEL.h - 50, gap = (bot - top) / Math.max(1, B - 1), x = PANEL.x + 90;
    ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke();
    const fillTo = top + gap * clamp(u, 0, B - 1);
    if (t > T.go) { ctx.strokeStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 14; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, fillTo); ctx.stroke(); }
    ctx.restore();
    m.beats.forEach((b, j) => {
      const y = top + gap * j, reached = t >= m.bt[j] - 0.05, cur = j === k;
      const z = cur ? 1 + 0.3 * Math.exp(-(t - m.bt[j]) / 0.15) : 1;
      ctx.save(); ctx.fillStyle = reached ? (cur ? COL.amber : col) : 'rgba(255,255,255,0.15)';
      ctx.beginPath(); ctx.arc(x, y, (cur ? 20 : 13) * z, 0, 7); ctx.fill(); ctx.restore();
      if (X.on('years')) text(ctx, X.say(`when${j + 1}`), x + 50, y + 14, F(cur ? 900 : 700, cur ? 44 : 36), reached ? (cur ? COL.white : COL.muted) : 'rgba(148,163,184,0.35)', 'left', 1, '0px', PANEL.w - 160);
    });
  }
  ctx.restore();

  // ── bottom box: the caption for this beat → the lesson ──
  const lessonA = sm((t - T.lesson) / 0.3);
  capBox(ctx, 1, lessonA);
  const capA = 1 - lessonA;
  if (t < m.bt[0] && X.on('intro')) {
    const [g1 = '', g2 = ''] = X.say('intro').split('\n'), ia = capA * (1 - sm((t - m.bt[0] + 0.3) / 0.3));
    text(ctx, g1, MID, CAP.y + (g2 ? 150 : 186), F(800, 56), COL.white, 'center', ia, '0px', 860);
    if (g2) text(ctx, g2, MID, CAP.y + 222, F(700, 46), COL.muted, 'center', ia, '0px', 860);
  }
  if (k >= 0 && capA > 0) {
    const a = capA * sm((t - m.bt[k]) / 0.3), dy = 24 * (1 - sm((t - m.bt[k]) / 0.35));
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(0, dy);
    if (X.on('beatTag')) text(ctx, `${k + 1}/${m.B}  ·  ${ch ? ch.lab[m.bi[k]] : X.say(`when${k + 1}`)}`, MID, CAP.y + 66, F(800, 32), COL.amber, 'center', 1, '3px', 860);
    if (X.on(`beat${k + 1}`)) {
      const ls = X.say(`beat${k + 1}`).split('\n').filter(l => l.trim()).flatMap(l => wrap(ctx, l, F(800, 50), 840)).slice(0, 3);
      const y0 = CAP.y + (ls.length >= 3 ? 140 : ls.length === 2 ? 168 : 196);
      ls.forEach((l, i) => text(ctx, l, MID, y0 + i * 64, F(800, 50), COL.white, 'center', 1, '0px', 860));
    }
    ctx.restore();
  }
  lesson(ctx, t, T.lesson, X, col);
  endScreen(ctx, t, T.cta, END_LINES(X));
  disclaimer(ctx, X);
  ctx.restore();
}

// ── texts on screen: each one can be switched off, most can be rewritten ────
// Same idea as the Chart Game. def(m, n) = the words as they come (m = the model, n = video #).
// edit: 'list' = your words are used on every video of this format, 'video' = only on this one.
// sample(m) describes a switch with nothing to rewrite (numbers that move, tags, the board).
// at = a moment it's on screen (a number, or a function of the model), where = where it shows.
// lines > 1 = one line per row. keep = we recommend leaving it on. on: false = off unless you switch it on.
const raceMult = m => multText(m.finals[m.winner]);
const END = (ask, at) => [
  { id: 'endAsk', where: 'end screen, first line', at, group: 'End screen', def: () => ask, edit: 'list' },
  { id: 'endComment', where: 'end screen', at, group: 'End screen', def: () => 'Comment below 👇', edit: 'list' },
  { id: 'share', where: 'end screen', at, group: 'End screen', def: () => '📤 Send this to a friend who trades', edit: 'list' },
  { id: 'follow', where: 'end screen, last line', at, group: 'End screen', def: () => 'Follow for more 🔔', edit: 'list' },
  { id: 'disclaimer', where: 'tiny line at the very bottom', at: 1.2, group: 'Always', def: () => DISCLAIMER, edit: 'list', keep: true },
];
const PRICES = (at, what) => ({ id: 'prices', where: 'left side of the chart', at, group: 'Chart', sample: () => what });
const YEARS = at => ({ id: 'years', where: 'under the chart', at, group: 'Chart', sample: m => `${m.yt.slice(0, 3).map(y => y[1]).join(', ')}… (year labels)` });
export const TEXTS = {
  race: [
    { id: 'badge', where: 'small label at the very top', at: 1.2, group: 'Top', def: (m, n) => `🏁 MARKET RACE #${n}`, edit: 'list' },
    { id: 'title', where: 'big title at the start', at: 1.2, group: 'Top', def: m => m.ep.title, edit: 'video' },
    { id: 'sub', where: 'under the big title', at: 1.2, group: 'Top', def: m => `$1,000 in each · ${m.ep.span}`, edit: 'video' },
    { id: 'question', where: 'under that, before the race starts', at: 1.2, group: 'Top', def: () => 'Who wins? Guess now 👇', edit: 'list' },
    { id: 'date', where: 'under the title, during the race', at: 8, group: 'Top', sample: () => '📅 the date, moving with the race' },
    { id: 'winner', where: 'big line at the finish', at: 16.6, group: 'Top', def: m => `🏆 ${m.A[m.winner].name} wins!`, edit: 'video' },
    { id: 'winDates', where: 'under the winner', at: 16.6, group: 'Top', def: m => `${labM(m.ep.start)} → ${labM(m.ep.end)}`, edit: 'video' },
    { id: 'winMoney', where: 'under the dates', at: 16.6, group: 'Top', def: m => `$1,000 → ${money(m.finals[m.winner])}`, edit: 'video' },
    { id: 'panelLabel', where: 'top-left of the chart', at: 8, group: 'Chart', def: () => 'VALUE OF $1,000 · MONTHLY', edit: 'list' },
    { id: 'scale', where: 'top-right of the chart', at: 8, group: 'Chart', def: m => (m.log ? 'LOG SCALE' : 'PRICE ONLY'), edit: 'video' },
    PRICES(8, '$1,000, $2,000… (money labels)'),
    YEARS(8),
    { id: 'tags', where: 'at the end of each line', at: 8, group: 'Chart', sample: () => 'Money tags at the tip of each line' },
    { id: 'newLeader', where: 'flash when the leader changes', at: m => (m.leadTimes[0] ?? 8) + 0.3, group: 'Chart', def: () => '⚡ NEW LEADER', edit: 'list' },
    { id: 'board', where: 'bottom box, during the race', at: 8, group: 'Bottom box', sample: () => 'Leaderboard: 👑, names, bars and money' },
    { id: 'mult', where: 'on the bars at the finish', at: 16.6, group: 'Bottom box', sample: m => `${raceMult(m)} on the winner's bar (how many times the money)` },
    { id: 'lessonTitle', where: 'bottom box, near the end', at: 18.6, group: 'Bottom box', def: () => '💡 LESSON', edit: 'list' },
    { id: 'lesson', where: 'bottom box, near the end', at: 18.6, group: 'Bottom box', def: m => m.ep.lesson, edit: 'video', lines: 3 },
    ...END('Which one would you pick?', 21),
  ],
  thousand: [
    { id: 'badge', where: 'small label at the very top', at: 1.2, group: 'Top', def: (m, n) => `💰 $1,000 IF… #${n}`, edit: 'list' },
    { id: 'hook1', where: 'first line at the start', at: 1.2, group: 'Top', def: () => 'If you put $1,000 in', edit: 'list' },
    { id: 'hookName', where: 'big name at the start', at: 1.2, group: 'Top', def: m => m.a.name, edit: 'video' },
    { id: 'hookWhen', where: 'under the big name', at: 1.2, group: 'Top', def: m => `in ${longMonth(m.ep.start)}…`, edit: 'video' },
    { id: 'topLine', where: 'top line once it starts', at: 7, group: 'Top', def: m => `$1,000 in ${m.a.name} · ${labM(m.ep.start)}`, edit: 'video' },
    { id: 'counter', where: 'big number at the top', at: 7, group: 'Top', sample: () => 'The money, counting up and down' },
    { id: 'date', where: 'under the big number', at: 7, group: 'Top', sample: () => '📅 the date, moving with the chart' },
    { id: 'result', where: 'under the big number at the end', at: 14, group: 'Top', def: m => (m.fin >= 2000 ? `${multText(m.fin)} your money 🤑` : m.up ? `${multText(m.fin)} 🤑` : `Lost ${Math.round(100 - m.fin / 10)}% 😱`), edit: 'video' },
    { id: 'panelLabel', where: 'top-left of the chart', at: 7, group: 'Chart', def: m => `${m.a.name.toUpperCase()} · MONTHLY · PRICE ONLY`, edit: 'video' },
    { id: 'baseLine', where: 'on the dashed line', at: 7, group: 'Chart', def: () => '$1,000', edit: 'list' },
    PRICES(7, '$1k, $2k… (money labels)'),
    YEARS(7),
    { id: 'marks', where: 'on the chart', at: 12.4, group: 'Chart', sample: () => 'Top and Low tags (with dates)' },
    { id: 'guessAsk', where: 'bottom box at the start', at: 1.2, group: 'Bottom box', def: () => 'What is it worth\ntoday? Guess now 👇', edit: 'list', lines: 2 },
    { id: 'highLabel', where: 'bottom box, left', at: 7, group: 'Bottom box', def: () => 'Highest so far', edit: 'list' },
    { id: 'dropLabel', where: 'bottom box, right', at: 7, group: 'Bottom box', def: () => 'Biggest drop so far', edit: 'list' },
    { id: 'stats', where: 'bottom box, under those two', at: 7, group: 'Bottom box', sample: () => 'The two numbers ($ highest, −% drop)' },
    { id: 'heldAsk', where: 'bottom box, last line', at: 7, group: 'Bottom box', def: () => 'Would you have held on?', edit: 'list' },
    { id: 'resDates', where: 'bottom box at the end', at: 14, group: 'Bottom box', def: m => `${labM(m.ep.start)} → ${labM(m.ep.end)}`, edit: 'video' },
    { id: 'resMoney', where: 'bottom box at the end, big', at: 14, group: 'Bottom box', def: m => `$1,000  →  ${money(m.fin)}`, edit: 'video' },
    { id: 'resNote', where: 'bottom box at the end, small', at: 14, group: 'Bottom box', def: m => (m.up ? `On the way it fell as much as ${Math.round(-m.dd[m.n - 1] * 100)}%` : `At the worst it was ${money(m.s[m.il])}`), edit: 'video' },
    { id: 'lessonTitle', where: 'bottom box, near the end', at: 16.8, group: 'Bottom box', def: () => '💡 LESSON', edit: 'list' },
    { id: 'lesson', where: 'bottom box, near the end', at: 16.8, group: 'Bottom box', def: m => m.ep.lesson, edit: 'video', lines: 3 },
    ...END('Would you have held?', 19),
  ],
  guess: [
    { id: 'badge', where: 'small label at the very top', at: 3, group: 'Top', def: (m, n) => `🤔 GUESS THE MARKET #${n}`, edit: 'list' },
    { id: 'question', where: 'big title before the answer', at: 3, group: 'Top', def: () => 'Which market is this?', edit: 'list' },
    { id: 'hidden', where: 'under the big title', at: 3, group: 'Top', def: () => 'Name hidden · price hidden 🙈', edit: 'list' },
    { id: 'commentAsk', where: 'under that', at: 3, group: 'Top', def: () => 'Comment A, B, C or D 👇', edit: 'list' },
    { id: 'answer', where: 'big answer after 3-2-1', at: 11, group: 'Top', def: m => `${'ABCD'[m.ep.answer]}. ${m.a.name}`, edit: 'video' },
    { id: 'ansDates', where: 'under the answer', at: 11, group: 'Top', def: m => `${labM(m.ep.start)} → ${labM(m.ep.end)}`, edit: 'video' },
    { id: 'ansMove', where: 'under the dates', at: 11, group: 'Top', def: m => { const x = m.s[m.n - 1] / m.s[0]; return `${x >= 1 ? (x >= 10 ? Math.round(x).toLocaleString('en-US') : x.toFixed(1)) + '×' : '−' + Math.round((1 - x) * 100) + '%'} in ${years(m.ep.start, m.n)} years`; }, edit: 'video' },
    { id: 'panelLabel', where: 'top-left of the chart, before the answer', at: 3, group: 'Chart', def: () => '??? · MONTHLY', edit: 'list' },
    { id: 'nameTag', where: 'top-right of the chart, before the answer', at: 3, group: 'Chart', def: () => 'NAME HIDDEN 🙈', edit: 'list' },
    { id: 'panelName', where: 'top-left of the chart, after the answer', at: 11, group: 'Chart', def: m => `${m.a.name.toUpperCase()} · MONTHLY`, edit: 'video' },
    PRICES(11, 'Price labels (only after the answer)'),
    YEARS(3),
    { id: 'countdown', where: 'middle of the chart', at: 7.3, group: 'Chart', sample: () => '3 · 2 · 1 countdown' },
    { id: 'watch', where: 'bottom box at the start', at: 1, group: 'Bottom box', def: () => 'Watch the chart…\nthe choices are coming', edit: 'list', lines: 2 },
    { id: 'options', where: 'bottom box', at: 5, group: 'Bottom box', sample: m => `The 4 choices: ${m.opts.map((o, i) => `${'ABCD'[i]}. ${o.name}`).join(' · ')}` },
    { id: 'factTitle', where: 'bottom box, near the end', at: 14.6, group: 'Bottom box', def: () => '💡 DID YOU KNOW?', edit: 'list' },
    { id: 'fact', where: 'bottom box, near the end', at: 14.6, group: 'Bottom box', def: m => m.ep.fact, edit: 'video', lines: 3 },
    ...END('Did you get it right?', 17.4),
  ],
  recovery: [
    { id: 'badge', where: 'small label at the very top', at: 1.2, group: 'Top', def: (m, n) => `⏰ RECOVERY CLOCK #${n}`, edit: 'list' },
    { id: 'hook1', where: 'first line at the start', at: 1.2, group: 'Top', def: m => `${m.a.name} hit a high in ${labM(m.ep.peak)}`, edit: 'video' },
    { id: 'hook2', where: 'big question at the start', at: 1.2, group: 'Top', def: () => 'How long to get back? ⏰', edit: 'list' },
    { id: 'hook3', where: 'under the big question', at: 1.2, group: 'Top', def: () => 'Guess in the comments 👇', edit: 'list' },
    { id: 'topLine', where: 'top line once it starts', at: 8, group: 'Top', def: m => `Time since the ${labM(m.ep.peak)} high`, edit: 'video' },
    { id: 'clock', where: 'big clock at the top', at: 8, group: 'Top', sample: () => 'The clock: years and months since the high' },
    { id: 'date', where: 'under the clock', at: 8, group: 'Top', sample: () => '📅 the date and how far below the high' },
    { id: 'result', where: 'under the clock when it stops', at: m => (m.tBack ?? m.T.final) + 0.8, group: 'Top', def: m => (m.back ? 'to get back to the high ✅' : 'and still not back ⏳'), edit: 'video' },
    { id: 'panelLabel', where: 'top-left of the chart', at: 8, group: 'Chart', def: m => `${m.a.name.toUpperCase()} · MONTHLY CLOSE · PRICE ONLY`, edit: 'video' },
    { id: 'highLine', where: 'on the dashed line', at: 8, group: 'Chart', def: m => `Old high ${m.pf(m.high)}`, edit: 'video' },
    PRICES(8, 'Price labels on the left'),
    YEARS(8),
    { id: 'marks', where: 'on the chart', at: m => (m.tBack ?? m.T.final) + 0.6, group: 'Chart', sample: m => `Top, Low${m.back ? ' and Back' : ''} tags (with dates)` },
    { id: 'backFlash', where: 'flash when it gets back to the high', at: m => (m.tBack ?? 8) + 0.3, group: 'Chart', def: () => '✅ BACK TO THE HIGH', edit: 'list' },
    { id: 'guessAsk', where: 'bottom box at the start', at: 1.2, group: 'Bottom box', def: () => 'Months? Years? Decades?\nComment your guess 👇', edit: 'list', lines: 2 },
    { id: 'fallLabel', where: 'bottom box, left', at: 8, group: 'Bottom box', def: () => 'Biggest fall', edit: 'list' },
    { id: 'needLabel', where: 'bottom box, right', at: 8, group: 'Bottom box', def: () => 'Rise needed to get back', edit: 'list' },
    { id: 'stats', where: 'bottom box, under those two', at: 8, group: 'Bottom box', sample: () => 'The two numbers (−% fall, +% needed)' },
    { id: 'rule', where: 'bottom box, last line', at: 8, group: 'Bottom box', def: () => 'A −50% fall needs +100% to get back', edit: 'list' },
    { id: 'resDates', where: 'bottom box at the end', at: 15.3, group: 'Bottom box', def: m => `${labM(m.ep.peak)} → ${m.back ? labM(m.ep.back) : labM(m.end)}`, edit: 'video' },
    { id: 'resTime', where: 'bottom box at the end, big', at: 15.3, group: 'Bottom box', def: m => (m.back ? `⏰ ${clockText(m.mo)}` : `⏳ ${clockText(m.mo)}+`), edit: 'video' },
    { id: 'resNote', where: 'bottom box at the end, small', at: 15.3, group: 'Bottom box', def: m => (m.back ? `It fell ${-m.ep.dd}%, then needed +${m.ep.need.toLocaleString('en-US')}% to get back` : `Still ${m.ep.below}% below the old high`), edit: 'video' },
    { id: 'lessonTitle', where: 'bottom box, near the end', at: 17.2, group: 'Bottom box', def: () => '💡 LESSON', edit: 'list' },
    { id: 'lesson', where: 'bottom box, near the end', at: 17.2, group: 'Bottom box', def: m => m.ep.lesson, edit: 'video', lines: 3 },
    ...END('Would you have waited?', 19.4),
  ],
  story: [
    { id: 'badge', where: 'small label at the very top', at: 1.2, group: 'Top', def: (m, n) => `📖 MARKET STORY #${n}`, edit: 'list' },
    { id: 'title', where: 'big title at the start', at: 1.2, group: 'Top', def: m => m.ep.title, edit: 'video', lines: 2 },
    { id: 'hookSub', where: 'under the big title', at: 1.2, group: 'Top', def: () => 'Watch what happened 👇', edit: 'list' },
    { id: 'topLine', where: 'top line once it starts', at: m => m.bt[0] + 0.6, group: 'Top', def: m => m.ep.title.replace(/\n/g, ' '), edit: 'video' },
    { id: 'counter', where: 'big number at the top', at: m => m.bt[m.B - 1] + 0.6, group: 'Top', sample: m => (m.cnt.kind === 'beats' ? `The big number (${m.cnt.pre ?? ''}…${m.cnt.suf ?? ''}), ticking` : m.cnt.kind === 'change' ? 'The % change since the start, ticking' : 'The price, ticking with the chart') },
    { id: 'counterLine', where: 'under the big number', at: m => m.bt[0] + 0.6, group: 'Top', sample: m => (m.ch ? '📅 the date, moving with the chart' : 'The label under the number') },
    { id: 'counterLabel', where: 'under the big number', at: m => m.bt[m.B - 1] + 0.6, group: 'Top', def: m => m.cnt.label || '', edit: 'video', show: m => !m.ch && m.cnt.kind === 'beats' },
    { id: 'panelLabel', where: 'top-left of the chart', at: m => m.bt[0] + 0.6, group: 'Chart', def: m => (m.ch ? m.ch.src : 'TIMELINE'), edit: 'video' },
    { ...PRICES(8, 'Price labels on the left'), show: m => !!m.ch },
    { id: 'years', where: 'under the chart', at: 8, group: 'Chart', sample: m => (m.ch ? 'Date labels under the chart' : 'The dates on the timeline') },
    { id: 'dots', where: 'on the chart', at: m => m.bt[m.B - 1] + 0.6, group: 'Chart', sample: () => 'Numbered dots where each caption happens', show: m => !!m.ch },
    ...Array.from({ length: STORY_BEATS }, (_, j) => ({ id: `when${j + 1}`, where: `timeline, date of caption ${j + 1}`, at: m => m.bt[j] + 0.6, group: 'Chart', def: m => m.beats[j]?.when || '', edit: 'video', show: m => !m.ch && j < m.B })),
    { id: 'intro', where: 'bottom box at the start', at: 1.2, group: 'Captions (bottom box)', def: m => (m.ch ? 'A true story.\nReal dates, real prices.' : 'A true story.\nReal dates, real numbers.'), edit: 'list', lines: 2 },
    { id: 'beatTag', where: 'above each caption', at: m => m.bt[0] + 0.6, group: 'Captions (bottom box)', sample: m => `1/${m.B} · ${m.ch ? m.ch.lab[m.bi[0]] : m.beats[0].when} (step and date)` },
    ...Array.from({ length: STORY_BEATS }, (_, j) => ({ id: `beat${j + 1}`, where: `caption ${j + 1}`, at: m => m.bt[j] + 0.8, group: 'Captions (bottom box)', def: m => m.beats[j]?.text || '', edit: 'video', lines: 3, show: m => j < m.B })),
    { id: 'lessonTitle', where: 'bottom box, near the end', at: 20.6, group: 'End card', def: () => '💡 LESSON', edit: 'list' },
    { id: 'lesson', where: 'bottom box, near the end', at: 20.6, group: 'End card', def: m => m.ep.lesson, edit: 'video', lines: 3 },
    ...END('What would you have done?', 23),
  ],
};
export const textAt = (x, m) => (typeof x.at === 'function' ? x.at(m) : x.at);
export const textDefault = x => x.on !== false;
// the badge keeps its # number up to date, even in your own words
const withNo = (x, v, n) => (x.id === 'badge' ? v.replace(/#\d+/, `#${n}`) : v);
export function textWords(x, m, n, words) { return withNo(x, typeof words?.[x.id] === 'string' ? words[x.id] : x.def(m, n), n); }
function textsOf(kind, m, n, choices = {}, words = {}) {
  const on = {}, say = {};
  for (const x of TEXTS[kind]) {
    on[x.id] = typeof choices?.[x.id] === 'boolean' ? choices[x.id] : textDefault(x);
    if (x.def) say[x.id] = textWords(x, m, n, words);
  }
  return { on: id => on[id] !== false, say: id => say[id] ?? '', own: id => typeof words?.[id] === 'string' };
}

// ── the three formats ───────────────────────────────────────────────────────
const KINDS = {
  race: { model: raceModel, draw: drawRace, score: raceScore },
  thousand: { model: thousandModel, draw: drawThousand, score: thousandScore },
  guess: { model: guessModel, draw: drawGuess, score: guessScore },
  recovery: { model: recoveryModel, draw: drawRecovery, score: recoveryScore },
  story: { model: storyModel, draw: drawStory, score: storyScore },
};
const models = new Map();
export function getModel(kind, ep, data) {
  const key = `${kind}:${ep.id}`;
  if (!models.has(key)) models.set(key, KINDS[kind].model(ep, data));
  return models.get(key);
}
export const totalOf = kind => ({ race: RT, thousand: KT, guess: GT, recovery: CT, story: ST })[kind].total;

// A player for one episode on one canvas (any 9:16 size): draw(t), with a smooth loop back to frame 0.
// texts: { id: true|false } (missing = recommended); words: { id: 'your words' } (missing = the original words)
export function createShort(canvas, kind, ep, data, { n = 1, texts, words } = {}) {
  const m = getModel(kind, ep, data), K = KINDS[kind], T = m.T;
  const X = textsOf(kind, m, n, texts, words);
  const ctx = canvas.getContext('2d'), scale = canvas.width / LW;
  let first = null;
  const paint = (c, t) => { c.setTransform(scale, 0, 0, scale, 0, 0); K.draw(c, t, m, n, X); c.setTransform(1, 0, 0, 1, 0, 0); };
  const prime = () => {
    if (!first) { first = document.createElement('canvas'); first.width = canvas.width; first.height = canvas.height; }
    paint(first.getContext('2d'), 0);
  };
  return {
    total: T.total, prime,
    draw(t) {
      paint(ctx, t);
      const a = sm((t - T.loop) / (T.total - T.loop));
      if (a > 0) { if (!first) prime(); ctx.save(); ctx.globalAlpha = a; ctx.drawImage(first, 0, 0); ctx.restore(); }
    },
  };
}

export function synthShort(kind, ep, data, sr = 44100) { return KINDS[kind].score(getModel(kind, ep, data), sr); }
const buffers = new Map();
export function shortBuffer(audioCtx, kind, ep, data) {
  const key = `${kind}:${ep.id}@${audioCtx.sampleRate}`;
  if (buffers.has(key)) return buffers.get(key);
  const { L, R } = synthShort(kind, ep, data, audioCtx.sampleRate);
  const buf = audioCtx.createBuffer(2, L.length, audioCtx.sampleRate);
  buf.getChannelData(0).set(L); buf.getChannelData(1).set(R);
  buffers.set(key, buf);
  return buf;
}

// ── post texts ──────────────────────────────────────────────────────────────
const TAG = { gold: 'gold', silver: 'silver', oil: 'oil', btc: 'bitcoin', eth: 'ethereum', sol: 'solana', spx: 'sp500', ndx: 'nasdaq', dji: 'dowjones', nvda: 'nvidia', tsla: 'tesla', aapl: 'apple' };
const NOTE = 'Real past prices (monthly closes, price only: no dividends, fees or taxes). Educational only. Not investment advice.';
export function postFor(kind, ep, data, n) {
  const m = getModel(kind, ep, data);
  if (kind === 'race') {
    const names = ep.keys.map(k => data.assets[k].name);
    const titles = [
      `$1,000 in ${names.length === 2 ? names.join(' or ') : 'each'}… who wins? 🏁`,
      `${ep.title}: ${ep.span} race 🏁 #${n}`,
      `Which one made the most money? (${ep.span}) 🏁`,
    ];
    const description = `$1,000 put in each at the start of ${labM(ep.start)}, followed to the end of ${labM(ep.end)}.\n\n`
      + names.map((nm, j) => `${nm}: $1,000 → ${money(m.finals[j])}`).join('\n')
      + `\n\nWho did you pick before the end? Comment below 👇\n\n${NOTE}\n\n#investing #trading #marketrace ${ep.keys.map(k => '#' + TAG[k]).join(' ')} #shorts`;
    return { titles, description, pinned: 'Who did you think would win? 👇', igCaption: `${titles[0]}\n\n${description}` };
  }
  if (kind === 'thousand') {
    const nm = data.assets[ep.key].name;
    const titles = [
      `$1,000 in ${nm} in ${ep.when}… what is it worth now? 💰`,
      `If you bought ${nm} in ${ep.when} 😳`,
      `${nm}: $1,000 since ${labM(ep.start)} → ? 💰 #${n}`,
    ];
    const description = `$1,000 put in ${nm} at the start of ${labM(ep.start)}, followed to the end of ${labM(ep.end)}: ${money(m.fin)} (${multText(m.fin)}).\n`
      + `Highest: ${money(m.s[m.ip])} (${dateAt(ep.start, m.ip)}). Lowest: ${money(m.s[m.il])} (${dateAt(ep.start, m.il)}).\n\n`
      + `Would you have held? Comment below 👇\n\n${NOTE}\n\n#investing #trading #${TAG[ep.key]} #whatif #shorts`;
    return { titles, description, pinned: 'Would you have held through the drops? 👇', igCaption: `${titles[0]}\n\n${description}` };
  }
  if (kind === 'story') {
    const title = ep.title.replace(/\n/g, ' ');
    const titles = [`${title} 📉`, `${title} | Market Story #${n}`, `The true story: ${title}`];
    const steps = m.beats.map((b, j) => `${m.ch ? m.ch.lab[m.bi[j]] : b.when}: ${b.text}`).join('\n');
    const tags = m.ch?.name ? `#${m.ch.name.toLowerCase().replace(/[^a-z0-9]/g, '')}` : '#markethistory';
    const description = `${title}${ep.when ? ` (${ep.when})` : ''}\n\n${steps}\n\n💡 ${ep.lesson}\n\n${ep.sources ? `Sources: ${ep.sources}.\n` : ''}What would you have done? Comment below 👇\n\n${ep.chart ? NOTE : 'A true market story. Educational only. Not investment advice.'}\n\n#investing #trading #markethistory ${tags} #shorts`;
    return { titles, description, pinned: 'What would you have done? 👇', igCaption: `${titles[0]}\n\n${description}` };
  }
  if (kind === 'recovery') {
    const nm = data.assets[ep.key].name, tag = TAG[ep.key], clk = clockText(m.mo);
    const titles = [
      `${nm} fell ${-ep.dd}%. How long to get back? ⏰`,
      `How long did ${nm} take to recover? ⏰ #${n}`,
      `The ${nm} recovery clock: ${labM(ep.peak)} high ⏰`,
    ];
    const description = `${nm} closed at a high of ${priceOf(ep.key)(ep.high)} in ${labM(ep.peak)}. Then it fell ${-ep.dd}% to ${priceOf(ep.key)(ep.low)} (${labM(ep.trough)}).
`
      + (ep.back ? `It closed above the old high again in ${labM(ep.back)}: ${clk} later.
` : `By ${labM(data.end)} it is still ${ep.below}% below that high: ${clk} and counting.
`)
      + `A fall of ${-ep.dd}% needs a rise of +${ep.need.toLocaleString('en-US')}% just to get back.

How long would you have waited? Comment below 👇

${NOTE}

#investing #trading #${tag} #recovery #crash #shorts`;
    return { titles, description, pinned: 'How long would you have waited? 👇', igCaption: `${titles[0]}

${description}` };
  }
  const titles = [
    'Which market is this? Comment A, B, C or D 🤔',
    `Guess the market from the chart 🤔 #${n}`,
    'Can you name this chart? Name and price hidden 🤔',
  ];
  const description = `A real monthly chart from ${labM(ep.start)} to ${labM(ep.end)}, name and prices hidden. Is it ${m.opts.slice(0, 3).map(o => o.name).join(', ')} or ${m.opts[3].name}?\n\n`
    + `Comment your answer before the reveal 👇\n\nReal past prices. Educational only. Not investment advice.\n\n#trading #investing #chartgame #guessthechart ${ep.options.map(k => '#' + TAG[k]).join(' ')} #shorts`;
  return { titles, description, pinned: 'What was your guess? 👇', igCaption: `${titles[0]}\n\n${description}` };
}

// ── progress: which ones are posted (one list per format) ───────────────────
const PKEY = kind => `sh_posted_${kind}`;
export function getPosted(kind) { try { const v = JSON.parse(localStorage.getItem(PKEY(kind)) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
function savePosted(kind, list) { try { localStorage.setItem(PKEY(kind), JSON.stringify(list)); } catch { /* private mode */ } return list; }
export function markPosted(kind, id, n) { return savePosted(kind, [...getPosted(kind).filter(p => p.id !== id), { id, n, at: Date.now() }]); }
export function unmarkPosted(kind, id) { return savePosted(kind, getPosted(kind).filter(p => p.id !== id)); }
export function nextNumber(kind, posted = getPosted(kind)) { return posted.reduce((mx, p) => Math.max(mx, +p.n || 0), 0) + 1; }
