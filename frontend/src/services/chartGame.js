// "UP or DOWN?" — a daily chart game for a faceless trading channel.
// A real historical chart is drawn with its name hidden, it freezes, 3-2-1,
// then the real future is revealed, with the name, a lesson and a call to comment.
//
// Everything here is deterministic: frame(t) depends only on t, so the live
// preview and the recording look the same. The soundtrack is synthesised in
// the browser (no samples, no copyright). Prices come from chartGameData.json,
// built from real exchange data and checked number by number.

export const LW = 1080, LH = 1920, FPS = 30;
export const T = { rallyEnd: 6.0, count: 6.6, reveal: 9.6, revealDur: 3.2, name: 12.9, lesson: 15.2, cta: 17.4, loop: 18.8, end: 19.3 };
export const TOTAL = T.end;
const NF = Math.round(T.end * FPS);

// Layout (1080×1920 logical). The content column stays clear of the Shorts
// buttons on the right and the title/channel overlay at the bottom.
const PANEL = { x: 36, y: 530, w: 908, h: 640 };
const PLOT = { top: 618, bottom: 1110 };
const CAP = { x: 36, y: 1205, w: 908, h: 330 };
const MID = PANEL.x + PANEL.w / 2;
const X0 = PANEL.x + 16, X1 = PANEL.x + PANEL.w - 16;
const CLIP = { x: PANEL.x + 2, y: PANEL.y + 70, w: PANEL.w - 4, h: PANEL.h - 72 };

