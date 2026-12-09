// Market levels for the trading channel. Every number that ends up on a card
// or in a caption is computed here from the candle the user types in (read off
// the TradingView app) — nothing is guessed by AI.

// ── markets ─────────────────────────────────────────────────────────────────
// Each market keeps its own clock. The daily candle closes at 3:30 PM IST for
// India, 4 PM New York for US stocks, 5 PM New York for forex and gold (the
// broker day), and 00:00 UTC — every day, weekends too — for crypto.
const NY = 'America/New_York';
const LDN = 'Europe/London';
export const GROUPS = [
  { id: 'IN',     label: '🇮🇳 India',        tz: 'Asia/Kolkata', close: 15 * 60 + 30 },
  { id: 'US',     label: '🇺🇸 US indices',   tz: NY,             close: 16 * 60 },
  { id: 'FX',     label: '💱 Forex & Gold', tz: NY,             close: 17 * 60 },
  { id: 'CRYPTO', label: '₿ Crypto',        tz: 'UTC',          close: 24 * 60 },
];
export const groupInfo = g => GROUPS.find(x => x.id === g) || GROUPS[0];

// dp: decimals shown · unit: how a distance is spoken (pts, pips or $)
// ex: a real candle, used as the example in the input boxes
export const INSTRUMENTS = [
  { id: 'NIFTY',     group: 'IN', name: 'NIFTY 50',   short: 'NIFTY',      tv: 'NSE:NIFTY',      tags: ['#nifty', '#nifty50', '#niftyanalysis'] },
  { id: 'BANKNIFTY', group: 'IN', name: 'BANK NIFTY', short: 'BANK NIFTY', tv: 'NSE:BANKNIFTY',  tags: ['#banknifty', '#niftybank'] },
  { id: 'FINNIFTY',  group: 'IN', name: 'FIN NIFTY',  short: 'FIN NIFTY',  tv: 'NSE:CNXFINANCE', tags: ['#finnifty'] },
  { id: 'SENSEX',    group: 'IN', name: 'SENSEX',     short: 'SENSEX',     tv: 'BSE:SENSEX',     tags: ['#sensex'] },

  { id: 'SPX', group: 'US', name: 'S&P 500',    title: 'S&P 500 (SPX)',    short: 'S&P 500', tv: 'SP:SPX',     tags: ['#sp500', '#spx', '#spy'],             dp: 0, unit: 'pts', ex: [7351.69, 7372.14, 7269.2, 7297.07] },
  { id: 'NDX', group: 'US', name: 'NASDAQ 100', title: 'Nasdaq 100 (NDX)', short: 'Nasdaq',  tv: 'NASDAQ:NDX', tags: ['#nasdaq', '#nasdaq100', '#ndx', '#qqq'], dp: 0, unit: 'pts', ex: [27119.58, 27274.09, 26791.54, 26895.39] },
  { id: 'DJI', group: 'US', name: 'DOW JONES',  title: 'Dow Jones (US30)', short: 'Dow',     tv: 'DJ:DJI',     tags: ['#dowjones', '#dow', '#us30'],          dp: 0, unit: 'pts', ex: [51143.43, 51372.54, 50641.45, 50760.79] },

  { id: 'EURUSD', group: 'FX', name: 'EUR/USD', title: 'EURUSD',        short: 'EUR/USD', tv: 'OANDA:EURUSD', tags: ['#eurusd'],                        dp: 4, unit: 'pips', pip: 0.0001, ex: [1.08152, 1.086, 1.07897, 1.0827] },
  { id: 'GBPUSD', group: 'FX', name: 'GBP/USD', title: 'GBPUSD',        short: 'GBP/USD', tv: 'OANDA:GBPUSD', tags: ['#gbpusd'],                        dp: 4, unit: 'pips', pip: 0.0001, ex: [1.29721, 1.30143, 1.2918, 1.29882] },
  { id: 'USDJPY', group: 'FX', name: 'USD/JPY', title: 'USDJPY',        short: 'USD/JPY', tv: 'OANDA:USDJPY', tags: ['#usdjpy'],                        dp: 2, unit: 'pips', pip: 0.01,   ex: [160.843, 161.168, 160.374, 160.726] },
  { id: 'XAUUSD', group: 'FX', name: 'GOLD',    title: 'Gold (XAUUSD)', short: 'Gold',    tv: 'OANDA:XAUUSD', tags: ['#gold', '#xauusd', '#goldprice'], dp: 1, unit: '$',                 ex: [3732.2, 3796.83, 3630.72, 3794.59] },

  { id: 'BTC', group: 'CRYPTO', name: 'BITCOIN',  title: 'Bitcoin (BTC)',  short: 'BTC', tv: 'COINBASE:BTCUSD', tags: ['#bitcoin', '#btc'],   dp: 0, unit: '$', ex: [45500, 45937.5, 40832.87, 43078.71] },
  { id: 'ETH', group: 'CRYPTO', name: 'ETHEREUM', title: 'Ethereum (ETH)', short: 'ETH', tv: 'COINBASE:ETHUSD', tags: ['#ethereum', '#eth'], unit: '$', ex: [1329.78, 1407.01, 1327.04, 1385.48] },
  { id: 'SOL', group: 'CRYPTO', name: 'SOLANA',   title: 'Solana (SOL)',   short: 'SOL', tv: 'COINBASE:SOLUSD', tags: ['#solana', '#sol'],     dp: 2, unit: '$', ex: [56.62, 59.8, 56.49, 58.73] },

  { id: 'CUSTOM', group: null, name: '', short: '', tv: '', tags: [] },
];

