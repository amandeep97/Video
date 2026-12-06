// The 9:16 levels card, animated for the video and still for the PNG.
// Everything important stays inside the Shorts/Reels safe area: the right
// edge (like/comment buttons) and the bottom (title, channel name) are
// covered on the phone, so the ladder and captions sit left and high.

import { W, H } from './aiVideo.js';
import { fmtPrice, decimalsFor, FORMATS } from './levels.js';

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const COL = { res: '#fb7185', sup: '#34d399', cpr: '#fbbf24', piv: '#e2e8f0', cam: '#a78bfa' };
const ACCENT = { D: '#6366f1', P: '#f59e0b', W: '#10b981' };

const RIGHT = 600;                 // nothing important right of this
const X0 = 142, X1 = 452;          // level lines
const LADDER_TOP = 346, LADDER_BOT = 768;
const GAP = 46;                    // min px between labels
const BOX_Y = 796, BOX_H = 196;    // caption box

const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const rows = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (cur && ctx.measureText(t).width > maxW) { rows.push(cur); cur = w; } else cur = t;
  }
  if (cur) rows.push(cur);
  return rows;
}

function fitFont(ctx, text, weight, size, maxW, min = 28) {
  let s = size;
  ctx.font = `${weight} ${s}px ${FONT}`;
  while (s > min && ctx.measureText(text).width > maxW) { s -= 2; ctx.font = `${weight} ${s}px ${FONT}`; }
  return s;
}

export function ladderRows(lv) {
  return [
    { k: 'r2', label: 'R2', v: lv.r2, color: COL.res },
    { k: 'r1', label: 'R1', v: lv.r1, color: COL.res },
    { k: 'h4', label: 'H4', v: lv.h4, color: COL.cam, dash: true },
    { k: 'top', label: 'TC', v: lv.top, color: COL.cpr },
    { k: 'p', label: 'P', v: lv.p, color: COL.piv, dash: true },
    { k: 'bot', label: 'BC', v: lv.bot, color: COL.cpr },
    { k: 'l4', label: 'L4', v: lv.l4, color: COL.cam, dash: true },
    { k: 's1', label: 'S1', v: lv.s1, color: COL.sup },
    { k: 's2', label: 'S2', v: lv.s2, color: COL.sup },
  ].sort((a, b) => b.v - a.v);
}

function layoutRows(rows, marker) {
  const vals = rows.map(r => r.v).concat(marker ? [marker.v] : []);
  const max = Math.max(...vals), min = Math.min(...vals);
  const pad = (max - min) * 0.04 || 1;
  const y = v => LADDER_TOP + ((max + pad - v) / (max - min + 2 * pad)) * (LADDER_BOT - LADDER_TOP);
  const out = rows.map(r => ({ ...r, y: y(r.v) }));
  const ly = out.map(r => r.y);
  for (let i = 1; i < ly.length; i++) ly[i] = Math.max(ly[i], ly[i - 1] + GAP);
  const over = ly[ly.length - 1] - LADDER_BOT;
  if (over > 0) {
    ly[ly.length - 1] -= over;
    for (let i = ly.length - 2; i >= 0; i--) ly[i] = Math.min(ly[i], ly[i + 1] - GAP);
  }
  out.forEach((r, i) => { r.ly = ly[i]; });
  // Levels are drawn where their labels sit (straight lines, no leaders);
  // any other price is placed between its neighbouring levels.
  const unit = (LADDER_BOT - LADDER_TOP) / (max - min + 2 * pad);
  const at = v => {
    const first = out[0], last = out[out.length - 1];
    if (v >= first.v) return Math.max(LADDER_TOP - 24, first.ly - (v - first.v) * unit);
    if (v <= last.v) return Math.min(LADDER_BOT + 20, last.ly + (last.v - v) * unit);
    for (let i = 0; i < out.length - 1; i++) {
      const a = out[i], b = out[i + 1];
      if (v <= a.v && v >= b.v) return a.ly + (a.v === b.v ? 0.5 : (a.v - v) / (a.v - b.v)) * (b.ly - a.ly);
    }
    return y(v);
  };
  return { rows: out, y: at };
}

// Which ladder rows a caption talks about — read from the numbers in it, so
// it keeps working after the user edits a line.
export function focusKeys(text, rows, ref, inst) {
  const tol = 0.5 * Math.pow(10, -decimalsFor(ref, inst)) + 1e-9;
  const nums = (String(text).replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/g) || []).map(Number);
  const keys = new Set();
  for (const x of nums) for (const r of rows) if (Math.abs(r.v - x) <= tol) keys.add(r.k);
  return keys;
}