const COL = { green: '#22C55E', red: '#EF4444', amber: '#FBBF24', white: '#F8FAFC', muted: '#94A3B8', blue: '#93C5FD' };
const RGB = { green: '34,197,94', red: '239,68,68', white: '147,197,253' };
const FAMILY = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const F = (w, px, style = '') => `${style ? style + ' ' : ''}${w} ${px}px ${FAMILY}`;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const outCubic = u => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
const outBack = u => { u = clamp(u, 0, 1); const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
const win = (t, a, b, fade = 0.25) => sm((t - a) / fade) * (1 - sm((t - b + fade) / fade));

// fine: short-timeframe charts move less, so small moves keep 2 decimals (+0.86%)
export function fmtPct(x, setup = false, fine = false) {
  const a = Math.abs(x) * 100;
  const s = a >= 100 || (setup && !fine && a >= 10) ? Math.round(a).toLocaleString('en-US') : fine && a < 10 ? a.toFixed(2) : a.toFixed(1);
  return (x >= 0 ? '+' : '−') + s + '%';
}
const fmtMoney = (v, ccy) => ccy + Math.round(v).toLocaleString(ccy === '₹' ? 'en-IN' : 'en-US');
// a price move in the market's own units: −$142 (gold) or −1,245 points (an index)
export function fmtUnits(d, unit) {
  const sign = d < 0 ? '−' : '+', a = Math.abs(d);
  if (unit === 'usd') return `${sign}$${a >= 10 ? Math.round(a).toLocaleString('en-US') : a.toFixed(2)}`;
  return `${sign}${Math.round(a).toLocaleString('en-US')} points`;
}

// ── fonts ────────────────────────────────────────────────────────────────────
// ── texts on screen: each one can be switched off, most can be rewritten ────
// "on" is the recommended look; "onBlind" overrides it for no-clue charts.
// def(ep, gameNo) is the text as it comes; edit says whether a rewrite is kept for
// the whole list ('list') or just this chart ('chart'); lines > 1 = one line per row.
// sample(ep) describes a switch with no words to edit. at = a moment it's on screen.
// where = where it shows in the video, in plain words, for the list in the app.
const UPDN = ep => (ep.answer === 'UP' ? 'Answer: UP 📈' : 'Answer: DOWN 📉');
export const TEXTS = [
  { id: 'badge', where: 'small label at the very top', at: 1.5, group: 'Top', def: (ep, n) => `📊 CHART GAME #${n || 1}`, edit: 'list', on: true },
  { id: 'title', where: 'big title at the start', at: 1.5, group: 'Top', sample: () => 'UP or DOWN?', on: true },
  { id: 'guess', where: 'under the big title', at: 1.5, group: 'Top', def: () => 'Guess before the reveal 👇', edit: 'list', on: false },
  { id: 'answer', where: 'under the big title, after the answer', at: 10.4, group: 'Top', def: UPDN, edit: 'chart', on: true },
  { id: 'name', where: 'big name at the end', at: 13.6, group: 'Top', def: ep => ep.name, edit: 'chart', on: true },
  { id: 'move', where: 'price line under the name', at: 13.6, group: 'Top', sample: ep => `${ep.banner.move[0]} → ${ep.banner.move[1]}  ${ep.banner.move[2]}`, on: true },
  { id: 'dates', where: 'chart type and dates under the name', at: 13.6, group: 'Top', def: ep => ep.banner.dates, edit: 'chart', on: true },
  { id: 'src', where: 'top-left of the chart', at: 1.5, group: 'Chart', def: ep => ep.src, edit: 'chart', on: true },
  { id: 'hidden', where: 'top-right of the chart, before the end', at: 1.5, group: 'Chart', def: () => 'NAME HIDDEN 🙈', edit: 'list', on: true },
  { id: 'ticker', where: 'top-right of the chart, at the end', at: 13.6, group: 'Chart', def: ep => ep.ticker, edit: 'chart', on: true },
  { id: 'qmark', at: 4.5, group: 'Chart', sample: () => '? (big question mark over the hidden part)', on: true },
  { id: 'now', at: 7.2, group: 'Chart', sample: () => 'NOW (tag under the chart)', on: true },
  { id: 'countdown', at: 7.2, group: 'Chart', sample: () => '3 · 2 · 1 countdown', on: true },
  { id: 'pct', at: 4.5, group: 'Chart', sample: ep => `${setupPct(ep)} (% label before the answer)`, on: true, onBlind: false },
  { id: 'pctAfter', at: 11.6, group: 'Chart', sample: ep => `${ep.banner.move[2]} (% label after the answer)`, on: true },
  { id: 'ticks', at: 7.2, group: 'Chart', sample: ep => ep.ticks.slice(0, 3).map(x => x[1]).join(', ') + ' (time labels)', on: true },
  { id: 'future', where: 'bottom-right of the chart', at: 7.2, group: 'Chart', def: ep => ep.future, edit: 'chart', on: true },
  { id: 'hint', where: 'bottom box, first words', at: 1.5, group: 'Bottom box, before the answer', def: ep => ep.hint, edit: 'chart', on: true },
  { id: 'setup', where: 'bottom box, while the chart grows', at: 4.5, group: 'Bottom box, before the answer', def: ep => ep.setup.join('\n'), lines: 2, edit: 'chart', on: true },
  { id: 'question', where: 'bottom box, before the countdown', at: 7.2, group: 'Bottom box, before the answer', def: () => 'What happened next? 🤔', edit: 'list', on: false },
  { id: 'comment', where: 'under the UP and DOWN buttons', at: 7.2, group: 'Bottom box, before the answer', def: () => 'Comment before the reveal 👇', edit: 'list', on: true },
  { id: 'counterLabel', where: 'bottom box, first line after the answer', at: 11.6, group: 'Bottom box, after the answer', def: ep => ep.counter.label, edit: 'chart', on: true },
  { id: 'counterValue', where: 'big number in the bottom box', at: 11.6, group: 'Bottom box, after the answer', sample: ep => counterText(ep), on: true },
  { id: 'counterNote', where: 'small line under the big number', at: 11.6, group: 'Bottom box, after the answer', def: ep => ep.counter.note, edit: 'chart', on: true },
  { id: 'lesson', where: 'lesson box near the end', at: 16.6, group: 'Bottom box, after the answer', def: ep => ep.lesson.join('\n'), lines: 3, edit: 'chart', on: true },
  { id: 'endAsk', where: 'end screen', at: 18.0, group: 'End screen', def: () => 'Did you guess right?', edit: 'list', on: true },
  { id: 'endComment', where: 'end screen', at: 18.0, group: 'End screen', def: () => 'Comment ✅ or ❌', edit: 'list', on: true },
  { id: 'share', where: 'end screen', at: 18.0, group: 'End screen', def: () => '📤 Send this to a friend who trades', edit: 'list', on: true },
  { id: 'daily', where: 'end screen', at: 18.0, group: 'End screen', def: () => 'New chart every day 🔔', edit: 'list', on: true },
  { id: 'disclaimer', where: 'tiny line at the bottom', at: 1.5, group: 'Always', def: () => DISCLAIMER, edit: 'list', on: true, keep: true },
];
const DISCLAIMER = 'Real past prices · for education only · not financial advice';
export const textDefault = (x, blind) => (blind && 'onBlind' in x ? x.onBlind : x.on);
// choices: { id: true|false } saved by the app; anything missing uses the recommended look
export function textsFor(ep, choices = {}) {
  const S = {};
  for (const x of TEXTS) S[x.id] = typeof choices?.[x.id] === 'boolean' ? choices[x.id] : textDefault(x, !!ep.blind);
  return S;
}
function setupPct(ep) { const m = getModel(ep); return fmtPct(m.setupTag(m.Fz), true, ep.blind); }
function counterText(ep) {
  const m = getModel(ep), c = ep.counter, d = m.extVal(ep.ext) - m.ref;
  if (c.kind === 'pips') return `${d < 0 ? '−' : '+'}${Math.round(Math.abs(d) / (c.pip || 1e-4)).toLocaleString('en-US')} pips`;
  if (c.kind === 'move') return fmtUnits(d, c.unit);
  return `${c.baseText} → ${fmtMoney(c.base * m.extVal(ep.ext) / m.ref, c.ccy)}`;
}

export async function loadGameFonts() {
  try {
    await Promise.race([
      Promise.all(['600', '700', '800', '900'].map(w => document.fonts.load(`${w} 64px "Inter"`, 'UP or DOWN? 0123456789%₹$'))),
      new Promise(r => setTimeout(r, 4000)),
    ]);
  } catch { /* system font fallback */ }
}

// ── per-episode timing, camera and numbers (computed once) ───────────────────
const models = new Map();
export function getModel(ep) {
  if (models.has(ep)) return models.get(ep);
  const B = ep.bars.map(([o, h, l, c]) => ({ o, h, l, c }));
  const N = B.length, Fz = ep.freeze, R = N - Fz - 1, up = ep.answer === 'UP';
  const S0 = clamp(Math.round((Fz + 1) * 0.17), Math.min(10, Fz + 1), Fz + 1); // bars already drawn at t=0

  // when each bar first shows
  const appear = B.map((_, i) => {
    if (i < S0) return 0;
    if (i <= Fz) return T.rallyEnd * (i - S0 + 1) / (Fz + 1 - S0);
    const j = i - Fz;
    return T.reveal + 0.1 + (T.revealDur - 0.1) * (R > 1 ? Math.pow((j - 1) / (R - 1), 1 / 1.4) : 0);
  });
  const visibleAt = t => { let n = 0; while (n < N && appear[n] <= t + 1e-9) n++; return n; };
  const vis = new Int16Array(NF + 1);
  for (let f = 0; f <= NF; f++) vis[f] = visibleAt(f / FPS);

  // vertical camera: fixed on the setup while the answer is hidden, then follows the reveal
  const pmin = [], pmax = [];
  { let mn = Infinity, mx = -Infinity; for (const b of B) { mn = Math.min(mn, b.l); mx = Math.max(mx, b.h); pmin.push(mn); pmax.push(mx); } }
  const cam = new Float64Array((NF + 1) * 2);
  { let lo = 0, hi = 0; const k = 1 - Math.exp(-1 / FPS / 0.16);
    for (let f = 0; f <= NF; f++) {
      const t = f / FPS;
      const n = Math.max(Fz + 1, visibleAt(t < T.reveal ? Math.min(t + 0.2, T.reveal - 1e-3) : t + 0.12));
      const a = pmin[n - 1], b = pmax[n - 1], pad = (b - a) * 0.08;
      if (f === 0) { lo = a - pad; hi = b + pad; } else { lo += (a - pad - lo) * k; hi += (b + pad - hi) * k; }
      cam[2 * f] = lo; cam[2 * f + 1] = hi;
    } }

  // horizontal camera: keep at least ~28% (and at most 60%) of the width for the
  // hidden future, then settle so the last bar ends at the right edge
  const XS = Fz + 1 + Math.min(Math.max(R, Math.ceil((Fz + 1) * 0.28 / 0.72)), Math.ceil((Fz + 1) * 0.6 / 0.4));

  // running extreme of the reveal (lowest low for DOWN, highest high for UP)
  const ext = new Array(N + 1).fill(null);
  { let best = null; for (let i = Fz + 1; i < N; i++) {
      if (best === null || (up ? B[i].h > B[best].h : B[i].l < B[best].l)) best = i;
      ext[i + 1] = best;
    } }
  const ref = B[Fz].c;
  const extVal = i => (up ? B[i].h : B[i].l);
  const finalMove = extVal(ep.ext) / ref - 1;

  // setup tag: % from the first close, or the fall from the top once it's deep
  const setupTag = k => {
    const c = B[k].c;
    if (ep.tag === 'auto') { let m = 0; for (let i = 0; i <= k; i++) m = Math.max(m, B[i].c); const dd = c / m - 1; if (dd < -0.15) return dd; }
    return c / B[0].c - 1;
  };

  // hits: the reveal, the biggest moves in the answer's direction and the extreme bar
  const raw = [{ t: T.reveal, amp: 12 }, ...ep.hits.map(i => ({ t: appear[i], amp: 9, bar: i })), { t: appear[ep.ext], amp: 16, bar: ep.ext, big: true }]
    .sort((a, b) => a.t - b.t);
  const hits = [];
  for (const h of raw) {
    const last = hits[hits.length - 1];
    if (last && h.t - last.t < 0.15) { if (h.amp >= last.amp) hits[hits.length - 1] = { ...h, t: last.t }; }
    else hits.push(h);
  }

  const m = { ep, B, N, Fz, R, up, S0, appear, vis, cam, XS, ext, ref, extVal, finalMove, setupTag, hits };
  models.set(ep, m);
  return m;
}

// ── drawing helpers ──────────────────────────────────────────────────────────
function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
const setLS = (ctx, ls) => { try { ctx.letterSpacing = ls; } catch { /* older Safari */ } };

function text(ctx, s, x, y, font, color, align = 'center', alpha = 1, ls = '0px', maxW = 0) {
  if (!s) return;
  ctx.save();
  ctx.font = font; setLS(ctx, ls); ctx.fillStyle = color; ctx.globalAlpha *= alpha; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  const w = maxW ? ctx.measureText(s).width : 0;
  if (maxW && w > maxW) { ctx.translate(x, y); ctx.scale(maxW / w, maxW / w); ctx.fillText(s, 0, 0); }
  else ctx.fillText(s, x, y);
  ctx.restore();
}

// One line in several colours/fonts, centred on cx, shrunk to fit maxW.
function rich(ctx, parts, cx, y, maxW) {
  const base = ctx.globalAlpha;
  ctx.save();
  const widths = parts.map(p => { ctx.font = p.font; setLS(ctx, p.ls || '0px'); return ctx.measureText(p.text).width; });
  ctx.restore();
  const total = widths.reduce((a, b) => a + b, 0);
  const s = maxW && total > maxW ? maxW / total : 1;
  ctx.save();
  ctx.translate(cx, y); ctx.scale(s, s);
  let x = -total / 2;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  parts.forEach((p, j) => {
    ctx.font = p.font; setLS(ctx, p.ls || '0px');
    ctx.globalAlpha = base * (p.alpha ?? 1);
    if (p.glow) { ctx.shadowColor = p.glow; ctx.shadowBlur = p.blur || 28; } else { ctx.shadowBlur = 0; }
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, x, 0);
    if (p.strike > 0) {
      ctx.shadowBlur = 0; ctx.globalAlpha = base; ctx.fillStyle = COL.white;
      ctx.fillRect(x - 6, -p.size * 0.36, (widths[j] + 12) * p.strike, Math.max(6, p.size * 0.07));
    }
    x += widths[j];
  });
  ctx.restore();
}