export const groupOf = id => INSTRUMENTS.find(i => i.id === id)?.group || null;
export const instrumentsIn = group => INSTRUMENTS.filter(i => i.group === group);

export const FORMATS = [
  { id: 'D', tf: 'D', label: "Tomorrow's levels", tag: "TOMORROW'S LEVELS", when: 'Post after the 3:30 PM close (6–8 PM works well)' },
  { id: 'P', tf: 'D', label: 'Opening levels',    tag: 'OPENING LEVELS',    when: 'Post 8:00–9:00 AM, before the bell' },
  { id: 'W', tf: 'W', label: 'Next week',         tag: 'NEXT WEEK LEVELS',  when: 'Post Saturday or Sunday' },
];

// The formats each market offers, with posting times in IST worked out for
// today's daylight-saving state in New York and London.
export function formatsFor(group = 'IN', at = Date.now()) {
  if (group === 'US') {
    return [
      { id: 'D', tf: 'D', label: 'Next session', tag: 'NEXT SESSION', when: `Post 5 AM–noon IST. Wall Street closed at ${istTimeOf(NY, 16 * 60, at)} IST` },
      { id: 'P', tf: 'D', label: 'US open levels', tag: 'US OPEN LEVELS', when: `Post 30–60 min before the US open (${istTimeOf(NY, 9 * 60 + 30, at)} IST), with the futures move` },
      { ...FORMATS[2], when: 'Post Saturday or Sunday' },
    ];
  }
  if (group === 'FX') {
    return [
      { id: 'D', tf: 'D', label: 'Daily levels', tag: 'DAILY LEVELS', when: `Post 9 AM–noon IST, before the London open (${istTimeOf(LDN, 8 * 60, at)} IST). The daily candle closes ${istTimeOf(NY, 17 * 60, at)} IST` },
      { ...FORMATS[2], when: `Post Saturday or Sunday. The forex week closes ${istTimeOf(NY, 17 * 60, at)} IST on Saturday` },
    ];
  }
  if (group === 'CRYPTO') {
    return [
      { id: 'D', tf: 'D', label: 'Daily levels', tag: 'DAILY LEVELS', when: 'Post 6–9 AM IST, right after the 5:30 AM IST daily close. Every day, weekends too' },
      { id: 'W', tf: 'W', label: 'Weekly levels', tag: 'WEEKLY LEVELS', when: 'Post Monday morning. The weekly candle closes 5:30 AM IST Monday' },
    ];
  }
  return FORMATS;
}

export function instrumentFor(id, customName = '', group = 'IN') {
  const base = INSTRUMENTS.find(i => i.id === id) || INSTRUMENTS[0];
  if (base.id !== 'CUSTOM') return { ...base, key: base.id };
  const g = GROUPS.some(x => x.id === group) ? group : 'IN';
  const name = customName.trim().toUpperCase() || ({ IN: 'STOCK', US: 'SYMBOL', FX: 'PAIR', CRYPTO: 'COIN' })[g];
  const tag = '#' + name.toLowerCase().replace(/[^a-z0-9]/g, '');
  // Indian custom names keep their old history key.
  return { ...base, group: g, name, short: name, tags: tag.length > 1 ? [tag] : [], key: g === 'IN' ? `X:${name}` : `X:${g}:${name}` };
}