export function timeline(lines) {
  const durs = lines.map((s, i) => Math.min(4, Math.max(2, 1.2 + s.length * 0.04)) + (i === 0 ? 0.5 : 0));
  if (durs.length) durs[durs.length - 1] += 0.8;
  const starts = [];
  let acc = 0;
  for (const d of durs) { starts.push(acc); acc += d; }
  return { starts, durs, total: acc };
}

export function buildScene({ inst, format, type, lv, candle, lines, handle, disclaimer, marker, cardDate, srcLabel, tag }) {
  const rows = ladderRows(lv);
  const layout = layoutRows(rows, marker);
  const tl = timeline(lines);
  return {
    name: inst.name,
    tag: tag || FORMATS.find(f => f.id === format)?.tag || '',
    accent: ACCENT[format] || ACCENT.D,
    type, lines, tl, total: tl.total, layout, marker,
    handle: handle ? (handle.startsWith('@') ? handle : `@${handle}`) : '',
    disclaimer, cardDate, srcLabel,
    fmt: v => fmtPrice(v, candle.c, inst),
    focus: lines.map(l => focusKeys(l, layout.rows, candle.c, inst)),
  };
}

// ── drawing ─────────────────────────────────────────────────────────────────
function drawBg(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#060917');
  g.addColorStop(1, '#0d1431');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 60) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += 60) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
}