const pill = (ctx, x, y, w, h, fill, stroke) => {
  rr(ctx, x, y, w, h, h / 2); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
};

// ── one frame ────────────────────────────────────────────────────────────────
function drawFrame(ctx, t, m, gameNo, glow, S, Wd = {}) {
  // the user's own words where they rewrote a text, else the chart's
  const say = (id, def) => (typeof Wd[id] === 'string' ? Wd[id] : def);
  const sayLines = (id, def) => (typeof Wd[id] === 'string' ? Wd[id].split('\n') : def);
  const { ep, B, N, Fz, up, cam, ext, ref } = m;
  const f = clamp(Math.round(t * FPS), 0, NF);
  const n = m.vis[f];
  const lo = cam[2 * f], hi = cam[2 * f + 1];
  const yOf = p => PLOT.bottom - (p - lo) / (hi - lo) * (PLOT.bottom - PLOT.top);
  const slots = t < T.reveal ? m.XS : m.XS + (N - m.XS) * sm((t - T.reveal) / T.revealDur);
  const sw = (X1 - X0) / slots;
  const xOf = i => X0 + i * sw;          // left edge of bar i's slot
  const xc = i => X0 + (i + 0.5) * sw;   // centre of bar i
  const futX0 = xOf(Fz + 1), futX1 = X1;
  const futW = futX1 - futX0;
  const FUT_CY = (PLOT.top + PLOT.bottom) / 2;
  const revealed = t >= T.reveal;
  const ansCol = up ? COL.green : COL.red, ansRGB = up ? RGB.green : RGB.red;
  const setCol = ep.setupCol === 'green' ? COL.green : ep.setupCol === 'red' ? COL.red : COL.blue;
  const xi = revealed && n > Fz + 1 ? ext[n] : null;              // extreme so far
  const move = xi !== null ? m.extVal(xi) / ref - 1 : 0;
  const prog = clamp(move / m.finalMove, 0, 1);                  // 0 → 1 as the reveal reaches its extreme

  // background
  const g = ctx.createLinearGradient(0, 0, 0, LH); g.addColorStop(0, '#0B1222'); g.addColorStop(1, '#03050A');
  ctx.fillStyle = g; ctx.fillRect(0, 0, LW, LH);
  const rg = ctx.createRadialGradient(MID, 860, 40, MID, 860, 760);
  rg.addColorStop(0, revealed ? `rgba(${ansRGB},${0.06 + 0.1 * prog})` : 'rgba(56,189,248,0.08)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, LW, LH);

  // shake (DOWN) or punch (UP) on the big moments
  let sx = 0, sy = 0, punch = 0;
  for (const h of m.hits) if (t >= h.t) {
    const d = t - h.t, a = h.amp * Math.exp(-d / 0.09) * (up ? 0.4 : 1);
    sx += a * Math.sin(2 * Math.PI * 23 * d); sy += a * Math.cos(2 * Math.PI * 19 * d);
    if (up) punch += 0.0022 * h.amp * Math.exp(-d / 0.14);
  }
  ctx.save();
  ctx.translate(Math.round(sx), Math.round(sy));
  if (punch > 0.0005) { ctx.translate(MID, 860); ctx.scale(1 + punch, 1 + punch); ctx.translate(-MID, -860); }

  // ── top: badge + hook → answer → name ──
  if (S.badge) {
    const badge = typeof Wd.badge === 'string' ? Wd.badge.replace(/#\d+/, `#${gameNo}`) : `📊 CHART GAME #${gameNo}`;
    ctx.save(); ctx.font = F(800, 32); setLS(ctx, '3px'); const bw = ctx.measureText(badge).width; ctx.restore();
    const pw = clamp(bw + 60, 420, 980);
    pill(ctx, MID - pw / 2, 112, pw, 64, 'rgba(251,191,36,0.12)', 'rgba(251,191,36,0.55)');
    text(ctx, badge, MID, 157, F(800, 32), COL.amber, 'center', 1, '3px', pw - 40);
  }

  const nameIn = S.name ? sm((t - T.name) / 0.35) : 0;
  const late = S.name ? 0 : sm((t - T.name) / 0.35); // name switched off: the title stays, the move line replaces the answer line
  const moveDates = () => {
    const [a, b, p] = ep.banner.move;
    if (S.move) rich(ctx, [
      { text: a, font: F(800, 54), color: COL.white },
      { text: '  →  ', font: F(700, 54), color: COL.muted },
      { text: b, font: F(900, 54), color: ansCol },
      { text: `   ${p}`, font: F(900, 54), color: ansCol },
    ], MID, 420, 880);
    if (S.dates) text(ctx, say('dates', ep.banner.dates), MID, 482, F(600, 36), COL.muted, 'center', 1, '0px', 880);
  };
  if (nameIn < 1) {
    ctx.save(); ctx.globalAlpha = 1 - nameIn; ctx.translate(0, -24 * nameIn);
    const beat = t >= T.rallyEnd && t < T.reveal ? 1 + 0.03 * Math.sin(2 * Math.PI * 1.6 * (t - T.rallyEnd)) : 1;
    ctx.save(); ctx.translate(MID, 330); ctx.scale(beat, beat); ctx.translate(-MID, -330);
    const strike = revealed ? outCubic((t - T.reveal - 0.05) / 0.3) : 0;
    const big = F(900, 150), mid = F(800, 96);
    if (S.title) rich(ctx, [
      { text: up && revealed ? 'UP!' : 'UP', font: big, color: COL.green, size: 150,
        alpha: revealed && !up ? 1 - 0.65 * strike : 1, strike: up ? 0 : strike, glow: revealed && up ? 'rgba(34,197,94,0.85)' : null, blur: 36 },
      { text: ' or ', font: mid, color: 'rgba(248,250,252,0.6)' },
      { text: revealed ? (up ? 'DOWN' : 'DOWN!') : 'DOWN?', font: big, color: COL.red, size: 150,
        alpha: revealed && up ? 1 - 0.65 * strike : 1, strike: up ? strike : 0, glow: revealed && !up ? 'rgba(239,68,68,0.85)' : null, blur: 36 },
    ], MID, 330, 900);
    ctx.restore();
    if (!revealed) { if (S.guess) text(ctx, say('guess', 'Guess before the reveal 👇'), MID, 425, F(600, 46), COL.white, 'center', 0.88, '0px', 900); }
    else {
      if (S.answer && late < 1) text(ctx, say('answer', up ? 'Answer: UP 📈' : 'Answer: DOWN 📉'), MID, 428, F(800, 52), ansCol, 'center', sm((t - T.reveal) / 0.2) * (1 - late), '0px', 900);
      if (late > 0) { ctx.save(); ctx.globalAlpha *= late; moveDates(); ctx.restore(); }
    }
    ctx.restore();
  }
  if (nameIn > 0) {
    ctx.save(); ctx.globalAlpha = nameIn; ctx.translate(0, 24 * (1 - nameIn));
    const s = 1.15 - 0.15 * outBack((t - T.name) / 0.45);
    ctx.save(); ctx.translate(MID, 330); ctx.scale(s, s); ctx.translate(-MID, -330);
    rich(ctx, [{ text: say('name', ep.name), font: F(900, 150), color: COL.white, glow: `rgba(${ansRGB},0.75)`, blur: 34 }], MID, 330, 900);
    ctx.restore();
    moveDates();
    ctx.restore();
  }

  // ── chart panel ──
  rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 30);
  ctx.fillStyle = 'rgba(255,255,255,0.035)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 2; ctx.stroke();
  if (S.src) text(ctx, say('src', ep.src), PANEL.x + 26, PANEL.y + 48, F(700, 26), COL.muted, 'left', 1, '2px', 560);
  // the right corner: NAME HIDDEN, then the ticker (or NAME HIDDEN for good if both the name and the ticker are off)
  if (t < T.name || (!S.name && !S.ticker)) { if (S.hidden) text(ctx, say('hidden', 'NAME HIDDEN 🙈'), PANEL.x + PANEL.w - 26, PANEL.y + 48, F(800, 26), COL.amber, 'right', 1, '2px', 320); }
  else if (S.ticker) text(ctx, say('ticker', ep.ticker), PANEL.x + PANEL.w - 26, PANEL.y + 48, F(800, 26), COL.white, 'right', S.name ? nameIn : late, '2px', 320);

  ctx.save();
  rr(ctx, CLIP.x, CLIP.y, CLIP.w, CLIP.h, 26); ctx.clip();
  // grid
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 1;
  for (let k = 0; k <= 4; k++) { const y = Math.round(PLOT.top + (PLOT.bottom - PLOT.top) * k / 4) + 0.5; ctx.beginPath(); ctx.moveTo(PANEL.x + 14, y); ctx.lineTo(PANEL.x + PANEL.w - 14, y); ctx.stroke(); }
  for (const [i] of ep.ticks) if (i > 0) { const x = Math.round(xOf(i)) + 0.5; ctx.beginPath(); ctx.moveTo(x, PLOT.top - 20); ctx.lineTo(x, PLOT.bottom + 10); ctx.stroke(); }

  // the hidden future
  const futA = 1 - sm((t - T.reveal) / 0.4);
  if (futA > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.03 * futA})`; ctx.fillRect(futX0, CLIP.y, X1 + 16 - futX0, CLIP.h);
    if (futW > 110 && S.qmark) {
      const pulse = t >= T.rallyEnd ? 0.10 + 0.08 * (0.5 + 0.5 * Math.sin(2 * Math.PI * 1.6 * (t - T.rallyEnd))) : 0.08;
      const qA = futA * (S.countdown && t >= T.count ? 1 - sm((t - T.count) / 0.25) : 1);
      const qs = Math.min(280, futW * 1.05);
      text(ctx, '?', (futX0 + futX1) / 2, FUT_CY + qs * 0.34, F(900, Math.round(qs)), COL.white, 'center', pulse * qA);
    }
  }
  // area under the closes: setup colour before NOW, answer colour after
  const area = (i0, i1, rgb) => {
    if (i1 <= i0) return;
    ctx.beginPath(); ctx.moveTo(xc(i0), PLOT.bottom + 60);
    for (let i = i0; i <= i1; i++) ctx.lineTo(xc(i), yOf(B[i].c));
    ctx.lineTo(xc(i1), PLOT.bottom + 60); ctx.closePath();
    const ag = ctx.createLinearGradient(0, PLOT.top, 0, PLOT.bottom + 60); ag.addColorStop(0, `rgba(${rgb},0.20)`); ag.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = ag; ctx.fill();
  };
  area(0, Math.min(n, Fz + 1) - 1, ep.setupCol === 'green' ? RGB.green : RGB.white);
  if (n > Fz + 1) area(Fz, n - 1, ansRGB);

  // candles + a soft neon glow (drawn small and stretched: works on every browser)
  const bw = Math.max(1, sw * 0.72), wick = sw >= 7 ? 2 : 1;
  const candles = (c, grow) => {
    for (let i = 0; i < n; i++) {
      const b = B[i], cx = xc(i);
      c.fillStyle = b.c >= b.o ? COL.green : COL.red;
      const yh = yOf(b.h), yl = yOf(b.l), yt = yOf(Math.max(b.o, b.c)), yb = yOf(Math.min(b.o, b.c));
      if (grow) { c.fillRect(cx - bw / 2 - grow, yt - grow, bw + 2 * grow, Math.max(2, yb - yt) + 2 * grow); continue; }
      c.fillRect(Math.round(cx - wick / 2), Math.round(yh), wick, Math.max(1, Math.round(yl) - Math.round(yh)));
      const x0 = Math.round(cx - bw / 2), x1 = Math.max(x0 + 1, Math.round(cx + bw / 2));
      c.fillRect(x0, Math.round(yt), x1 - x0, Math.max(2, Math.round(yb) - Math.round(yt)));
    }
  };
  if (glow) {
    const gc = glow.getContext('2d');
    gc.setTransform(1, 0, 0, 1, 0, 0); gc.clearRect(0, 0, glow.width, glow.height);
    gc.setTransform(glow.width / LW, 0, 0, glow.height / LH, 0, 0);
    candles(gc, 3);
    ctx.save(); ctx.globalAlpha = 0.55; ctx.imageSmoothingEnabled = true; ctx.drawImage(glow, 0, 0, LW, LH); ctx.restore();
  }
  candles(ctx, 0);

  // NOW line at the freeze
  const nowA = sm((t - 4.6) / 0.4) * (1 - sm((t - T.reveal - 0.3) / 0.4));
  if (nowA > 0) {
    const nx = Math.round(futX0) - 0.5;
    ctx.save(); ctx.globalAlpha = nowA; ctx.setLineDash([10, 10]); ctx.strokeStyle = COL.amber; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(nx, PLOT.top - 6); ctx.lineTo(nx, PLOT.bottom + 10); ctx.stroke(); ctx.setLineDash([]);
    const px = clamp(nx - 58, PANEL.x + 12, PANEL.x + PANEL.w - 128);
    if (S.now) {
      pill(ctx, px, PLOT.bottom + 10, 116, 46, COL.amber);
      text(ctx, 'NOW', px + 58, PLOT.bottom + 44, F(900, 28), '#111827', 'center', 1, '2px');
    }
    ctx.restore();
  }

  // tip: glowing dot on the latest close, with a guide line
  const k = n - 1, tipX = xc(k), tipY = yOf(B[k].c);
  const tipCol = k > Fz ? ansCol : setCol;
  ctx.save(); ctx.setLineDash([6, 8]); ctx.strokeStyle = tipCol; ctx.globalAlpha = 0.45; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(tipX + 10, tipY); ctx.lineTo(PANEL.x + PANEL.w - 14, tipY); ctx.stroke(); ctx.restore();
  const halo = 16 + 5 * Math.sin(t * 9);
  ctx.save(); ctx.fillStyle = tipCol; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(tipX, tipY, halo, 0, 7); ctx.fill();
  ctx.globalAlpha = 1; ctx.shadowColor = tipCol; ctx.shadowBlur = 24; ctx.beginPath(); ctx.arc(tipX, tipY, 8, 0, 7); ctx.fill(); ctx.restore();

  // % tag: setup change at the tip, then the reveal's extreme (marked with a ring).
  // No-clue charts show it only after the reveal (unless the user switches it on).
  let tag = null, tagCol, ax, ay;
  if (xi !== null) {
    if (S.pctAfter) { tag = fmtPct(move, false, ep.blind); tagCol = ansCol; }
    ax = xc(xi); ay = yOf(m.extVal(xi));
    ctx.save(); ctx.strokeStyle = ansCol; ctx.lineWidth = 3; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(ax, ay, 11, 0, 7); ctx.stroke(); ctx.restore();
  } else if (S.pct) {
    const v = m.setupTag(Math.min(k, Fz)); tag = fmtPct(v, true, ep.blind); tagCol = v >= 0 ? COL.green : COL.red; ax = tipX; ay = tipY;
  }
  if (tag) {
  ctx.save(); ctx.font = F(900, 40); const tw = ctx.measureText(tag).width; ctx.restore();
  const pw = tw + 36, ph = 60;
  let px = ax - pw - 20, py = ay - ph - 16;
  if (px < PANEL.x + 14) px = ax + 20;
  if (py < PANEL.y + 82) py = ay + 16;
  if (py + ph > PANEL.y + PANEL.h - 50) py = ay - ph - 16;
  // fades out under the end screen so it doesn't show through next to its text
  ctx.save(); ctx.globalAlpha *= 1 - sm((t - T.cta) / 0.25);
  pill(ctx, px, py, pw, ph, tagCol);
  text(ctx, tag, px + pw / 2, py + 43, F(900, 40), '#FFFFFF');
  ctx.restore();
  }

  // 3-2-1 over the hidden future (or the middle of the chart if that's too narrow)
  if (S.countdown && t >= T.count && t < T.reveal) {
    const i = Math.floor(t - T.count), u = (t - T.count) - i, num = 3 - i;
    const s = 0.6 + 0.4 * outBack(u / 0.3);
    const cx = futW >= 240 ? (futX0 + futX1) / 2 : MID;
    ctx.save(); ctx.translate(cx, FUT_CY); ctx.scale(s, s);
    ctx.fillStyle = 'rgba(3,5,10,0.7)'; ctx.beginPath(); ctx.arc(0, 0, 104, 0, 7); ctx.fill();
    ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(0, 0, 88, 0, 7); ctx.stroke();
    ctx.strokeStyle = COL.amber; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, 88, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * (1 - u)); ctx.stroke();
    text(ctx, String(num), 0, 50, F(900, 140), COL.white);
    ctx.restore();
  }

  // time labels (only under bars that are showing; they step aside for the NOW pill)
  // a label that has to sit left of its line at the right edge is skipped if it would hit the one before
  const nowX = futX0, nowTag = S.now ? nowA : 0;
  ctx.save(); ctx.font = F(700, 26);
  let lastR = -Infinity;
  if (S.ticks) for (const [i, label] of ep.ticks) if (i < n) {
    const x = xOf(i), w = ctx.measureText(label).width, right = x + 76 > PANEL.x + PANEL.w - 14;
    const x0 = right ? x - 6 - w : x + 6;
    const near = x > nowX - 134 && x < nowX + 58 ? 1 - nowTag : 1;
    if (near > 0.01 && x0 > lastR + 12) {
      text(ctx, label, right ? x - 6 : x + 6, PANEL.y + PANEL.h - 20, F(700, 26), COL.muted, right ? 'right' : 'left', near);
      lastR = x0 + w;
    }
  }
  ctx.restore();
  if (S.future && futA > 0 && futW > 90) {
    // a long label ("NEXT 13 HOURS?") moves right of the NOW pill instead of running into it
    const fut = say('future', ep.future);
    ctx.save(); ctx.font = F(800, 26); const fw = ctx.measureText(fut).width; ctx.restore();
    const clear = !S.now || (futW - fw) / 2 >= 64;
    text(ctx, fut, clear ? (futX0 + futX1) / 2 : (futX0 + 64 + futX1) / 2, PANEL.y + PANEL.h - 20, F(800, 26), COL.amber, 'center',
      futA * (futW < 200 ? 1 - nowTag : 1), '0px', clear ? futW - 16 : futW - 72);
  }
  ctx.restore(); // chart clip

  // CTA over the chart at the end
  const ctaA = sm((t - T.cta) / 0.25);
  // the lines that are switched on, kept centred on the chart
  const endLines = [
    S.endAsk && [say('endAsk', 'Did you guess right?'), F(900, 66), COL.white, 110],
    S.endComment && [say('endComment', 'Comment ✅ or ❌'), F(900, 76), COL.white, 108],
    S.share && [say('share', '📤 Send this to a friend who trades'), F(800, 46), COL.blue, 82],
    S.daily && [say('daily', 'New chart every day 🔔'), F(700, 42), COL.amber, 0],
  ].filter(Boolean);
  if (ctaA > 0 && endLines.length) {
    ctx.save(); ctx.globalAlpha = ctaA;
    rr(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 30); ctx.fillStyle = 'rgba(3,5,10,0.82)'; ctx.fill();
    const s = 0.85 + 0.15 * outBack((t - T.cta) / 0.4);
    ctx.translate(MID, 880); ctx.scale(s, s); ctx.translate(-MID, -880);
    const ys = []; let y = 0;
    endLines.forEach(([, , , gap]) => { ys.push(y); y += gap; });
    const shift = 890 - (ys[0] + ys[ys.length - 1]) / 2;
    endLines.forEach(([s, font, col], i) => text(ctx, s, MID, ys[i] + shift, font, col, 'center', 1, '0px', 860));
    ctx.restore();
  }

  // ── caption box ──
  const lessonA = S.lesson ? sm((t - T.lesson) / 0.3) : 0;
  const counterOn = S.counterLabel || S.counterValue || S.counterNote;
  // the box's parts, in time order; neighbours that are both on make one stretch
  const parts = [[-1, 3.0, S.hint], [3.0, T.rallyEnd, S.setup], [T.rallyEnd, T.reveal, true], [T.reveal, T.lesson, counterOn], [T.lesson, Infinity, S.lesson]];
  let boxA = 0;
  for (let i = 0; i < parts.length; i++) {
    if (!parts[i][2]) continue;
    let j = i; while (j + 1 < parts.length && parts[j + 1][2]) j++;
    boxA = Math.max(boxA, win(t, parts[i][0], parts[j][1]));
    i = j;
  }
  if (boxA > 0) {
    ctx.save(); ctx.globalAlpha = boxA;
    rr(ctx, CAP.x, CAP.y, CAP.w, CAP.h, 30);
    ctx.fillStyle = 'rgba(255,255,255,0.045)'; ctx.fill();
    ctx.strokeStyle = lessonA > 0 ? `rgba(251,191,36,${0.15 + 0.5 * lessonA})` : 'rgba(255,255,255,0.08)'; ctx.lineWidth = lessonA > 0 ? 3 : 2; ctx.stroke();
    ctx.restore();
  }
  const cy = CAP.y + CAP.h / 2;
  const a0 = win(t, -1, 3.1);
  if (a0 > 0 && S.hint) text(ctx, say('hint', ep.hint), MID, cy + 18, F(800, 54), COL.white, 'center', a0, '0px', 860);
  const a1 = win(t, 3.0, T.rallyEnd);
  if (a1 > 0 && S.setup) {
    const [s0 = '', s1 = ''] = sayLines('setup', ep.setup);
    text(ctx, s0, MID, cy - 14, F(900, 66), setCol, 'center', a1, '0px', 860);
    text(ctx, s1, MID, cy + 64, F(700, 50), COL.white, 'center', a1, '0px', 860);
  }
  const a2 = win(t, T.rallyEnd, T.reveal, 0.2);
  if (a2 > 0) {
    // the UP / DOWN buttons, with the question above and the comment line below if they're on
    const q = S.question, cm = S.comment;
    const btnY = q && cm ? 165 : q ? 205 : cm ? 122 : 165;
    if (q) text(ctx, say('question', 'What happened next? 🤔'), MID, CAP.y + (cm ? 82 : 100), F(800, 52), COL.white, 'center', a2, '0px', 860);
    const pb = (x, label, col, phase) => {
      const s = 1 + 0.045 * Math.max(0, Math.sin(2 * Math.PI * 1.6 * (t - T.rallyEnd) + phase));
      ctx.save(); ctx.globalAlpha = a2; ctx.translate(x, CAP.y + btnY); ctx.scale(s, s);
      pill(ctx, -170, -50, 340, 100, col); text(ctx, label, 0, 20, F(900, 56), '#FFFFFF');
      ctx.restore();
    };
    pb(MID - 200, '↑ UP', COL.green, 0); pb(MID + 200, '↓ DOWN', COL.red, Math.PI);
    if (cm) text(ctx, say('comment', 'Comment before the reveal 👇'), MID, CAP.y + (q ? 290 : 258), F(700, q ? 40 : 42), COL.muted, 'center', a2, '0px', 860);
  }
  const a3 = win(t, T.reveal, T.lesson, 0.2);
  if (a3 > 0) {
    const c = ep.counter;
    if (S.counterLabel) text(ctx, say('counterLabel', c.label), MID, CAP.y + 92, F(700, 46), COL.white, 'center', a3 * 0.9, '0px', 860);
    ctx.save(); ctx.globalAlpha = a3;
    if (!S.counterValue) { /* switched off */ } else if (c.kind === 'pips') {
      const pips = xi !== null ? (m.extVal(xi) - ref) / (c.pip || 1e-4) : 0;
      rich(ctx, [{ text: `${pips < 0 ? '−' : '+'}${Math.round(Math.abs(pips)).toLocaleString('en-US')} pips`, font: F(900, 84), color: ansCol, glow: `rgba(${ansRGB},0.6)`, blur: 20 },
        { text: t >= T.name ? ' 😱' : '', font: F(900, 70), color: COL.white }], MID, CAP.y + 196, 860);
    } else if (c.kind === 'move') {
      const d = xi !== null ? m.extVal(xi) - ref : 0;
      rich(ctx, [{ text: fmtUnits(d, c.unit), font: F(900, 84), color: ansCol, glow: `rgba(${ansRGB},0.6)`, blur: 20 },
        { text: t >= T.name ? (up ? ' 🚀' : ' 😱') : '', font: F(900, 70), color: COL.white }], MID, CAP.y + 196, 860);
    } else {
      const val = c.base * (xi !== null ? m.extVal(xi) / ref : 1);
      rich(ctx, [
        { text: c.baseText, font: F(900, 70), color: COL.white },
        { text: '  →  ', font: F(700, 60), color: COL.muted },
        { text: fmtMoney(val, c.ccy), font: F(900, 70), color: ansCol, glow: `rgba(${ansRGB},0.6)`, blur: 20 },
        { text: t >= T.name ? (up ? ' 🤑' : ' 😱') : '', font: F(900, 62), color: COL.white },
      ], MID, CAP.y + 192, 860);
    }
    ctx.restore();
    if (S.counterNote) text(ctx, say('counterNote', c.note), MID, CAP.y + 270, F(600, 34), COL.muted, 'center', a3, '0px', 860);
  }
  if (lessonA > 0) {
    const [l1 = '', l2 = '', l3 = ''] = sayLines('lesson', ep.lesson);
    text(ctx, '💡 LESSON', MID, CAP.y + 70, F(900, 38), COL.amber, 'center', lessonA, '4px');
    text(ctx, l1, MID, CAP.y + 142, F(800, 52), COL.white, 'center', lessonA, '0px', 860);
    text(ctx, l2, MID, CAP.y + 212, F(800, 52), ansCol, 'center', sm((t - T.lesson - 0.5) / 0.3), '0px', 860);
    text(ctx, l3, MID, CAP.y + 284, F(700, 44, 'italic'), COL.amber, 'center', sm((t - T.lesson - 1.1) / 0.3), '0px', 860);
  }

  if (S.disclaimer) text(ctx, say('disclaimer', DISCLAIMER), MID, CAP.y + CAP.h + 46, F(600, 24), 'rgba(148,163,184,0.75)', 'center', 1, '0px', 860);

  ctx.restore(); // shake

  // vignette + flash
  if (revealed) {
    const vg = ctx.createRadialGradient(LW / 2, LH / 2, 500, LW / 2, LH / 2, 1150);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(${ansRGB},${(up ? 0.22 : 0.38) * prog})`);
    ctx.fillStyle = vg; ctx.fillRect(0, 0, LW, LH);
  }
  let fl = 0;
  if (t >= T.reveal) fl += 0.42 * Math.exp(-(t - T.reveal) / 0.12);
  const tb = m.appear[ep.ext];
  if (t >= tb && tb > T.reveal + 0.15) fl += 0.2 * Math.exp(-(t - tb) / 0.1);
  if (fl > 0.005) { ctx.fillStyle = `rgba(255,255,255,${fl})`; ctx.fillRect(0, 0, LW, LH); }
}