// ── CPR width: what counts as narrow or wide ────────────────────────────────
// 33rd and 67th percentiles of CPR width (% of pivot), measured on TradingView
// data in Dec 2026 — daily: last 600 sessions, weekly: last 260 weeks.
const CPR_BANDS = {
  NIFTY:     { D: [0.097, 0.214], W: [0.295, 0.626] },
  BANKNIFTY: { D: [0.114, 0.246], W: [0.308, 0.707] },
  FINNIFTY:  { D: [0.115, 0.262], W: [0.326, 0.714] },
  SENSEX:    { D: [0.096, 0.219], W: [0.294, 0.620] },
  SPX:       { D: [0.095, 0.216], W: [0.350, 0.770] },
  NDX:       { D: [0.132, 0.291], W: [0.580, 1.106] },
  DJI:       { D: [0.108, 0.243], W: [0.257, 0.718] },
  EURUSD:    { D: [0.060, 0.136], W: [0.135, 0.300] },
  GBPUSD:    { D: [0.065, 0.146], W: [0.153, 0.371] },
  USDJPY:    { D: [0.076, 0.181], W: [0.194, 0.458] },
  XAUUSD:    { D: [0.173, 0.415], W: [0.326, 0.846] },
  BTC:       { D: [0.252, 0.621], W: [0.950, 2.159] },
  ETH:       { D: [0.334, 0.925], W: [1.234, 2.809] },
  SOL:       { D: [0.500, 1.126], W: [1.659, 3.816] },
};
// The same cut-offs as a share of the average bar range, per market — used
// for any symbol the user types in.
const BAND_RATIO = { IN: [0.10, 0.23], US: [0.09, 0.21], FX: [0.09, 0.21], CRYPTO: [0.08, 0.19] };

// Average bar range (% of price), same data.
const AVG_RANGE = {
  SPX: { D: 1.08, W: 3.09 }, NDX: { D: 1.47, W: 4.26 }, DJI: { D: 1.11, W: 2.83 },
  EURUSD: { D: 0.65, W: 1.57 }, GBPUSD: { D: 0.66, W: 1.71 }, USDJPY: { D: 0.83, W: 2.07 }, XAUUSD: { D: 2.01, W: 3.78 },
  BTC: { D: 3.27, W: 10.4 }, ETH: { D: 5.0, W: 14.2 }, SOL: { D: 5.5, W: 20.0 },
};
const GROUP_RANGE = { US: { D: 1.2, W: 3.3 }, FX: { D: 0.7, W: 1.8 }, CRYPTO: { D: 4.5, W: 14 } };

