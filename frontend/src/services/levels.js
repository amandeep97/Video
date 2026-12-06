// Market levels for the trading channel. Every number that ends up on a card
// or in a caption is computed here from the candle the user types in (read off
// the TradingView app) — nothing is guessed by AI.

export const INSTRUMENTS = [
  { id: 'NIFTY',     name: 'NIFTY 50',   short: 'NIFTY',      tv: 'NSE:NIFTY',      tags: ['#nifty', '#nifty50', '#niftyanalysis'] },
  { id: 'BANKNIFTY', name: 'BANK NIFTY', short: 'BANK NIFTY', tv: 'NSE:BANKNIFTY',  tags: ['#banknifty', '#niftybank'] },
  { id: 'FINNIFTY',  name: 'FIN NIFTY',  short: 'FIN NIFTY',  tv: 'NSE:CNXFINANCE', tags: ['#finnifty'] },
  { id: 'SENSEX',    name: 'SENSEX',     short: 'SENSEX',     tv: 'BSE:SENSEX',     tags: ['#sensex'] },
  { id: 'CUSTOM',    name: '',           short: '',           tv: '',               tags: [] },
];

export const FORMATS = [
  { id: 'D', tf: 'D', label: "Tomorrow's levels", tag: "TOMORROW'S LEVELS", when: 'Post after the 3:30 PM close (6–8 PM works well)' },
  { id: 'P', tf: 'D', label: 'Opening levels',    tag: 'OPENING LEVELS',    when: 'Post 8:00–9:00 AM, before the bell' },
  { id: 'W', tf: 'W', label: 'Next week',         tag: 'NEXT WEEK LEVELS',  when: 'Post Saturday or Sunday' },
];

export function instrumentFor(id, customName = '') {
  const base = INSTRUMENTS.find(i => i.id === id) || INSTRUMENTS[0];
  if (base.id !== 'CUSTOM') return { ...base, key: base.id };
  const name = customName.trim().toUpperCase() || 'STOCK';
  const tag = '#' + name.toLowerCase().replace(/[^a-z0-9]/g, '');
  return { ...base, name, short: name, tags: tag.length > 1 ? [tag] : [], key: `X:${name}` };
}

// ── CPR width: what counts as narrow or wide ────────────────────────────────
// 33rd and 67th percentiles of CPR width (% of pivot), measured on TradingView
// data in Dec 2026 — daily: last 600 sessions, weekly: last 260 weeks.
const CPR_BANDS = {
  NIFTY:     { D: [0.097, 0.214], W: [0.295, 0.626] },
  BANKNIFTY: { D: [0.114, 0.246], W: [0.308, 0.707] },
  FINNIFTY:  { D: [0.115, 0.262], W: [0.326, 0.714] },
  SENSEX:    { D: [0.096, 0.219], W: [0.294, 0.620] },
};
// The same cut-offs as a share of the average bar range come out at ~0.10 and
// ~0.23 for all four indices, so anything else the user types uses that.
const BAND_RATIO = [0.10, 0.23];

// What actually happened after each setup, measured on the same data. Shown
// only for the index and timeframe it was measured on — never extrapolated.
//   openAbove: opened above the CPR → closed above it (%)
//   openBelow: opened below the CPR → closed below it (%)
//   pivot:     the pivot was touched during the session (%)
//   r1Break:   R1 was hit → closed above it (%); s1Break likewise below S1
//   narrow / wide: closed beyond R1 or S1 after a narrow / wide CPR (%)
export const FACTS = {
  NIFTY: {
    D: { span: '600 sessions', openAbove: 69, openBelow: 69, pivot: 58, r1Break: 55, s1Break: 60, narrow: 60, wide: 41 },
    W: { span: '260 weeks',    openAbove: 67, openBelow: 58, pivot: 67, r1Break: 57, s1Break: 52, narrow: 56, wide: 32 },
  },
  BANKNIFTY: {
    D: { span: '600 sessions', openAbove: 69, openBelow: 63, pivot: 63, r1Break: 53, s1Break: 54, narrow: 56, wide: 38 },
  },
};

// ── the maths ───────────────────────────────────────────────────────────────
// Classic ("Traditional" on TradingView) pivots, CPR and Camarilla.
export function computeLevels({ o, h, l, c }) {
  const p = (h + l + c) / 3;
  const bc = (h + l) / 2;
  const tc = 2 * p - bc;
  const rg = h - l;
  return {
    p,
    top: Math.max(tc, bc),
    bot: Math.min(tc, bc),
    r1: 2 * p - l,
    s1: 2 * p - h,
    r2: p + rg,
    s2: p - rg,
    r3: h + 2 * (p - l),
    s3: l - 2 * (h - p),
    h3: c + (1.1 * rg) / 4,
    l3: c - (1.1 * rg) / 4,
    h4: c + (1.1 * rg) / 2,
    l4: c - (1.1 * rg) / 2,
    width: (Math.abs(tc - bc) / p) * 100,
    // Close location: +1 = closed at the high, -1 = at the low.
    clv: rg > 0 ? ((c - l) - (h - c)) / rg : 0,
  };
}