// A ready-to-use player for one episode on one canvas (any size, 9:16).
// draw(t) paints the frame at t seconds, including the seamless loop back to frame 0.
export function createGame(canvas, ep, { gameNo = 1, texts, words } = {}) {
  const m = getModel(ep);
  const S = textsFor(ep, texts), Wd = words || {};
  const ctx = canvas.getContext('2d');
  const scale = canvas.width / LW;
  const glow = document.createElement('canvas');
  glow.width = Math.max(2, Math.round(canvas.width / 6)); glow.height = Math.max(2, Math.round(canvas.height / 6));
  let first = null;
  const paint = (c, t) => { c.setTransform(scale, 0, 0, scale, 0, 0); drawFrame(c, t, m, gameNo, glow, S, Wd); c.setTransform(1, 0, 0, 1, 0, 0); };
  // Frame 0, kept for the loop. Call prime() before playing so the loop point costs nothing.
  const prime = () => {
    if (!first) { first = document.createElement('canvas'); first.width = canvas.width; first.height = canvas.height; }
    paint(first.getContext('2d'), 0);
  };
  return {
    total: T.end,
    prime,
    draw(t) {
      paint(ctx, t);
      const a = sm((t - T.loop) / (T.end - T.loop));
      if (a > 0) {
        if (!first) prime();
        ctx.save(); ctx.globalAlpha = a; ctx.drawImage(first, 0, 0); ctx.restore();
      }
    },
  };
}