// What actually happened after each setup, measured on the same data. Shown
// only for the symbol and timeframe it was measured on — never extrapolated.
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
  SPX: {
    D: { span: '600 sessions', openAbove: 72, openBelow: 69, pivot: 55, r1Break: 60, s1Break: 53, narrow: 63, wide: 49 },
    W: { span: '260 weeks',    openAbove: 63, openBelow: 56, pivot: 67, r1Break: 62, s1Break: 50, narrow: 63, wide: 43 },
  },
  NDX: {
    D: { span: '600 sessions', openAbove: 76, openBelow: 73, pivot: 53, r1Break: 60, s1Break: 56, narrow: 63, wide: 46 },
    W: { span: '260 weeks',    openAbove: 69, openBelow: 57, pivot: 67, r1Break: 55, s1Break: 54, narrow: 57, wide: 40 },
  },
  DJI: {
    D: { span: '600 sessions', openAbove: 69, openBelow: 68, pivot: 61, r1Break: 54, s1Break: 56, narrow: 59, wide: 42 },
    W: { span: '260 weeks',    openAbove: 65, openBelow: 61, pivot: 68, r1Break: 60, s1Break: 51, narrow: 57, wide: 42 },
  },
  EURUSD: {
    D: { span: '600 sessions', openAbove: 53, openBelow: 60, pivot: 78, r1Break: 49, s1Break: 53, narrow: 51, wide: 37 },
    W: { span: '260 weeks',    openAbove: 59, openBelow: 65, pivot: 77, r1Break: 40, s1Break: 51, narrow: 56, wide: 26 },
  },
  GBPUSD: {
    D: { span: '600 sessions', openAbove: 51, openBelow: 52, pivot: 79, r1Break: 51, s1Break: 52, narrow: 53, wide: 36 },
    W: { span: '260 weeks',    openAbove: 57, openBelow: 64, pivot: 77, r1Break: 45, s1Break: 48, narrow: 47, wide: 26 },
  },
  USDJPY: {
    D: { span: '600 sessions', openAbove: 61, openBelow: 54, pivot: 77, r1Break: 57, s1Break: 46, narrow: 53, wide: 34 },
    W: { span: '260 weeks',    openAbove: 67, openBelow: 49, pivot: 69, r1Break: 54, s1Break: 38, narrow: 51, wide: 34 },
  },
  XAUUSD: {
    D: { span: '600 sessions', openAbove: 60, openBelow: 52, pivot: 73, r1Break: 57, s1Break: 51, narrow: 56, wide: 35 },
    W: { span: '260 weeks',    openAbove: 64, openBelow: 56, pivot: 72, r1Break: 55, s1Break: 42, narrow: 50, wide: 36 },
  },
  BTC: {
    D: { span: '600 days',  openAbove: 58, openBelow: 60, pivot: 76, r1Break: 48, s1Break: 50, narrow: 53, wide: 26 },
    W: { span: '260 weeks', openAbove: 57, openBelow: 54, pivot: 76, r1Break: 53, s1Break: 46, narrow: 48, wide: 32 },
  },
  ETH: {
    D: { span: '600 days',  openAbove: 59, openBelow: 58, pivot: 78, r1Break: 44, s1Break: 46, narrow: 48, wide: 24 },
    W: { span: '260 weeks', openAbove: 53, openBelow: 57, pivot: 78, r1Break: 51, s1Break: 50, narrow: 43, wide: 32 },
  },
  SOL: {
    D: { span: '600 days',  openAbove: 57, openBelow: 60, pivot: 77, r1Break: 47, s1Break: 50, narrow: 49, wide: 28 },
    // Weekly SOL: narrow and wide CPR weeks trended equally often (32% vs 33%) — no edge, so no claim.
    W: { span: '260 weeks', openAbove: 50, openBelow: 58, pivot: 79, r1Break: 54, s1Break: 52 },
  },
};

// Does the data back the "narrow = trend, wide = range" idea here? Symbols
// without measurements get the textbook idea; measured ones only if it held.
export function cprEdge(instId, tf) {
  const F = FACTS[instId]?.[tf];
  if (!F) return true;
  return F.narrow != null && F.wide != null && F.narrow - F.wide >= 8;
}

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

export function cprType(width, instId, tf, typicalRangePct, group = 'IN') {
  const ratio = BAND_RATIO[group] || BAND_RATIO.IN;
  const band = CPR_BANDS[instId]?.[tf] || (typicalRangePct > 0 ? ratio.map(r => r * typicalRangePct) : null);
  if (!band) return 'normal';
  return width <= band[0] ? 'narrow' : width >= band[1] ? 'wide' : 'normal';
}

const num = v => {
  const n = parseFloat(String(v ?? '').replace(/[,\s₹$]/g, ''));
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
    const m = t.match(new RegExp(`\\b${k}\\s*[:=]?\\s*\\$?(\\d+(?:\\.\\d+)?)`, 'i'));
    if (m) out[k] = m[1];
  }
  if (Object.keys(out).length === 4) return out;
  const nums = t.match(/\d+(?:\.\d+)?/g) || [];
  if (nums.length >= 4) return { o: nums[0], h: nums[1], l: nums[2], c: nums[3] };
  return null;
}

// A close this far from the previous one is probably a typo (per market).
export function maxJump(inst, tf = 'D') {
  const g = inst?.group || 'IN';
  const base = inst?.id === 'CUSTOM'
    ? { IN: 0.2, US: 0.25, FX: 0.1, CRYPTO: 0.5 }[g]
    : inst?.id === 'XAUUSD' ? 0.1 : { IN: 0.08, US: 0.08, FX: 0.04, CRYPTO: 0.3 }[g];
  return (base || 0.08) * (tf === 'W' ? 1.5 : 1);
}

