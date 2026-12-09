// "No-clue" charts: real candles on a short timeframe (15 min to 4 hours) with the
// name, the dates and the market hidden until the answer. Viewers can only read the
// price. Pure functions: the chart bank is built from them offline, from real
// prices (via TradingView), and checked before it ships.
//
// Every number on screen comes straight from the candles: the move, how long it
// took, and how many "normal" candles it was worth (the average high-to-low range
// of the candles before NOW).

import { fmtPct } from './chartGame.js';

export const BLIND_TFS = ['15m', '30m', '1h', '4h'];
export const TF_SEC = { '15m': 900, '30m': 1800, '1h': 3600, '4h': 14400 };
export const TF_LABEL = { '15m': '15-min', '30m': '30-min', '1h': '1-hour', '4h': '4-hour' };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// ── formatting ───────────────────────────────────────────────────────────────
const num = (x, dp = 0) => x.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });

export function fmtPrice(p, dp) {
  if (dp != null) return num(p, dp);
  if (p >= 1000) return num(p, 0);
  return String(Number(p.toPrecision(5)));
}

// 45 minutes · 6 hours · 3 days · 2 weeks
export function fmtDur(sec) {
  const h = sec / 3600;
  if (h < 1.5) return `${Math.round(sec / 60)} minutes`;
  if (h < 36) return `${Math.round(h)} hours`;
  const d = h / 24;
  return d < 13.5 ? `${Math.round(d)} days` : `${Math.round(d / 7)} weeks`;
}

function fmtDates(t0, t1) {
  const a = new Date(t0 * 1000), b = new Date(t1 * 1000);
  const ma = MON[a.getUTCMonth()], mb = MON[b.getUTCMonth()], ya = a.getUTCFullYear(), yb = b.getUTCFullYear();
  if (ya !== yb) return `${ma} ${a.getUTCDate()}, ${ya} → ${mb} ${b.getUTCDate()}, ${yb}`;
  if (ma !== mb) return `${ma} ${a.getUTCDate()} → ${mb} ${b.getUTCDate()}, ${yb}`;
  if (a.getUTCDate() !== b.getUTCDate()) return `${ma} ${a.getUTCDate()}–${b.getUTCDate()}, ${yb}`;
  return `${ma} ${a.getUTCDate()}, ${yb}`;
}

// ── trading days: when a new "day" starts for each market ────────────────────
// Forex, gold and index CFDs roll at 5 pm New York; India uses the NSE date;
// crypto uses the UTC date.
function nyOffset(t) { // −4 h in US summer time, −5 h otherwise
  const y = new Date(t * 1000).getUTCFullYear();
  const sunday = (month, nth) => { const d = new Date(Date.UTC(y, month, 1)); const first = (7 - d.getUTCDay()) % 7; return Date.UTC(y, month, 1 + first + 7 * (nth - 1)) / 1000; };
  const start = sunday(2, 2) + 7 * 3600, end = sunday(10, 1) + 6 * 3600;
  return t >= start && t < end ? -4 * 3600 : -5 * 3600;
}
function dayKey(t, market) {
  if (market === 'Crypto') return Math.floor(t / 86400);
  if (market === 'India') return Math.floor((t + 19800) / 86400);
  return Math.floor((t + nyOffset(t) + 7 * 3600) / 86400);
}

function makeTicks(B, market) {
  const days = B.map(b => dayKey(b.t, market));
  const nDays = new Set(days).size;
  const unit = nDays <= 8 ? 'Day' : 'Week';
  const key = unit === 'Day' ? days : days.map(d => Math.floor((d + 3) / 7)); // weeks start on Monday
  const starts = [];
  for (let i = 1; i < B.length; i++) if (key[i] !== key[i - 1]) starts.push(i);
  // a short first (partial) day isn't labelled, so labels never crowd each other
  const marks = !starts.length || starts[0] > B.length * 0.12 ? [0, ...starts] : starts;
  return marks.map((i, j) => [i, `${unit} ${j + 1}`]);
}