// ── soundtrack (synthesised, ~19 s) ──────────────────────────────────────────
function rand(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}

export function synthSoundtrack(ep, sr = 44100) {
  const m = getModel(ep);
  const up = m.up;
  const N = Math.round(T.end * sr);
  const L = new Float32Array(N), R = new Float32Array(N);
  const r = rand(7);
  const len = d => Math.max(1, Math.floor(d * sr));
  const noise = n => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = (r() + r() + r() - 1.5) * 1.4; return x; };
  const biquad = (x, type, f, q = 0.707) => {
    f = Math.min(f, sr * 0.45);
    const w = 2 * Math.PI * f / sr, cw = Math.cos(w), al = Math.sin(w) / (2 * q);
    let b0, b1, b2;
    if (type === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; }
    else { b0 = al; b1 = 0; b2 = -al; }
    const a0 = 1 + al, a1 = -2 * cw, a2 = 1 - al;
    const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
    return y;
  };
  const norm = x => { let mx = 1e-9; for (let i = 0; i < x.length; i++) mx = Math.max(mx, Math.abs(x[i])); for (let i = 0; i < x.length; i++) x[i] /= mx; return x; };
  const add = (sig, t0, gain = 1, pan = 0) => {
    const i0 = Math.round(t0 * sr); if (i0 >= N) return;
    const a = (pan + 1) * Math.PI / 4, gl = gain * Math.cos(a) * Math.SQRT2, gr = gain * Math.sin(a) * Math.SQRT2;
    const n = Math.min(sig.length, N - i0);
    for (let i = 0; i < n; i++) { L[i0 + i] += sig[i] * gl; R[i0 + i] += sig[i] * gr; }
  };

  const kick = ({ f0 = 130, f1 = 45, sweep = 0.09, decay = 0.22, d = 0.6 } = {}) => {
    const n = len(d), out = new Float32Array(n);
    let nz = noise(n); for (let i = 0; i < n; i++) nz[i] *= Math.exp(-i / sr / 0.004);
    nz = norm(biquad(biquad(nz, 'hp', 1500), 'hp', 1500));
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / sweep)) / sr; out[i] = Math.sin(ph) * Math.exp(-t / decay) * Math.min(1, t / 0.002) + nz[i] * 0.15; }
    return out;
  };
  const hat = (d = 0.05) => { const n = len(d); const x = norm(biquad(biquad(noise(n), 'hp', 7000), 'hp', 7000)); for (let i = 0; i < n; i++) x[i] *= Math.exp(-i / sr / 0.012); return x; };
  const tick = (freq, d = 0.06) => { const n = len(d); const x = noise(n); for (let i = 0; i < n; i++) x[i] *= Math.exp(-i / sr / 0.006); return norm(biquad(x, 'bp', freq, 1.2)); };
  const beep = (freq, d = 0.2) => { const n = len(d), x = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / sr; x[i] = (Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(4 * Math.PI * freq * t)) * Math.min(1, t / 0.005) * Math.exp(-t / 0.09); } return x; };
  const boom = (d = 2.2, decay = 0.7) => {
    const n = len(d), x = new Float32Array(n);
    const lowN = norm(biquad(biquad(noise(n), 'lp', 500), 'lp', 500)), crack = norm(biquad(biquad(noise(n), 'hp', 2000), 'hp', 2000));
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (30 + 110 * Math.exp(-t / 0.25)) / sr; x[i] = Math.sin(ph) * Math.exp(-t / decay) + lowN[i] * Math.exp(-t / 0.35) * 0.5 + crack[i] * Math.exp(-t / 0.05) * 0.25; }
    return x;
  };
  const glide = (d, f0, f1) => {
    const n = len(d), x = new Float32Array(n); let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, u = t / d;
      ph += 2 * Math.PI * f0 * Math.pow(f1 / f0, u) * (1 + 0.012 * Math.sin(2 * Math.PI * 5.5 * t)) / sr;
      const tone = Math.sin(ph) + 0.5 * Math.sin(2 * ph + 0.3) + 0.25 * Math.sin(3 * ph) + 0.6 * Math.sin(ph * 1.006);
      x[i] = Math.tanh(0.8 * tone) * Math.min(1, t / 0.08) * Math.sqrt(Math.max(0, 1 - u));
    }
    return x;
  };
  const rumble = d => { const n = len(d); const x = norm(biquad(biquad(noise(n), 'lp', 160), 'lp', 160)); for (let i = 0; i < n; i++) { const t = i / sr; x[i] *= Math.min(1, t / 0.3) * Math.exp(-t / (d * 0.6)); } return x; };
  const riser = d => {
    const n = len(d), x = new Float32Array(n);
    const air = norm(biquad(biquad(noise(n), 'hp', 1500), 'lp', 9000)); let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, u = t / d; ph += 2 * Math.PI * 250 * Math.pow(4, u) / sr; x[i] = (Math.sin(ph) * 0.5 + 0.6 * air[i]) * u * u; }
    return x;
  };
  const chord = (freqs, d = 2.0, decay = 0.7) => {
    const n = len(d), x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / sr; let v = 0;
      for (const fr of freqs) for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * fr * h * t + h) / Math.pow(h, 1.3);
      x[i] = Math.tanh(0.5 * v) * Math.min(1, t / 0.012) * Math.exp(-t / decay);
    }
    return x;
  };
  const ding = (freq, d = 1.4) => {
    const n = len(d), x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      x[i] = (Math.sin(2 * Math.PI * freq * t) + 0.4 * Math.sin(2 * Math.PI * 2.01 * freq * t) * Math.exp(-t / 0.3) + 0.2 * Math.sin(2 * Math.PI * 3.02 * freq * t) * Math.exp(-t / 0.15))
        * Math.exp(-t / 0.55) * Math.min(1, t / 0.003);
    }
    return x;
  };
  const pad = d => {
    const n = len(d), x = new Float32Array(n), fs = [55, 82.41, 110.0, 164.81];
    for (let i = 0; i < n; i++) { const t = i / sr; let v = 0; fs.forEach((f, j) => { v += Math.sin(2 * Math.PI * f * t + j); }); x[i] = v * (0.7 + 0.3 * Math.sin(2 * Math.PI * 0.25 * t)) * Math.min(1, t / 1.0); }
    return x;
  };

  // ── score ──
  add(pad(T.reveal), 0, 0.035);
  for (let t0 = 0; t0 < T.rallyEnd - 0.01; t0 += 0.5) {               // a beat that builds through the setup
    add(kick(), t0, 0.38 + 0.25 * t0 / T.rallyEnd);
    add(hat(), t0 + 0.25, 0.05 + 0.04 * t0 / T.rallyEnd, 0.3);
  }
  add(riser(2.0), T.rallyEnd - 2.0, 0.22);
  add(kick({ decay: 0.35 }), T.rallyEnd, 0.6);                           // the chart stops
  for (let t0 = T.rallyEnd + 0.1, j = 0; t0 < T.reveal - 0.2; t0 += 0.5, j++) // clock: tick… tock…
    add(tick(j % 2 === 0 ? 3200 : 2400), t0, 0.16, j % 2 === 0 ? -0.45 : 0.45);
  [880, 880, 1320].forEach((f, i) => add(beep(f), T.count + i, 0.32));   // 3 · 2 · 1
  add(boom(), T.reveal, 0.95);                                            // the reveal
  if (up) { add(glide(T.revealDur + 0.1, 110, 880), T.reveal + 0.05, 0.22); add(riser(1.2), T.reveal + 0.1, 0.12); }
  else { add(glide(T.revealDur + 0.1, 520, 70), T.reveal + 0.05, 0.26); add(rumble(T.revealDur + 0.4), T.reveal, 0.22); }
  for (const h of m.hits) {
    if (h.t <= T.reveal + 0.001 && !h.big) continue;
    if (h.big) { add(boom(1.6, 0.5), h.t, 0.75); if (up) add(ding(2093, 0.9), h.t + 0.02, 0.1); }
    else add(kick({ f0: up ? 150 : 110, decay: 0.3 }), h.t, 0.55);
  }
  add(chord(up ? [110.0, 164.81, 220.0, 277.18] : [110.0, 164.81, 220.0, 261.63]), T.name, 0.3); // the name
  add(ding(1568), T.lesson, 0.26);                                        // lesson
  add(ding(1046.5, 1.0), T.cta, 0.2); add(ding(1568, 1.2), T.cta + 0.12, 0.2);

  // ── master: fade into the loop, soft clip, normalise ──
  const i0 = Math.round(T.loop * sr);
  let peak = 1e-9;
  const k = Math.tanh(1.2);
  for (let i = 0; i < N; i++) {
    const fade = i < i0 ? 1 : Math.pow(1 - (i - i0) / (N - i0), 1.5);
    L[i] = Math.tanh(1.2 * L[i] * fade) / k; R[i] = Math.tanh(1.2 * R[i] * fade) / k;
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const g = 0.89 / peak;
  for (let i = 0; i < N; i++) { L[i] *= g; R[i] *= g; }
  return { L, R, sampleRate: sr };
}