// ── formatting ──────────────────────────────────────────────────────────────
export function decimalsFor(ref, inst) {
  if (inst?.dp != null) return inst.dp;
  const r = Math.abs(ref) || 0;
  const g = inst?.group || 'IN';
  if (g === 'FX') return r >= 1000 ? 1 : r >= 20 ? 2 : 4;
  if (g === 'CRYPTO') {
    if (r >= 1000) return 0;
    if (r >= 100) return 1;
    if (r >= 10) return 2;
    if (r >= 1) return 3;
    return r > 0 ? Math.min(8, 3 - Math.floor(Math.log10(r))) : 4; // 4 significant digits
  }
  return r >= 1000 ? 0 : r >= 100 ? 1 : 2;
}

const localeOf = inst => ((inst?.group || 'IN') === 'IN' ? 'en-IN' : 'en-US');

export function fmtPrice(n, ref = n, inst) {
  const d = decimalsFor(ref, inst);
  return Number(n).toLocaleString(localeOf(inst), { minimumFractionDigits: d, maximumFractionDigits: d });
}

// How a distance is spoken: points (indices), pips (currencies) or $ (gold, crypto).
export function unitOf(inst, ref) {
  if (inst?.unit) return { kind: inst.unit, pip: inst.pip };
  const g = inst?.group || 'IN';
  if (g === 'CRYPTO') return { kind: '$' };
  if (g === 'FX') return Math.abs(ref) >= 500 ? { kind: '$' } : { kind: 'pips', pip: Math.abs(ref) < 20 ? 0.0001 : 0.01 };
  return { kind: 'pts' };
}

export function fmtDistance(d, ref, inst) {
  const u = unitOf(inst, ref);
  const v = Math.abs(d);
  if (u.kind === 'pips') return `${(Math.round((v / u.pip) * 10) / 10).toLocaleString('en-US')} pips`;
  if (u.kind === '$') return `$${fmtPrice(v, ref, inst)}`;
  return `${fmtPrice(v, ref, inst)} pts`;
}

export function fmtChange(c, prev) {
  if (!(prev > 0)) return '';
  const pct = ((c - prev) / prev) * 100;
  return `${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(2)}%`;
}

// "Just short of R1" counts as close if it's within ~15% of a typical bar.
export function nearFrac(inst, tf) {
  const g = inst?.group || 'IN';
  if (g === 'IN') return 0.0015;
  const r = AVG_RANGE[inst?.id]?.[tf] || GROUP_RANGE[g]?.[tf] || 1;
  return (0.15 * r) / 100;
}

// ── dates (YYYY-MM-DD, each market on its own clock) ────────────────────────
const DAY = 86400000;
const toDate = s => new Date(`${s}T00:00:00Z`);
export const iso = d => d.toISOString().slice(0, 10);
export const addDays = (s, n) => iso(new Date(toDate(s).getTime() + n * DAY));
const dow = s => toDate(s).getUTCDay();
export const isWeekend = s => dow(s) === 0 || dow(s) === 6;
export function nextWeekday(s) { let d = addDays(s, 1); while (isWeekend(d)) d = addDays(d, 1); return d; }
export function prevWeekday(s) { let d = addDays(s, -1); while (isWeekend(d)) d = addDays(d, -1); return d; }
export const weekStart = s => addDays(s, -((dow(s) + 6) % 7));
// Crypto trades every day; everything else Monday to Friday.
export const nextSession = (s, group = 'IN') => (group === 'CRYPTO' ? addDays(s, 1) : nextWeekday(s));

const istNow = () => new Date(Date.now() + 330 * 60000);
export const todayIST = () => iso(istNow());

// Wall-clock date and minutes in a time zone (handles New York / London summer time).
const FIXED = { 'Asia/Kolkata': 330, [NY]: -300, [LDN]: 0, UTC: 0 };
const fmtCache = {};
function clockIn(tz, at = Date.now()) {
  try {
    const f = fmtCache[tz] || (fmtCache[tz] = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
    }));
    const p = {};
    for (const x of f.formatToParts(new Date(at))) p[x.type] = x.value;
    const date = `${p.year}-${p.month}-${p.day}`;
    if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw new Error('bad date');
    return { date, mins: (Number(p.hour) % 24) * 60 + Number(p.minute) };
  } catch {
    const d = new Date(at + (FIXED[tz] || 0) * 60000);
    return { date: iso(d), mins: d.getUTCHours() * 60 + d.getUTCMinutes() };
  }
}
export const marketClock = (group = 'IN', at = Date.now()) => clockIn(groupInfo(group).tz, at);