export function cprType(width, instId, tf, typicalRangePct) {
  const band = CPR_BANDS[instId]?.[tf] || (typicalRangePct > 0 ? BAND_RATIO.map(r => r * typicalRangePct) : null);
  if (!band) return 'normal';
  return width <= band[0] ? 'narrow' : width >= band[1] ? 'wide' : 'normal';
}

const num = v => {
  const n = parseFloat(String(v ?? '').replace(/[,\s₹]/g, ''));
  return Number.isFinite(n) ? n : NaN;
};

export function parseCandle(f) {
  const o = num(f.o), h = num(f.h), l = num(f.l), c = num(f.c);
  if ([o, h, l, c].some(v => !(v > 0))) return { error: 'Type all four numbers — Open, High, Low and Close.' };
  if (h < Math.max(o, l, c) || l > Math.min(o, h, c)) return { error: 'High has to be the biggest number and Low the smallest — looks like a typo.' };
  if (h === l) return { error: "High and Low can't be the same number." };
  return { candle: { o, h, l, c } };
}

export const parseNum = num;

// Pull O/H/L/C out of pasted text: "O 25677.65 H 25802.65 L 25457.15 C 25698.9",
// or just four numbers in that order.
export function parsePastedCandle(text) {
  const t = String(text || '').replace(/,/g, '');
  const out = {};
  for (const k of ['o', 'h', 'l', 'c']) {
    const m = t.match(new RegExp(`\\b${k}\\s*[:=]?\\s*(\\d+(?:\\.\\d+)?)`, 'i'));
    if (m) out[k] = m[1];
  }
  if (Object.keys(out).length === 4) return out;
  const nums = t.match(/\d+(?:\.\d+)?/g) || [];
  if (nums.length >= 4) return { o: nums[0], h: nums[1], l: nums[2], c: nums[3] };
  return null;
}

// ── formatting ──────────────────────────────────────────────────────────────
export function decimalsFor(ref) {
  return ref >= 1000 ? 0 : ref >= 100 ? 1 : 2;
}

export function fmtPrice(n, ref = n) {
  const d = decimalsFor(Math.abs(ref));
  return Number(n).toLocaleString('en-IN', { minimumFractionDigits: d, maximumFractionDigits: d });
}

export function fmtChange(c, prev) {
  if (!(prev > 0)) return '';
  const pct = ((c - prev) / prev) * 100;
  return `${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(2)}%`;
}

// ── dates (all as YYYY-MM-DD, market time = IST) ────────────────────────────
const DAY = 86400000;
const toDate = s => new Date(`${s}T00:00:00Z`);
export const iso = d => d.toISOString().slice(0, 10);
export const addDays = (s, n) => iso(new Date(toDate(s).getTime() + n * DAY));
const dow = s => toDate(s).getUTCDay();
export const isWeekend = s => dow(s) === 0 || dow(s) === 6;
export function nextWeekday(s) { let d = addDays(s, 1); while (isWeekend(d)) d = addDays(d, 1); return d; }
export function prevWeekday(s) { let d = addDays(s, -1); while (isWeekend(d)) d = addDays(d, -1); return d; }
export const weekStart = s => addDays(s, -((dow(s) + 6) % 7));

const istNow = () => new Date(Date.now() + 330 * 60000);
export const todayIST = () => iso(istNow());

// Which candle to type and which session the levels are for, given the time now.
export function defaultDates(format, now = istNow()) {
  const today = iso(now);
  const afterClose = now.getUTCHours() * 60 + now.getUTCMinutes() >= 15 * 60 + 30;
  if (format === 'W') {
    const mon = weekStart(today);
    const weekDone = isWeekend(today) || (dow(today) === 5 && afterClose);
    const candle = weekDone ? mon : addDays(mon, -7);
    return { candle, forDate: addDays(candle, 7) };
  }
  if (format === 'P') {
    const forDate = isWeekend(today) ? nextWeekday(today) : today;
    return { candle: prevWeekday(forDate), forDate };
  }
  const candle = !isWeekend(today) && afterClose ? today : prevWeekday(today);
  return { candle, forDate: nextWeekday(candle) };
}

// Best format to open with right now: weekend → next week, before the bell → opening levels.
export function suggestFormat(now = istNow()) {
  const today = iso(now);
  if (isWeekend(today)) return 'W';
  return now.getUTCHours() * 60 + now.getUTCMinutes() < 9 * 60 + 15 ? 'P' : 'D';
}

