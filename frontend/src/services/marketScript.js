// Turns computed levels into a ready Short: on-screen lines, titles,
// description, pinned comment, chart guide. Deterministic — the same candle
// always gives the same numbers; only the wording rotates day to day so the
// channel doesn't look mass-produced.

import { callAI } from './api.js';
import {
  FACTS, formatsFor, fmtPrice, fmtChange, fmtDistance, unitOf, decimalsFor, nearFrac, cprEdge,
  dayLabel, weekdayName, weekLabel, addDays, todayIST, weekStart, yearOf, setupHit,
} from './levels.js';

export const DEFAULT_DISCLAIMER =
  'Educational analysis only — not investment advice or a buy/sell recommendation. Not SEBI-registered. Do your own research.';

export const DISCLAIMERS = {
  IN: DEFAULT_DISCLAIMER,
  US: 'Educational analysis only — not financial advice or a buy/sell recommendation. Do your own research.',
  FX: 'Educational analysis only — not financial advice or a trade recommendation. Leveraged forex and gold trading is high risk. Do your own research.',
  CRYPTO: 'Educational analysis only — not financial advice. Crypto is unregulated and can be highly risky; there may be no regulatory recourse for any loss.',
};

const BASE_TAGS = {
  IN: ['#stockmarket', '#sharemarket', '#trading', '#cpr', '#pivotpoints'],
  US: ['#stockmarket', '#wallstreet', '#trading', '#pivotpoints', '#technicalanalysis'],
  FX: ['#forex', '#forextrading', '#trading', '#pivotpoints', '#technicalanalysis'],
  CRYPTO: ['#crypto', '#cryptotrading', '#trading', '#pivotpoints', '#technicalanalysis'],
};

function hash(s) {
  let x = 7;
  for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(x);
}
const pick = (arr, seed) => arr[seed % arr.length];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const rotate = (arr, n) => arr.map((_, i) => arr[(i + n) % arr.length]);

// "Last check" lines: how the levels made for this candle's session did.
export function scoreLines(chk, { style, tf, ref, inst }) {
  if (!chk) return [];
  const T = (mix, en) => (style === 'en' ? en : mix);
  const f = n => fmtPrice(n, ref, inst);
  const dist = g => fmtDistance(g, ref, inst);
  const side = s => (s === 'above' ? T('upar', 'above') : s === 'below' ? T('neeche', 'below') : T('andar', 'inside'));
  const unit = tf === 'W' ? 'week' : 'day';
  const hit = setupHit(chk);

  let a = null;
  if (hit?.kind === 'cpr') {
    a = chk.type === 'narrow'
      ? (chk.trend ? T(`narrow CPR → trend ${unit} aaya ✅`, `narrow CPR → trend ${unit} came ✅`)
                   : T(`narrow CPR tha, par trend nahi aaya ❌`, `narrow CPR, but no trend came ❌`))
      : (!chk.trend ? T(`wide CPR → range ${unit} raha ✅`, `wide CPR → it stayed a range ${unit} ✅`)
                    : T(`wide CPR tha, phir bhi trend aaya ❌`, `wide CPR, but it trended anyway ❌`));
  } else if (hit?.kind === 'open') {
    a = hit.hit
      ? T(`open CPR ke ${side(chk.open)} → close bhi ${side(chk.close)} ✅`, `opened ${side(chk.open)} CPR → closed ${side(chk.close)} too ✅`)
      : T(`open CPR ke ${side(chk.open)}, par close ${side(chk.close)} ❌`, `opened ${side(chk.open)} CPR, but closed ${side(chk.close)} ❌`);
  } else if (chk.pivot) {
    a = T(`pivot ${f(chk.lv.p)} touch hua 🧲 ✅`, `pivot ${f(chk.lv.p)} got tagged 🧲 ✅`);
  }

  // The level the session actually reached (the side it closed on wins a tie).
  const ev = chk.up && chk.down ? (chk.c >= chk.lv.p ? chk.up : chk.down) : chk.up || chk.down;
  let b = null;
  if (ev) {
    const K = ev.k.toUpperCase();
    if (ev === chk.up) {
      b = ev.held
        ? T(`${K} ${f(ev.v)} hit (high ${f(chk.h)}) → wahi se reject ✅`, `${K} ${f(ev.v)} hit (high ${f(chk.h)}) → rejected there ✅`)
        : T(`${K} ${f(ev.v)} break hua → close upar 🔓`, `${K} ${f(ev.v)} broke → closed above it 🔓`);
    } else {
      b = ev.held
        ? T(`${K} ${f(ev.v)} hit (low ${f(chk.l)}) → support bana ✅`, `${K} ${f(ev.v)} hit (low ${f(chk.l)}) → held as support ✅`)
        : T(`${K} ${f(ev.v)} toota → close neeche 🔓`, `${K} ${f(ev.v)} broke → closed below it 🔓`);
    }
  } else {
    const near = g => g != null && g >= 0 && g <= chk.c * nearFrac(inst, tf);
    if (near(chk.shortOfR1) && !(near(chk.shortOfS1) && chk.shortOfS1 < chk.shortOfR1)) {
      b = T(`High ${f(chk.h)} — R1 ${f(chk.lv.r1)} se sirf ${dist(chk.shortOfR1)} door ✋`, `High ${f(chk.h)} — just ${dist(chk.shortOfR1)} short of R1 ${f(chk.lv.r1)} ✋`);
    } else if (near(chk.shortOfS1)) {
      b = T(`Low ${f(chk.l)} — S1 ${f(chk.lv.s1)} se sirf ${dist(chk.shortOfS1)} door ✋`, `Low ${f(chk.l)} — just ${dist(chk.shortOfS1)} short of S1 ${f(chk.lv.s1)} ✋`);
    } else if (!a) {
      b = T('R1 aur S1 dono untouched — quiet session 😴', 'Neither R1 nor S1 was touched — quiet session 😴');
    }
  }

  const pre = tf === 'W' ? T('Last week check: ', "Last week's check: ") : 'Last check: ';
  const out = [];
  if (a) out.push(pre + a);
  if (b) out.push(a ? b : pre + b);
  return out;
}