// ── find the big, clean moves in a series ────────────────────────────────────
// B: candles [{ t (unix s), o, h, l, c }] oldest first.
// A window is S setup candles up to NOW (index f), then R reveal candles.
// Score: how many "normal candles" the move was worth, and how cleanly it went.
export function scanMoves(B, { S = 80, Rmin = 18, Rmax = 40, minK = 5, avoid = [] } = {}) {
  const N = B.length, out = [];
  if (N < S + Rmin) return out;
  const rng = B.map(b => b.h - b.l);
  for (let f = S - 1; f + Rmin < N; f++) {
    const s = f - S + 1, ref = B[f].c;
    let normal = 0, setHi = -Infinity, setLo = Infinity;
    for (let i = s; i <= f; i++) { normal += rng[i]; setHi = Math.max(setHi, B[i].h); setLo = Math.min(setLo, B[i].l); }
    normal /= S;
    if (!(normal > 0)) continue;
    let hi = -Infinity, hiI = -1, lo = Infinity, loI = -1, best = null;
    for (let e = f + 1; e < N && e - f <= Rmax; e++) {
      if (B[e].h > hi) { hi = B[e].h; hiI = e; }
      if (B[e].l < lo) { lo = B[e].l; loI = e; }
      const R = e - f;
      if (R < Rmin) continue;
      const up = B[e].c > ref, ext = up ? hi : lo, xi = up ? hiI : loI;
      const move = Math.abs(ext - ref);
      if (!(move > 0)) continue;
      const adverse = Math.max(0, up ? ref - lo : hi - ref) / move;
      const hold = Math.abs(B[e].c - ref) / move;
      const k = move / normal;
      if (k < minK || hold < 0.45 || adverse > 0.4 || xi - f < 2) continue;
      const breakout = up ? ext > setHi : ext < setLo;
      const tail = (e - xi) / R;
      const score = k * (0.55 + 0.45 * hold) * (1 - adverse) * (breakout ? 1 : 0.55) * (tail > 0.6 ? 0.8 : 1) / (1 + 0.004 * R);
      if (!best || score > best.score) best = { s, f, e, up, k, score, xi, hold, adverse, breakout };
    }
    if (best) out.push(best);
  }
  out.sort((a, b) => b.score - a.score);
  const picked = [], taken = avoid.map(w => [w.s, w.e]);
  for (const w of out) {
    if (taken.some(([a, b]) => w.f - S / 2 <= b && w.e >= a)) continue;
    picked.push(w); taken.push([w.s, w.e]);
  }
  return picked;
}

// ── describe the setup (what a viewer sees before NOW) ───────────────────────
function setupShape(B, s, f) {
  let hi = -Infinity, lo = Infinity;
  for (let i = s; i <= f; i++) { hi = Math.max(hi, B[i].h); lo = Math.min(lo, B[i].l); }
  const span = hi - lo || 1e-12, net = B[f].c - B[s].c, mid = Math.floor((s + f) / 2);
  const h1 = B[mid].c - B[s].c, h2 = B[f].c - B[mid].c;
  const pos = (B[f].c - lo) / span;
  if (Math.abs(net) / span >= 0.5) { // a trend: measured from its last low (up) or high (down)
    let i0 = s;
    for (let i = s; i <= f; i++) if (net > 0 ? B[i].l <= B[i0].l : B[i].h >= B[i0].h) i0 = i;
    return { kind: net > 0 ? 'up' : 'down', pos, span, from: i0 };
  }
  if (Math.abs(h1) > 0.45 * span && Math.abs(h2) > 0.3 * span && Math.sign(h1) !== Math.sign(h2)) return { kind: h1 < 0 ? 'dip' : 'pop', pos, span };
  return { kind: 'range', pos, span };
}