function drawHeader(ctx, s, alpha) {
  ctx.globalAlpha = alpha;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  ctx.font = `800 22px ${FONT}`;
  const tw = ctx.measureText(s.tag).width + 34;
  ctx.fillStyle = s.accent;
  roundRect(ctx, 40, 108, tw, 44, 22); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(s.tag, 57, 131);

  const badge = s.type === 'narrow' ? 'NARROW CPR 🔥' : s.type === 'wide' ? 'WIDE CPR' : 'NORMAL CPR';
  ctx.font = `800 22px ${FONT}`;
  const bw = ctx.measureText(badge).width + 30;
  if (40 + tw + 16 + bw <= RIGHT) {
    ctx.fillStyle = 'rgba(251,191,36,0.15)';
    roundRect(ctx, RIGHT - bw, 108, bw, 44, 22); ctx.fill();
    ctx.strokeStyle = 'rgba(251,191,36,0.55)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = COL.cpr;
    ctx.fillText(badge, RIGHT - bw + 15, 131);
  }

  ctx.textBaseline = 'alphabetic';
  fitFont(ctx, s.name, 900, 74, RIGHT - 40, 40);
  ctx.fillStyle = '#fff';
  ctx.fillText(s.name, 40, 232);

  ctx.font = `700 30px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(s.cardDate, 40, 278);

  fitFont(ctx, s.srcLabel, 500, 21, RIGHT - 40, 15);
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  ctx.fillText(s.srcLabel, 40, 314);
  ctx.globalAlpha = 1;
}

function drawLadder(ctx, s, t, focus) {
  const { rows } = s.layout;
  const top = rows.find(r => r.k === 'top');
  const bot = rows.find(r => r.k === 'bot');
  const focused = focus.size > 0;

  const bandA = ease((t - 0.3) / 0.6);
  if (bandA > 0) {
    const on = !focused || focus.has('top') || focus.has('bot') || focus.has('p');
    ctx.globalAlpha = bandA * (on ? 1 : 0.35);
    ctx.fillStyle = 'rgba(251,191,36,0.15)';
    ctx.fillRect(X0, top.ly, X1 - X0, Math.max(3, bot.ly - top.ly));
    ctx.globalAlpha = 1;
  }

  rows.forEach((r, i) => {
    const p = ease((t - (0.25 + i * 0.14)) / 0.5);
    if (p <= 0) return;
    const on = !focused || focus.has(r.k) || (r.k === 'p' && (focus.has('top') || focus.has('bot')));
    const hi = focused && focus.has(r.k);
    ctx.globalAlpha = p * (on ? 1 : 0.28);

    ctx.strokeStyle = r.color;
    ctx.lineWidth = hi ? 6 : 3;
    ctx.setLineDash(r.dash ? [14, 10] : []);
    if (hi) { ctx.shadowColor = r.color; ctx.shadowBlur = 18; }
    ctx.beginPath(); ctx.moveTo(X0, r.ly); ctx.lineTo(X0 + (X1 - X0) * p, r.ly); ctx.stroke();
    ctx.shadowBlur = 0; ctx.setLineDash([]);

    ctx.fillStyle = r.color;
    roundRect(ctx, 40, r.ly - 18, 82, 36, 11); ctx.fill();
    ctx.font = `900 24px ${FONT}`;
    ctx.fillStyle = '#0b1020';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(r.label, 81, r.ly + 1);

    ctx.font = `800 ${hi ? 36 : 31}px ${FONT}`;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'right';
    ctx.fillText(s.fmt(r.v), RIGHT, r.ly + 1);
    ctx.textAlign = 'left';
  });
  ctx.globalAlpha = 1;
}

function drawMarker(ctx, s, t) {
  const m = s.marker;
  if (!m) return;
  const a = ease((t - 1.5) / 0.5);
  if (a <= 0) return;
  const y = s.layout.y(m.v);
  ctx.globalAlpha = a;
  ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([4, 8]);
  ctx.beginPath(); ctx.moveTo(X0, y); ctx.lineTo(X1, y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(X1, y, 7, 0, Math.PI * 2); ctx.fill();
  const txt = `${m.label} ${s.fmt(m.v)}`;
  ctx.font = `700 21px ${FONT}`;
  const tw = ctx.measureText(txt).width + 20;
  const cx = (X0 + X1) / 2;
  ctx.fillStyle = 'rgba(15,23,42,0.94)';
  roundRect(ctx, cx - tw / 2, y - 16, tw, 32, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(txt, cx, y + 1);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

function drawCaption(ctx, s, i, local) {
  const text = s.lines[i] || '';
  const isHook = i === 0;
  const a = ease(local / 0.3);
  const verdict = /❌/.test(text) ? COL.res : /✅/.test(text) ? COL.sup : null;

  ctx.fillStyle = isHook ? 'rgba(99,102,241,0.12)' : verdict ? `${verdict}1f` : 'rgba(255,255,255,0.06)';
  roundRect(ctx, 32, BOX_Y, RIGHT + 10 - 32, BOX_H, 28); ctx.fill();
  ctx.strokeStyle = isHook ? s.accent : verdict || 'rgba(255,255,255,0.14)';
  ctx.lineWidth = isHook || verdict ? 3 : 2; ctx.stroke();

  const maxW = RIGHT + 10 - 32 - 56;
  let size = isHook ? 50 : 42;
  ctx.font = `800 ${size}px ${FONT}`;
  let rows = wrap(ctx, text, maxW);
  while (rows.length > 3 && size > 28) { size -= 3; ctx.font = `800 ${size}px ${FONT}`; rows = wrap(ctx, text, maxW); }
  const lh = size * 1.22;
  const cx = (32 + RIGHT + 10) / 2;
  const y0 = BOX_Y + BOX_H / 2 - ((rows.length - 1) * lh) / 2 + (1 - a) * 16;
  ctx.globalAlpha = a;
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  rows.forEach((r, k) => ctx.fillText(r, cx, y0 + k * lh));
  ctx.textAlign = 'left'; ctx.globalAlpha = 1;
}

function drawFooter(ctx, s) {
  const cx = (32 + RIGHT + 10) / 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  let y = BOX_Y + BOX_H + 40;
  if (s.handle) {
    ctx.font = `800 27px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(s.handle, cx, y);
    y += 32;
  }
  ctx.font = `500 18px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.5)';
  wrap(ctx, s.disclaimer, RIGHT - 40).slice(0, 3).forEach((r, k) => ctx.fillText(r, cx, y + k * 23));
  ctx.textAlign = 'left';
}

export function lineIndex(tl, t) {
  for (let i = tl.starts.length - 1; i >= 0; i--) if (t >= tl.starts[i]) return i;
  return 0;
}

export function drawMarketFrame(ctx, t, s) {
  drawBg(ctx);
  drawHeader(ctx, s, ease(t / 0.5));
  const i = lineIndex(s.tl, t);
  drawLadder(ctx, s, t, i === 0 ? new Set() : s.focus[i]);
  drawMarker(ctx, s, t);
  drawCaption(ctx, s, i, t - s.tl.starts[i]);
  drawFooter(ctx, s);
  ctx.fillStyle = s.accent;
  ctx.fillRect(0, 0, (W * Math.min(t, s.total)) / s.total, 6);
}

// Still card: full ladder, hook in the caption box.
export function drawMarketCard(ctx, s) {
  drawBg(ctx);
  drawHeader(ctx, s, 1);
  drawLadder(ctx, s, 99, new Set());
  drawMarker(ctx, s, 99);
  drawCaption(ctx, s, 0, 1);
  drawFooter(ctx, s);
}