export function buildAnalysis(a) {
  const { inst, format, candle, lv, type, style } = a;
  const G = inst.group || 'IN';
  const IN = G === 'IN';
  const tf = format === 'W' ? 'W' : 'D';
  const T = (mix, en) => (style === 'en' ? en : mix);
  const f = n => fmtPrice(n, candle.c, inst);
  const N = inst.short;
  const NM = inst.title || inst.name;
  const seed = hash(`${inst.key}|${a.forDate}|${format}`);
  const F = FACTS[inst.id]?.[tf] || null;
  const unit = tf === 'W' ? T('hafte', 'weeks') : T('din', 'days');
  const today = todayIST();
  const fmt = formatsFor(G).find(x => x.id === format) || formatsFor(G)[0];
  const yr = yearOf(a.forDate);
  const wd = weekdayName(a.forDate);

  const P = f(lv.p), TOP = f(lv.top), BOT = f(lv.bot);
  const R1 = f(lv.r1), R2 = f(lv.r2), S1 = f(lv.s1), S2 = f(lv.s2), H4 = f(lv.h4), L4 = f(lv.l4);
  // A very narrow CPR can round to one number at this precision.
  const CPR = TOP === BOT ? `~${TOP}` : `${BOT}–${TOP}`;
  const chg = fmtChange(candle.c, a.prevClose);

  const nextDay = a.forDate === addDays(a.candleDate, 1);
  const thisWeek = tf === 'W' && a.forDate <= today;
  const wkWord = thisWeek ? T('iss week', 'this week') : 'next week';
  // India: "kal"/"tomorrow". Global markets: the weekday — "tomorrow" means a
  // different day for viewers in New York, London and Mumbai.
  const when = format === 'P'
    ? (a.forDate === today ? T('aaj', 'today') : a.forDate === addDays(today, 1) ? T('kal', 'tomorrow') : wd)
    : IN && nextDay ? T('kal', 'tomorrow') : wd;
  const candleWord = tf === 'W'
    ? (weekStart(today) === a.candleDate ? T('Is week', 'This week') : 'Last week')
    : !IN ? weekdayName(a.candleDate)
    : a.candleDate === today ? T('Aaj', 'Today')
    : a.candleDate === addDays(today, -1) ? T('Kal', 'Yesterday')
    : weekdayName(a.candleDate);

  // ── hook ──
  const hasGift = format === 'P' && Number.isFinite(a.gift);
  const isNifty = inst.id === 'NIFTY';
  const giftPts = hasGift ? `${a.gift >= 0 ? '+' : '−'}${f(Math.abs(a.gift))}` : '';
  let hook;
  if (format === 'W') {
    hook = pick(T(
      [`${N} ${wkWord}: ${P} decide karega direction 🎯`, `${N} weekly levels (${weekLabel(a.forDate, G)}) — save kar lo 📌`, `${cap(wkWord)} ${N}: ${P} ke upar ya neeche? 👀`],
      [`${N} ${wkWord}: ${P} decides the direction 🎯`, `${N} weekly levels (${weekLabel(a.forDate, G)}) — save this 📌`, `${N} ${wkWord}: above or below ${P}? 👀`],
    ), seed);
  } else if (format === 'P') {
    if (hasGift) {
      const pct = (Math.abs(a.gift) / candle.c) * 100;
      const word = pct < 0.1 ? T('flat start', 'flat start')
        : pct < 0.4 ? (a.gift > 0 ? T('positive start', 'positive start') : T('negative start', 'negative start'))
        : (a.gift > 0 ? 'gap-up' : 'gap-down');
      const src = isNifty ? 'GIFT Nifty' : IN ? T('Indication', 'Indicated') : 'Futures';
      hook = pick(T(
        [`${N} ${when}: ${src} ${giftPts} pts — ${word} ka signal 👀`, `${N} opening se pehle: ${src} ${giftPts} pts 📌`],
        [`${N} ${when}: ${src} ${giftPts} pts — ${word} signal 👀`, `${N} before the bell: ${src} ${giftPts} pts 📌`],
      ), seed);
    } else {
      hook = pick(T(
        [`${N} ${when} ke levels — opening se pehle 📌`, `${N} ${when}: ${P} ke upar ya neeche? 👀`],
        [`${N} levels for ${when} — before the bell 📌`, `${N} ${when}: above or below ${P}? 👀`],
      ), seed);
    }
  } else {
    hook = pick(T(
      [`${N} ${when}: ${P} ke upar ya neeche? 👀`, `${N} ${when} ke levels — save kar lo 📌`, `${N} ${when}: sabse important level ${P} 🎯`, `${cap(when)} ka ${N} game plan — sirf levels 📊`],
      [`${N} ${when}: above or below ${P}? 👀`, `${N} levels for ${when} — save this 📌`, `${N} ${when}: the one level that matters is ${P} 🎯`, `${N} game plan for ${when} — levels only 📊`],
    ), seed);
  }

  // ── body ──
  const checks = format === 'P' ? [] : scoreLines(a.check, { style, tf, ref: candle.c, inst });

  let openLine = null, openSide = null, io = null;
  if (hasGift) {
    io = candle.c + a.gift;
    openSide = io > lv.top ? 'above' : io < lv.bot ? 'below' : 'inside';
    openLine = openSide === 'above'
      ? T(`Indicated open ~${f(io)} → CPR ke upar = bullish bias 🟢`, `Indicated open ~${f(io)} → above CPR = bullish bias 🟢`)
      : openSide === 'below'
        ? T(`Indicated open ~${f(io)} → CPR ke neeche = bearish bias 🔴`, `Indicated open ~${f(io)} → below CPR = bearish bias 🔴`)
        : T(`Indicated open ~${f(io)} → CPR ke andar = sideways start 🟡`, `Indicated open ~${f(io)} → inside CPR = sideways start 🟡`);
  }

  const clvWord = lv.clv >= 0.5 ? T('high ke paas — buyers strong 💪', 'near the high — buyers in control 💪')
    : lv.clv <= -0.5 ? T('low ke paas — sellers strong 🐻', 'near the low — sellers in control 🐻')
    : T('beech mein — dono side confusion 🤔', 'mid-range — no clear winner 🤔');
  const context = `${candleWord} close ${f(candle.c)}${chg ? ` (${chg})` : ''} · ${clvWord}`;

  // "Trend/range setup" only where the data backs it for this symbol.
  const edge = cprEdge(inst.id, tf);
  const cprName = tf === 'W' ? 'Weekly CPR' : 'CPR';
  const span = tf === 'W' ? 'week' : 'day';
  const cprLine = type === 'narrow' && edge
    ? T(`${cprName} ${CPR} · narrow 🔥 trend ${span} ka setup`, `${cprName} ${CPR} · narrow 🔥 trend-${span} setup`)
    : type === 'wide' && edge
      ? T(`${cprName} ${CPR} · wide → range ${span} ka setup`, `${cprName} ${CPR} · wide → range-${span} setup`)
      : type !== 'normal'
        ? `${cprName} ${CPR} · ${type} · pivot ${P}`
        : `${cprName} ${CPR} · pivot ${P}`;

  const upLine = T(`${TOP} ke upar sustain → ${R1}, phir ${R2} 📈`, `Holds above ${TOP} → ${R1}, then ${R2} 📈`);
  const downLine = T(`${BOT} ke neeche → ${S1}, phir ${S2} 📉`, `Slips below ${BOT} → ${S1}, then ${S2} 📉`);
  const camLine = T(`Breakout ${H4} ke upar · breakdown ${L4} ke neeche ⚡`, `Breakout above ${H4} · breakdown below ${L4} ⚡`);

  // A measured fact, only when the number says something (no coin flips).
  let factLine = null;
  if (F) {
    const pre = `Last ${F.span}: `;
    const openFact = sd => {
      const v = sd === 'below' ? F.openBelow : F.openAbove;
      if (!(v >= 60)) return null;
      return sd === 'below'
        ? T(`CPR ke neeche open → ${v}% ${unit} close bhi neeche 📊`, `open below CPR → closed below it ${v}% of ${unit} 📊`)
        : T(`CPR ke upar open → ${v}% ${unit} close bhi upar 📊`, `open above CPR → closed above it ${v}% of ${unit} 📊`);
    };
    const pivotFact = F.pivot >= 55 ? T(`${F.pivot}% ${unit} pivot touch hota hai 🧲`, `the pivot gets tagged on ${F.pivot}% of ${unit} 🧲`) : null;
    const r1Fact = F.r1Break >= 53
      ? T(`R1 hit ke baad ${F.r1Break}% baar close upar — R1 wall nahi hai`, `once R1 is hit, ${F.r1Break}% close above it — R1 isn't a wall`)
      : F.r1Break <= 47
        ? T(`R1 hit ke baad bhi ${100 - F.r1Break}% baar close R1 ke neeche 🧱`, `once R1 is hit, ${100 - F.r1Break}% still close below it 🧱`)
        : null;
    const s1Fact = F.s1Break >= 53
      ? T(`S1 hit ke baad ${F.s1Break}% baar close neeche — S1 floor nahi hai`, `once S1 is hit, ${F.s1Break}% close below it — S1 isn't a floor`)
      : F.s1Break <= 47
        ? T(`S1 hit ke baad bhi ${100 - F.s1Break}% baar close S1 ke upar 🛟`, `once S1 is hit, ${100 - F.s1Break}% still close above it 🛟`)
        : null;
    const hasEdge = F.narrow != null && F.wide != null && F.narrow - F.wide >= 8;
    if (type === 'narrow' && hasEdge) factLine = pre + T(`narrow CPR ke baad ${F.narrow}% baar close R1/S1 ke bahar 📊`, `after a narrow CPR, ${F.narrow}% closed beyond R1/S1 📊`);
    else if (type === 'wide' && hasEdge) factLine = pre + T(`wide CPR ke baad sirf ${F.wide}% baar close R1/S1 ke bahar 📊`, `after a wide CPR, only ${F.wide}% closed beyond R1/S1 📊`);
    else if ((openSide === 'above' || openSide === 'below') && openFact(openSide)) factLine = pre + openFact(openSide);
    else {
      const opts = [openFact('above'), pivotFact, r1Fact, s1Fact].filter(Boolean);
      if (opts.length) factLine = pre + pick(opts, Math.floor(seed / 8));
    }
  }

  const outro = format === 'W'
    ? (G === 'CRYPTO'
      ? T('Next Monday scorecard ✅ Daily levels ke liye follow', 'Scorecard next Monday ✅ Follow for daily levels')
      : T('Next weekend scorecard ✅ Daily levels ke liye follow', 'Scorecard next weekend ✅ Follow for daily levels'))
    : format === 'P'
      ? (IN
        ? T('3:30 close ke baad scorecard ✅ Follow karo', 'Scorecard after the 3:30 close ✅ Follow for daily levels')
        : T('4 PM New York close ke baad scorecard ✅ Follow karo', 'Scorecard after the 4 PM New York close ✅ Follow for daily levels'))
      : T(`${cap(when)} close ke baad scorecard ✅ Follow karo`, `Scorecard after ${when}'s close ✅ Follow for daily levels`);

  // At most 9 lines (~25 s): the data fact beats Camarilla when space is short.
  const MAX = 9;
  const lines = [hook, ...checks, ...(openLine ? [openLine] : []), context, cprLine, upLine, downLine];
  for (const extra of [factLine, camLine]) if (extra && lines.length + 1 < MAX) lines.push(extra);
  lines.push(outro);

  // ── titles, description, captions ──
  const dShort = dayLabel(a.forDate, { day: 'numeric', month: 'short' });
  const wk = weekLabel(a.forDate, G);
  const wkTitle = thisWeek ? 'This Week' : 'Next Week';
  const futTag = hasGift ? (isNifty ? ` | GIFT Nifty ${giftPts}` : G === 'US' ? ` | Futures ${giftPts}` : '') : '';
  const titles = rotate(format === 'W' ? [
    `${NM} ${wkTitle} Levels (${wk}) | Weekly CPR & Pivot`,
    `${NM} Weekly Outlook ${wk} ${yr} | Key Level ${P}`,
    `${NM} Weekly Support & Resistance | ${wk} ${yr}`,
  ] : format === 'P' ? [
    `${NM} Opening Levels ${dShort}${futTag} | Pre-Market`,
    `${NM} Today: Above or Below ${P}? | ${dShort} Levels`,
    `${NM} Pre-Market Analysis ${dShort} ${yr} | CPR & Pivot`,
  ] : G === 'FX' ? [
    `${NM} Levels for ${wd} ${dShort} | Pivot Points & CPR`,
    `${NM} Technical Analysis ${dShort} ${yr} | Key Level ${P}`,
    `${NM} Support & Resistance ${dShort} ${yr} | Daily Pivots`,
  ] : G === 'CRYPTO' ? [
    `${NM} Levels for ${wd} ${dShort} | Support & Resistance`,
    `${NM} Price Analysis ${dShort} ${yr} | Key Level ${P}`,
    `${NM} ${wd}: Above or Below ${P}? | Daily Pivots`,
  ] : [
    `${NM} Levels for ${wd} ${dShort} | CPR + Pivot Analysis`,
    `${NM} ${IN && nextDay ? 'Tomorrow' : wd}: Key Level ${P} | ${dShort} ${yr}`,
    `${NM} Support & Resistance ${dShort} ${yr} | Levels Only`,
  ], seed % 3);

  const tags = [...new Set([
    ...inst.tags, ...BASE_TAGS[G],
    tf === 'W' ? '#swingtrading' : IN ? '#intraday' : '#daytrading', '#shorts',
  ])];

  const forLabel = tf === 'W'
    ? `the week of ${wk} ${yr}`
    : dayLabel(a.forDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const srcLabel = tf === 'W'
    ? `week of ${weekLabel(a.candleDate, G)}`
    : dayLabel(a.candleDate, { weekday: 'short', day: 'numeric', month: 'short' });
  const ohlcTxt = `O ${f(candle.o)} · H ${f(candle.h)} · L ${f(candle.l)} · C ${f(candle.c)}`;
  const tvSrc = inst.tv ? ` Source: ${inst.tv} on TradingView.` : '';
  const sessionNote = IN ? null : tf === 'W' ? (tvSrc ? tvSrc.trim() : null) : ({
    US: 'Regular session (9:30 AM–4 PM New York).',
    FX: "Daily candle closes 5 PM New York — other brokers' candles can differ by a few pips.",
    CRYPTO: 'Daily candle closes 00:00 UTC (5:30 AM IST).',
  })[G] + tvSrc;

  const levelsText = [
    `${inst.name} · ${fmt.label} · ${tf === 'W' ? `${wk} ${yr}` : dayLabel(a.forDate)}`,
    `R2 ${R2} · R1 ${R1}`,
    `CPR ${CPR} (pivot ${P}) · ${type} CPR`,
    `S1 ${S1} · S2 ${S2}`,
    `Camarilla: breakout ${H4} · breakdown ${L4}`,
  ].join('\n');

  const description = [
    `${NM} — ${format === 'P' ? 'opening levels' : 'levels'} for ${forLabel}`,
    '',
    `R2 ${R2} · R1 ${R1}`,
    `CPR ${TOP === BOT ? CPR : `${BOT} – ${TOP}`} (pivot ${P}) · ${type} CPR`,
    `S1 ${S1} · S2 ${S2}`,
    `Camarilla: breakout ${H4} · breakdown ${L4}`,
    ...(openLine ? ['', openLine] : []),
    ...(checks.length ? ['', ...checks] : []),
    '',
    `How: classic pivots, CPR and Camarilla from the ${srcLabel} candle (${ohlcTxt}).`,
    ...(sessionNote ? [sessionNote] : []),
    `Verify it yourself on TradingView → Indicators → "Pivot Points Standard" → Type: Traditional${tf === 'W' ? ', Pivots Timeframe: Weekly' : ''}.`,
    '',
    a.disclaimer,
    '',
    tags.join(' '),
  ].join('\n');

  const igCaption = [
    hook,
    '',
    `R2 ${R2} · R1 ${R1}`,
    `CPR ${CPR}`,
    `S1 ${S1} · S2 ${S2}`,
    '',
    T('Save karo, close ke baad check karna ✅', 'Save this and check it after the close ✅'),
    '',
    a.disclaimer,
    '',
    tags.slice(0, 10).join(' '),
  ].join('\n');

  const whenTag = tf === 'W' ? wkWord : when;
  const pinned = T(
    `📌 ${N} ${whenTag}: R1 ${R1} · CPR ${CPR} · S1 ${S1}\nPehle kaun aayega — R1 ya S1? Comment karo 👇 Scorecard yahin update hoga ✅`,
    `📌 ${N} ${whenTag}: R1 ${R1} · CPR ${CPR} · S1 ${S1}\nWhich comes first — R1 or S1? Comment 👇 I'll update the scorecard here ✅`,
  );

  const chartGuide = [
    'Optional, but it makes the Short look pro: 3–4 seconds of the real chart after the card.',
    `TradingView app → ${inst.tv || inst.name} → ${tf === 'W' ? '1-hour' : '15-minute'} chart.`,
    `Drawing tool → Horizontal Line at R2 ${R2}, R1 ${R1}, CPR ${TOP} and ${BOT}, S1 ${S1}, S2 ${S2} (tap a line → Settings → type the exact price).`,
    'Colours: resistance red, support green, CPR yellow. Then Control Centre → Screen Recording, 4 seconds.',
    'In VN: this card video first, the chart clip after it.',
    `Proof for viewers: once the ${tf === 'W' ? 'week' : 'session'} opens, TradingView's built-in "Pivot Points Standard" (Type: Traditional, Pivots Timeframe: ${tf === 'W' ? 'Weekly' : 'Daily'}) shows the same P ${P}, R1 ${R1}, S1 ${S1}.`,
  ];

  // Every number the AI is allowed to use in a hook. Prices have to be written
  // to (almost) full precision; the rest are counts and percentages.
  const pct = a.prevClose > 0 ? Math.abs(((candle.c - a.prevClose) / a.prevClose) * 100) : null;
  const u = unitOf(inst, candle.c);
  const dp = decimalsFor(candle.c, inst);
  const prices = [
    ...['p', 'top', 'bot', 'r1', 'r2', 'r3', 's1', 's2', 's3', 'h3', 'h4', 'l3', 'l4'].map(k => lv[k]),
    candle.o, candle.h, candle.l, candle.c,
    ...(a.prevClose > 0 ? [a.prevClose] : []),
    ...(hasGift ? [io] : []),
  ].filter(v => Number.isFinite(v));
  const dists = a.check ? [a.check.shortOfR1, a.check.shortOfS1]
    .filter(v => v != null && v >= 0)
    .map(v => (u.kind === 'pips' ? Math.round((v / u.pip) * 10) / 10 : +v.toFixed(dp))) : [];
  const other = [
    ...(pct != null ? [+pct.toFixed(2)] : []),
    ...(hasGift ? [Math.abs(a.gift)] : []),
    ...(F ? Object.values(F).filter(v => typeof v === 'number') : []),
    ...(F ? [parseInt(F.span, 10), 100 - F.r1Break, 100 - F.s1Break] : []),
    ...dists,
    ...[a.forDate, a.candleDate, addDays(a.forDate, 4), addDays(a.forDate, 6)].map(d => +d.slice(8, 10)),
    yr,
    ...((`${inst.name} ${NM}`.match(/\d+/g) || []).map(Number)),
    ...(G === 'CRYPTO' ? [24] : []),
  ].filter(v => Number.isFinite(v));
  const numbers = { prices, other, dp };

  const factsText = [
    `${NM}, ${format === 'P' ? 'opening levels' : 'levels'} for ${forLabel}.`,
    `Pivot ${P}. CPR ${CPR} (${type}). R1 ${R1}, R2 ${R2}. S1 ${S1}, S2 ${S2}.`,
    `${candleWord} close ${f(candle.c)}${chg ? ` (${chg})` : ''}, ${clvWord.replace(/ [^\w\s].*$/, '')}.`,
    ...(openLine ? [openLine] : []),
    ...(factLine ? [factLine] : []),
    ...checks,
  ].join('\n');

  const cardTag = format === 'P' ? fmt.tag
    : format === 'W' ? (thisWeek ? "THIS WEEK'S LEVELS" : 'NEXT WEEK LEVELS')
    : IN && nextDay ? "TOMORROW'S LEVELS"
    : `${wd.toUpperCase()}'S LEVELS`;

  return {
    lines, titles, description, igCaption, pinned, levelsText, chartGuide, hashtags: tags,
    numbers, factsText, checks, io, openSide, group: G,
    cardDate: tf === 'W' ? `Week of ${wk} ${yr}` : `${dayLabel(a.forDate)} ${yr}`,
    cardTag,
    srcLabel: `From ${srcLabel}: ${ohlcTxt}`,
  };
}

// ── optional AI hooks, with guard rails ─────────────────────────────────────
const BANNED = /\b(buy|sell|target|targets|stop ?loss|sl|calls?|puts?|ce|pe|jackpot|guarantee[ds]?|sure ?shot|confirm(ed)?|profit|loss|tips?|prediction|predict|crorepati|double|go long|go short|longs|entry|entries|signals?|leverage[d]?|moon|pump|dump|lambo|100x|1000x)\b|100 ?%/i;

// Every number in an AI hook has to be one of ours. Prices must match at
// (nearly) the precision we show — "1.08" for a 1.0827 level is thrown out.
export function hookOk(text, allowed) {
  if (!text || text.length > 80 || BANNED.test(text)) return false;
  const { prices = [], other = [], dp = 0 } = Array.isArray(allowed) ? { other: allowed } : allowed || {};
  const nums = text.replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/g) || [];
  return nums.every(s => {
    const x = parseFloat(s);
    const sd = (s.split('.')[1] || '').length;
    if (!sd && x <= 10) return true; // small counts: "2 levels", "5 PM"
    const tol = Math.pow(10, -sd) + 1e-9; // within one unit of the last digit written
    if (other.some(v => Math.abs(x - v) < tol)) return true;
    return sd >= Math.max(0, dp - 1) && prices.some(v => Math.abs(x - v) < tol);
  });
}