const SETUP = {
  up: d => [[`Going up for ${d} 📈`, 'Buyers in control…'], 'green'],
  down: d => [[`Falling for ${d} 📉`, 'Sellers in control…'], 'red'],
  dip: () => [['A big drop… then a bounce', 'Will the bounce last? 🤔'], 'blue'],
  pop: () => [['A big rally… then a drop', 'Is the rally over? 🤔'], 'blue'],
  range: (d, pos) => [[`Stuck in a range for ${d} 😴`, pos > 0.66 ? 'Now near the top of the range…' : pos < 0.34 ? 'Now near the bottom of the range…' : 'Right in the middle of the range…'], 'blue'],
};

const LESSON = {
  // a tight range, then a move at least twice its height
  'range-UP': ['A long, quiet range…', '…then a big breakout UP 🚀', 'Quiet markets often wake up hard.'],
  'range-DOWN': ['A long, quiet range…', '…then a big break DOWN 💥', 'Quiet markets often wake up hard.'],
  // a wide range: where the price sat at NOW tells the story
  'top-UP': ['It pushed at the top of the range…', null, 'When the ceiling breaks, it can fly.'],
  'top-DOWN': ['It failed at the top of the range…', null, "Ranges don't last forever."],
  'bottom-UP': ['It held the bottom of the range…', null, "Ranges don't last forever."],
  'bottom-DOWN': ['It sat on the floor of the range…', null, 'When the floor breaks, it can fall fast.'],
  'middle-UP': ['No clear direction…', null, "Ranges don't last forever."],
  'middle-DOWN': ['No clear direction…', null, "Ranges don't last forever."],
  'up-UP': ['The trend was up…', '…and it kept climbing 🚀', 'The trend is your friend.'],
  'up-DOWN': ['It was going up…', '…then it fell hard 💥', 'Trends can flip fast. Use a stop-loss.'],
  'down-DOWN': ['The trend was down…', '…and it kept falling 💥', "Don't try to catch a falling knife."],
  'down-UP': ['It was falling…', '…then it ripped higher 🚀', 'Trends can flip fast. Use a stop-loss.'],
  'dip-UP': ['The bounce looked weak…', '…but buyers took over 🚀', 'Watch who wins the last move.'],
  'dip-DOWN': ["The bounce didn't last…", '…sellers came back 💥', 'A bounce is not a new trend.'],
  'pop-DOWN': ['The rally faded…', '…and the fall got worse 💥', 'Watch who wins the last move.'],
  'pop-UP': ['The drop was a trap…', '…buyers came back 🚀', 'A dip is not a new trend.'],
};