export function dayLabel(s, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return toDate(s).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });
}

export const weekdayName = s => dayLabel(s, { weekday: 'long' });

// "7–11 Dec" (or "28 Dec–1 Jan")
export function weekLabel(mon) {
  const fri = addDays(mon, 4);
  const a = toDate(mon), b = toDate(fri);
  return a.getUTCMonth() === b.getUTCMonth()
    ? `${a.getUTCDate()}–${dayLabel(fri, { day: 'numeric', month: 'short' })}`
    : `${dayLabel(mon, { day: 'numeric', month: 'short' })}–${dayLabel(fri, { day: 'numeric', month: 'short' })}`;
}

export const yearOf = s => toDate(s).getUTCFullYear();

// ── history: every analysis is saved so the next one can check it ───────────
const HIST = 'mkt_history';

export function getHistory() {
  try { return JSON.parse(localStorage.getItem(HIST) || '[]'); } catch { return []; }
}

export const entryId = (instKey, tf, candleDate) => `${instKey}:${tf}:${candleDate}`;

export function saveEntry(e) {
  const all = getHistory().filter(x => x.id !== e.id);
  all.push(e);
  all.sort((a, b) => b.candleDate.localeCompare(a.candleDate) || (b.at || 0) - (a.at || 0));
  try { localStorage.setItem(HIST, JSON.stringify(all.slice(0, 400))); } catch {}
}

export function updateEntry(id, patch) {
  const all = getHistory();
  const i = all.findIndex(x => x.id === id);
  if (i < 0) return;
  all[i] = { ...all[i], ...patch };
  try { localStorage.setItem(HIST, JSON.stringify(all)); } catch {}
}

export function deleteEntry(id) {
  try { localStorage.setItem(HIST, JSON.stringify(getHistory().filter(x => x.id !== id))); } catch {}
}

export function historyFor(instKey, tf) {
  return getHistory().filter(e => e.instKey === instKey && e.tf === tf);
}

// The levels that were made FOR this session — the ones this candle can check.
export function levelsMadeFor(instKey, tf, sessionDate) {
  return historyFor(instKey, tf).find(e => e.forDate === sessionDate && e.candleDate !== sessionDate) || null;
}

// Close of the session before this one, if the user saved it.
export function previousClose(instKey, tf, candleDate) {
  const maxGap = tf === 'W' ? 9 : 5;
  const prev = historyFor(instKey, tf).find(e => e.candleDate < candleDate);
  if (!prev) return null;
  const gap = (toDate(candleDate) - toDate(prev.candleDate)) / DAY;
  return gap <= maxGap ? prev.candle.c : null;
}

export function typicalRangePct(instKey, tf) {
  const h = historyFor(instKey, tf).slice(0, 20);
  if (h.length < 3) return null;
  return h.reduce((s, e) => s + ((e.candle.h - e.candle.l) / e.candle.c) * 100, 0) / h.length;
}

// ── scorecard: how did the saved levels do on this candle? ──────────────────
export function checkLevels(prev, { o, h, l, c }) {
  const lv = prev.lv;
  const side = x => (x > lv.top ? 'above' : x < lv.bot ? 'below' : 'inside');
  let up = null, down = null;
  for (const k of ['r3', 'r2', 'r1']) if (h >= lv[k]) { up = { k, v: lv[k], held: c < lv[k] }; break; }
  for (const k of ['s3', 's2', 's1']) if (l <= lv[k]) { down = { k, v: lv[k], held: c > lv[k] }; break; }
  return {
    forDate: prev.forDate,
    type: prev.type,
    lv: { p: lv.p, r1: lv.r1, s1: lv.s1, top: lv.top, bot: lv.bot },
    h, l, c,
    up,
    down,
    shortOfR1: up ? null : lv.r1 - h,
    shortOfS1: down ? null : l - lv.s1,
    pivot: l <= lv.p && h >= lv.p,
    open: side(o),
    close: side(c),
    trend: c > lv.r1 || c < lv.s1,
  };
}

// Did the setup do what the data says it usually does?
export function setupHit(chk) {
  if (!chk) return null;
  if (chk.type === 'narrow') return { kind: 'cpr', hit: chk.trend };
  if (chk.type === 'wide') return { kind: 'cpr', hit: !chk.trend };
  if (chk.open !== 'inside') return { kind: 'open', hit: chk.open === chk.close };
  return null;
}

export function trackStats(instKey, tf) {
  const all = historyFor(instKey, tf).filter(e => e.check);
  const cpr = { hit: 0, n: 0 }, open = { hit: 0, n: 0 };
  for (const e of all) {
    const s = setupHit(e.check);
    if (!s) continue;
    const b = s.kind === 'cpr' ? cpr : open;
    b.n++; if (s.hit) b.hit++;
  }
  return { cpr, open, checked: all.length };
}