const MARKET_WORDS = {
  IN: 'Indian stock-market',
  US: 'US stock-market (S&P 500, Nasdaq, Dow)',
  FX: 'forex and gold',
  CRYPTO: 'crypto',
};

export async function freshHooks(analysis, style) {
  const system = [
    `You write the first on-screen line (the hook) of a faceless ${MARKET_WORDS[analysis.group] || MARKET_WORDS.IN} YouTube Short that shows price levels.`,
    style === 'en'
      ? 'Language: simple English.'
      : 'Language: mostly English with a few Hindi words in Roman script (Hinglish), like "kal", "dekho", "sirf", "ya".',
    'Each hook: at most 9 words and one emoji, and it makes people curious about a level or the setup.',
    'Never give advice. Never use the words buy, sell, long, short, entry, target, stop loss, call, put, signal, leverage, profit, guaranteed, sure shot, prediction, moon, pump or tips.',
    'Use only numbers that appear in the facts, written exactly as they appear there. Reply with a JSON array of 5 strings and nothing else.',
  ].join(' ');
  const text = await callAI(system, `Facts:\n${analysis.factsText}\n\nWrite 5 different hooks.`, 600);
  const m = String(text).match(/\[[\s\S]*\]/);
  if (!m) throw new Error('The AI reply had no hooks — tap again.');
  let arr;
  try { arr = JSON.parse(m[0]); } catch { throw new Error('The AI reply was garbled — tap again.'); }
  const all = arr.filter(h => typeof h === 'string').map(h => h.trim()).filter(Boolean);
  const ok = all.filter(h => hookOk(h, analysis.numbers));
  return { hooks: ok.slice(0, 5), dropped: all.length - ok.length };
}