// "2:30 AM": the IST time of a wall-clock time in another zone, today.
export function istTimeOf(tz, wallMins, at = Date.now()) {
  const a = Math.floor(at / 60000) * 60000;
  const { date, mins } = clockIn(tz, a);
  const offset = Math.round((Date.parse(`${date}T00:00:00Z`) + mins * 60000 - a) / 60000);
  const m = (((wallMins - offset + 330) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60), mm = m % 60;
  return `${((h + 11) % 12) + 1}${mm ? `:${String(mm).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
}

// Which candle to type and which session the levels are for, given the time now.
export function defaultDates(format, group = 'IN', at = Date.now()) {
  const G = groupInfo(group);
  const { date: today, mins } = clockIn(G.tz, at);
  if (G.id === 'CRYPTO') {
    // The last finished candle is always yesterday (UTC) / last week.
    if (format === 'W') { const mon = weekStart(today); return { candle: addDays(mon, -7), forDate: mon }; }
    return { candle: addDays(today, -1), forDate: today };
  }
  const afterClose = mins >= G.close;
  if (format === 'W') {
    const mon = weekStart(today);
    const weekDone = isWeekend(today) || (dow(today) === 5 && afterClose);
    const candle = weekDone ? mon : addDays(mon, -7);
    return { candle, forDate: addDays(candle, 7) };
  }
  if (format === 'P') {
    const forDate = isWeekend(today) || afterClose ? nextWeekday(today) : today;
    return { candle: prevWeekday(forDate), forDate };
  }
  const candle = !isWeekend(today) && afterClose ? today : prevWeekday(today);
  return { candle, forDate: nextWeekday(candle) };
}

// Best format to open with right now.
export function suggestFormat(group = 'IN', at = Date.now()) {
  const G = groupInfo(group);
  const { date: today, mins } = clockIn(G.tz, at);
  if (G.id === 'CRYPTO') return 'D';
  if (G.id === 'IN') {
    if (isWeekend(today)) return 'W';
    return mins < 9 * 60 + 15 ? 'P' : 'D';
  }
  if (isWeekend(today) || (dow(today) === 5 && mins >= G.close)) return 'W';
  if (G.id === 'US' && mins >= 6 * 60 && mins < 9 * 60 + 30) return 'P';
  return 'D';
}

export function dayLabel(s, opts = { weekday: 'short', day: 'numeric', month: 'short' }) {
  return toDate(s).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' });
}

export const weekdayName = s => dayLabel(s, { weekday: 'long' });

// "7–11 Dec" (or "28 Dec–1 Jan"); crypto weeks run Monday to Sunday.
export function weekLabel(mon, group = 'IN') {
  const end = addDays(mon, group === 'CRYPTO' ? 6 : 4);
  const a = toDate(mon), b = toDate(end);
  return a.getUTCMonth() === b.getUTCMonth()
    ? `${a.getUTCDate()}–${dayLabel(end, { day: 'numeric', month: 'short' })}`
    : `${dayLabel(mon, { day: 'numeric', month: 'short' })}–${dayLabel(end, { day: 'numeric', month: 'short' })}`;
}

export const yearOf = s => toDate(s).getUTCFullYear();

// ── real crypto candles, one tap ─────────────────────────────────────────────
// Free public prices from Coinbase: the same candles TradingView shows for
// COINBASE:BTCUSD (a day starts at 00:00 UTC, a week on Monday). If Coinbase
// doesn't answer or doesn't list the coin, Crypto.com is tried. Never Binance.
// No key, no account, and only the coin and the dates are sent.
const COIN_NAMES = { BITCOIN: 'BTC', ETHEREUM: 'ETH', ETHER: 'ETH', SOLANA: 'SOL', RIPPLE: 'XRP', DOGECOIN: 'DOGE', CARDANO: 'ADA', LITECOIN: 'LTC', POLKADOT: 'DOT', CHAINLINK: 'LINK', AVALANCHE: 'AVAX' };

// BTC preset → "BTC"; typed "xrp", "XRP/USDT" or "Dogecoin" → "XRP", "XRP", "DOGE"
export function coinOf(inst) {
  const m = /^[A-Z]+:([A-Z0-9]+?)(USDT|USDC|USD)$/.exec(inst?.tv || '');
  if (m) return m[1];
  let s = String(inst?.name || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length > 4) s = s.replace(/(USDT|USDC|USD)$/, '');
  return COIN_NAMES[s] || s || null;
}

export const cryptoSymbol = inst => { const c = coinOf(inst); return c ? `${c}/USD` : null; };

// "45937.50000000" → "45937.5"
const cleanNum = v => {
  const t = String(v);
  return t.includes('.') ? t.replace(/0+$/, '').replace(/\.$/, '') : t;
};

async function getJSON(url, timeoutMs) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const r = await fetch(url, ctrl ? { signal: ctrl.signal } : {});
    return { status: r.status, ok: r.ok, j: await r.json().catch(() => null) };
  } catch {
    return { status: 0, ok: false, j: null }; // blocked, offline or timed out
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const msOf = t => (Number(t) < 1e12 ? Number(t) * 1000 : Number(t));

// Each source gives daily candles [{ t (ms), o, h, l, c }] for days from..to,
// 'symbol' when it doesn't list the coin, or null when it couldn't be reached.
export const CRYPTO_SOURCES = [
  {
    name: 'Coinbase',
    async days(coin, from, to, timeoutMs) {
      const iso = ms => new Date(ms).toISOString();
      const r = await getJSON(`https://api.exchange.coinbase.com/products/${coin}-USD/candles?granularity=86400&start=${iso(from)}&end=${iso(to)}`, timeoutMs);
      if (r.status === 404) return 'symbol';
      if (!r.ok || !Array.isArray(r.j)) return null;
      return r.j.map(k => ({ t: msOf(k[0]), l: k[1], h: k[2], o: k[3], c: k[4] })); // [time, low, high, open, close, volume]
    },
  },
  {
    name: 'Crypto.com',
    async days(coin, from, to, timeoutMs) {
      const r = await getJSON(`https://api.crypto.com/exchange/v1/public/get-candlestick?instrument_name=${coin}_USD&timeframe=1D&count=300`, timeoutMs);
      const data = r.j?.result?.data;
      if (Array.isArray(data)) return data.map(k => ({ t: msOf(k.t), o: k.o, h: k.h, l: k.l, c: k.c }));
      return r.status === 400 || (r.j && r.j.code) ? 'symbol' : null;
    },
  },
];

export async function fetchCryptoCandle(inst, tf, candleDate, { now = Date.now(), timeoutMs = 8000, sources = CRYPTO_SOURCES } = {}) {
  const coin = coinOf(inst);
  if (!coin) return { error: 'symbol', symbol: '' };
  const symbol = `${coin}/USD`;
  const step = (tf === 'W' ? 7 : 1) * DAY;
  const start = Date.parse(`${candleDate}T00:00:00Z`);
  if (!Number.isFinite(start)) return { error: 'missing', symbol };
  if (start + step > now) return { error: 'open', symbol }; // today's (or this week's) candle hasn't closed yet
  let unlisted = 0, missing = false;
  for (const src of sources) {
    const days = await src.days(coin, start - DAY, start + step, timeoutMs); // a day extra each side, in case the end is exclusive
    if (days === 'symbol') { unlisted++; continue; }
    if (!days) continue;
    if (!days.length) { missing = true; continue; } // listed, but no candles on those days
    const byT = new Map(days.map(d => [d.t, d]));
    const span = [];
    for (let t = start; t < start + step; t += DAY) span.push(byT.get(t));
    if (span.some(d => !d)) { missing = true; continue; } // not listed yet then: maybe the next source has it
    // a weekly candle is its seven daily candles, Monday to Sunday
    const hi = span.reduce((a, d) => (Number(d.h) > Number(a.h) ? d : a));
    const lo = span.reduce((a, d) => (Number(d.l) < Number(a.l) ? d : a));
    const prev = byT.get(start - DAY);
    return {
      symbol, source: src.name,
      candle: { o: cleanNum(span[0].o), h: cleanNum(hi.h), l: cleanNum(lo.l), c: cleanNum(span.at(-1).c) },
      prev: prev ? cleanNum(prev.c) : null,
    };
  }
  return { error: missing ? 'missing' : unlisted === sources.length ? 'symbol' : 'network', symbol };
}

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
  try { localStorage.setItem(HIST, JSON.stringify(all.slice(0, 600))); } catch {}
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