// ── one episode ──────────────────────────────────────────────────────────────
// meta: { id, market, name, ticker, tf, unit: 'pips' | 'usd' | 'points' | 'money', pip, dp, ccy, spoiler }
export function buildBlind(Ball, { s, f, e }, meta) {
  const B = Ball.slice(s, e + 1), F = f - s, N = B.length;
  const ref = B[F].c, end = B[N - 1].c, up = end > ref;
  let xi = F + 1;
  for (let i = F + 1; i < N; i++) if (up ? B[i].h > B[xi].h : B[i].l < B[xi].l) xi = i;
  const ext = up ? B[xi].h : B[xi].l, move = ext - ref;
  const tf = meta.tf, tfs = TF_SEC[tf], tfl = TF_LABEL[tf];
  let normal = 0;
  for (let i = 0; i <= F; i++) normal += B[i].h - B[i].l;
  normal /= F + 1;
  const k = Math.abs(move) / normal;

  // big candles in the answer's direction → the hits (shake/boom)
  const body = i => B[i].c - B[i].o;
  const rev = []; for (let i = F + 1; i < N; i++) rev.push(i);
  const med = rev.map(i => Math.abs(body(i))).sort((a, b) => a - b)[rev.length >> 1] || 0;
  const hits = rev.filter(i => i !== xi && (up ? body(i) : -body(i)) > Math.max(2.5 * med, 0.6 * normal))
    .sort((a, b) => Math.abs(body(b)) - Math.abs(body(a))).slice(0, 3).sort((a, b) => a - b);

  const shape = setupShape(B, 0, F);
  const [setup, setupCol] = SETUP[shape.kind](fmtDur(B[F].t + tfs - B[shape.from ?? 0].t), shape.pos);
  let key = shape.kind;
  if (key === 'range' && Math.abs(move) < 2 * shape.span) key = shape.pos > 0.66 ? 'top' : shape.pos < 0.34 ? 'bottom' : 'middle';
  const lesson = [...LESSON[`${key}-${up ? 'UP' : 'DOWN'}`]];
  if (!lesson[1]) { // "broke out" only when it really left the range
    let sHi = -Infinity, sLo = Infinity;
    for (let i = 0; i <= F; i++) { sHi = Math.max(sHi, B[i].h); sLo = Math.min(sLo, B[i].l); }
    const broke = up ? ext > sHi : ext < sLo;
    lesson[1] = up ? (broke ? '…then it broke out UP 🚀' : '…then it rallied hard 🚀') : (broke ? '…then it broke DOWN 💥' : '…then it dropped hard 💥');
  }

  const toExt = fmtDur(B[xi].t - B[F].t), quick = xi - F <= (N - 1 - F) / 2;
  const verb = up ? (quick ? 'jumped' : 'climbed') : 'fell';
  const label = `${quick ? 'In just' : 'Over the next'} ${toExt}, the price ${verb}…`;
  const times = `${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}× a normal ${tfl} candle`;
  let counter;
  if (meta.unit === 'money') {
    counter = { kind: 'money', ccy: '$', base: 1000, baseText: '$1,000', label: '$1,000 bought at NOW…', note: `in ${toExt} · ${times}` };
  } else if (meta.unit === 'pips') {
    counter = { kind: 'pips', pip: meta.pip, label, note: `(that's ${times})` };
  } else {
    counter = { kind: 'move', unit: meta.unit, label, note: `(that's ${times})` };
  }

  const fut = B[N - 1].t + tfs - (B[F].t + tfs);
  const span = fmtDates(B[0].t, B[N - 1].t);
  const titles = [
    `UP or DOWN? 🤔 ${tfl} chart, name hidden | Chart Game #{n}`,
    'Can you read this chart? No name, no dates 🙈 | Chart Game #{n}',
    `Real ${tfl} chart: what happened next? 📈📉 | Chart Game #{n}`,
  ];
  const description = `A real ${tfl} chart with the name and dates hidden. Can you read the price alone?\n`
    + 'Comment UP or DOWN before the reveal! 👇\n\n'
    + 'Real exchange prices. The name is revealed at the end.\n'
    + 'Educational only. Not investment advice.\n\n'
    + `#trading #priceaction #daytrading #chartgame #${meta.spoiler}`;

  const round = v => (meta.dp != null ? Number(v.toFixed(meta.dp)) : Number(v.toPrecision(8)));
  const cc = meta.ccy || '';
  return {
    id: meta.id, blind: true, market: meta.market, answer: up ? 'UP' : 'DOWN',
    name: meta.name, ticker: meta.ticker, src: `REAL PRICES · ${tfl.toUpperCase()} CANDLES`,
    tf, ccy: '', dp: meta.dp ?? null, tag: 'start',
    hint: '🙈 No name. No dates. Just price.',
    setup, setupCol, lesson, counter,
    banner: { move: [cc + fmtPrice(ref, meta.dp), cc + fmtPrice(ext, meta.dp), fmtPct(ext / ref - 1, false, true)], dates: `${tfl} chart · ${span}` },
    freeze: F, ext: xi, hits, ticks: makeTicks(B, meta.market), future: `NEXT ${fmtDur(fut).toUpperCase()}?`,
    bars: B.map(b => [round(b.o), round(b.h), round(b.l), round(b.c)]),
    post: { titles, description, pinned: 'What did you guess, UP or DOWN? 👇 Next chart tomorrow.' },
    period: `${span} · ${tfl}`,
    stats: { k: Math.round(k * 10) / 10, t0: B[0].t, tNow: B[F].t, t1: B[N - 1].t },
  };
}