const buffers = new Map();
export function soundtrackBuffer(audioCtx, ep) {
  const key = `${ep.id}@${audioCtx.sampleRate}`;
  if (buffers.has(key)) return buffers.get(key);
  const { L, R } = synthSoundtrack(ep, audioCtx.sampleRate);
  const buf = audioCtx.createBuffer(2, L.length, audioCtx.sampleRate);
  buf.getChannelData(0).set(L); buf.getChannelData(1).set(R);
  buffers.set(key, buf);
  return buf;
}

// ── post text ────────────────────────────────────────────────────────────────
export function postFor(ep, n, { nameHidden = false } = {}) {
  const titles = ep.post.titles.map(s => s.replace('{n}', n));
  let description = ep.post.description;
  if (nameHidden) {
    description = description.replace('The name is revealed at the end.', 'Can you guess the name too? Comment it below!')
      .replace(/\s#[^\s#]+$/, ''); // the last hashtag is the name
  }
  return { titles, description, pinned: ep.post.pinned, igCaption: `${titles[0]}\n\n${description}` };
}

// ── progress: which charts are already posted ────────────────────────────────
const KEY = 'cg_posted';
export function getPosted() {
  try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}
function savePosted(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch {} return list; }
export function markPosted(id, n) { return savePosted([...getPosted().filter(p => p.id !== id), { id, n, at: Date.now() }]); }
export function unmarkPosted(id) { return savePosted(getPosted().filter(p => p.id !== id)); }
export function nextGameNumber(posted = getPosted()) { return posted.reduce((mx, p) => Math.max(mx, +p.n || 0), 0) + 1; }

// Shared with the other Shorts (Market Race, $1,000 If, Guess the Market).
export { rr, text, rich, pill, F, COL, setLS, clamp, sm, outCubic, outBack, win, rand, DISCLAIMER };
