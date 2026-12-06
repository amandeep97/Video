// Turns computed levels into a ready Short: on-screen lines, titles,
// description, pinned comment, chart guide. Deterministic — the same candle
// always gives the same numbers; only the wording rotates day to day so the
// channel doesn't look mass-produced.

import { callAI } from './api.js';
import {
  FACTS, FORMATS, fmtPrice, fmtChange, dayLabel, weekdayName, weekLabel, addDays,
  todayIST, weekStart, yearOf, setupHit,
} from './levels.js';

export const DEFAULT_DISCLAIMER =
  'Educational analysis only — not investment advice or a buy/sell recommendation. Not SEBI-registered. Do your own research.';

function hash(s) {
  let x = 7;
  for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(x);
}
const pick = (arr, seed) => arr[seed % arr.length];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const rotate = (arr, n) => arr.map((_, i) => arr[(i + n) % arr.length]);

// "Last check" lines: how the levels made for this candle's session did.
export function scoreLines(chk, { style, tf, ref }) {
  if (!chk) return [];
  const T = (mix, en) => (style === 'en' ? en : mix);
  const f = n => fmtPrice(n, ref);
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
    const near = g => g != null && g >= 0 && g <= chk.c * 0.0015;
    if (near(chk.shortOfR1) && !(near(chk.shortOfS1) && chk.shortOfS1 < chk.shortOfR1)) {
      b = T(`High ${f(chk.h)} — R1 ${f(chk.lv.r1)} se sirf ${f(chk.shortOfR1)} pts door ✋`, `High ${f(chk.h)} — just ${f(chk.shortOfR1)} pts short of R1 ${f(chk.lv.r1)} ✋`);
    } else if (near(chk.shortOfS1)) {
      b = T(`Low ${f(chk.l)} — S1 ${f(chk.lv.s1)} se sirf ${f(chk.shortOfS1)} pts door ✋`, `Low ${f(chk.l)} — just ${f(chk.shortOfS1)} pts short of S1 ${f(chk.lv.s1)} ✋`);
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
  const tf = format === 'W' ? 'W' : 'D';
  const T = (mix, en) => (style === 'en' ? en : mix);
  const f = n => fmtPrice(n, candle.c);
  const N = inst.short;
  const seed = hash(`${inst.key}|${a.forDate}|${format}`);
  const F = FACTS[inst.id]?.[tf] || null;
  const unit = tf === 'W' ? T('hafte', 'weeks') : T('din', 'days');
  const today = todayIST();
  const fmt = FORMATS.find(x => x.id === format);
  const yr = yearOf(a.forDate);

  const P = f(lv.p), TOP = f(lv.top), BOT = f(lv.bot);
  const R1 = f(lv.r1), R2 = f(lv.r2), S1 = f(lv.s1), S2 = f(lv.s2), H4 = f(lv.h4), L4 = f(lv.l4);
  const chg = fmtChange(candle.c, a.prevClose);

  const nextDay = a.forDate === addDays(a.candleDate, 1);
  const when = format === 'P'
    ? (a.forDate === today ? T('aaj', 'today') : a.forDate === addDays(today, 1) ? T('kal', 'tomorrow') : weekdayName(a.forDate))
    : nextDay ? T('kal', 'tomorrow') : weekdayName(a.forDate);
  const candleWord = tf === 'W'
    ? (weekStart(today) === a.candleDate ? T('Is week', 'This week') : 'Last week')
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
      [`${N} next week: ${P} decide karega direction 🎯`, `${N} weekly levels (${weekLabel(a.forDate)}) — save kar lo 📌`, `Next week ${N}: ${P} ke upar ya neeche? 👀`],
      [`${N} next week: ${P} decides the direction 🎯`, `${N} weekly levels (${weekLabel(a.forDate)}) — save this 📌`, `${N} next week: above or below ${P}? 👀`],
    ), seed);
  } else if (format === 'P') {
    if (hasGift) {
      const pct = (Math.abs(a.gift) / candle.c) * 100;
      const word = pct < 0.1 ? T('flat start', 'flat start')
        : pct < 0.4 ? (a.gift > 0 ? T('positive start', 'positive start') : T('negative start', 'negative start'))
        : (a.gift > 0 ? 'gap-up' : 'gap-down');
      const src = isNifty ? 'GIFT Nifty' : T('Indication', 'Indicated');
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
  const checks = format === 'P' ? [] : scoreLines(a.check, { style, tf, ref: candle.c });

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

  const cprName = tf === 'W' ? 'Weekly CPR' : 'CPR';
  const span = tf === 'W' ? 'week' : 'day';
  const cprLine = type === 'narrow'
    ? T(`${cprName} ${BOT}–${TOP} · narrow 🔥 trend ${span} ka setup`, `${cprName} ${BOT}–${TOP} · narrow 🔥 trend-${span} setup`)
    : type === 'wide'
      ? T(`${cprName} ${BOT}–${TOP} · wide → range ${span} ka setup`, `${cprName} ${BOT}–${TOP} · wide → range-${span} setup`)
      : `${cprName} ${BOT}–${TOP} · pivot ${P}`;

  const upLine = T(`${TOP} ke upar sustain → ${R1}, phir ${R2} 📈`, `Holds above ${TOP} → ${R1}, then ${R2} 📈`);
  const downLine = T(`${BOT} ke neeche → ${S1}, phir ${S2} 📉`, `Slips below ${BOT} → ${S1}, then ${S2} 📉`);
  const camLine = T(`Breakout ${H4} ke upar · breakdown ${L4} ke neeche ⚡`, `Breakout above ${H4} · breakdown below ${L4} ⚡`);

  let factLine = null;
  if (F) {
    const pre = `Last ${F.span}: `;
    const openFact = side => side === 'below'
      ? T(`CPR ke neeche open → ${F.openBelow}% ${unit} close bhi neeche 📊`, `open below CPR → closed below it ${F.openBelow}% of ${unit} 📊`)
      : T(`CPR ke upar open → ${F.openAbove}% ${unit} close bhi upar 📊`, `open above CPR → closed above it ${F.openAbove}% of ${unit} 📊`);
    if (type === 'narrow') factLine = pre + T(`narrow CPR ke baad ${F.narrow}% baar close R1/S1 ke bahar 📊`, `after a narrow CPR, ${F.narrow}% closed beyond R1/S1 📊`);
    else if (type === 'wide') factLine = pre + T(`wide CPR ke baad sirf ${F.wide}% baar close R1/S1 ke bahar 📊`, `after a wide CPR, only ${F.wide}% closed beyond R1/S1 📊`);
    else if (openSide === 'above' || openSide === 'below') factLine = pre + openFact(openSide);
    else factLine = pre + pick([
      openFact('above'),
      T(`${F.pivot}% ${unit} pivot touch hota hai 🧲`, `the pivot gets tagged on ${F.pivot}% of ${unit} 🧲`),
      T(`R1 hit ke baad ${F.r1Break}% baar close upar — R1 wall nahi hai`, `once R1 is hit, ${F.r1Break}% close above it — R1 isn't a wall`),
    ], Math.floor(seed / 8));
  }

  const outro = format === 'W'
    ? T('Next weekend scorecard ✅ Daily levels ke liye follow', 'Scorecard next weekend ✅ Follow for daily levels')
    : format === 'P'
      ? T('3:30 close ke baad scorecard ✅ Follow karo', 'Scorecard after the 3:30 close ✅ Follow for daily levels')
      : T(`${cap(when)} close ke baad scorecard ✅ Follow karo`, `Scorecard after ${when}'s close ✅ Follow for daily levels`);

  // At most 9 lines (~25 s): the data fact beats Camarilla when space is short.
  const MAX = 9;
  const lines = [hook, ...checks, ...(openLine ? [openLine] : []), context, cprLine, upLine, downLine];
  for (const extra of [factLine, camLine]) if (extra && lines.length + 1 < MAX) lines.push(extra);
  lines.push(outro);

  // ── titles, description, captions ──
  const dShort = dayLabel(a.forDate, { day: 'numeric', month: 'short' });
  const wk = weekLabel(a.forDate);
  const titles = rotate(format === 'W' ? [
    `${inst.name} Next Week Levels (${wk}) | Weekly CPR & Pivot`,
    `${inst.name} Weekly Outlook ${wk} ${yr} | Key Level ${P}`,
    `${inst.name} Weekly Support & Resistance | ${wk} ${yr}`,
  ] : format === 'P' ? [
    `${inst.name} Opening Levels ${dShort}${hasGift && isNifty ? ` | GIFT Nifty ${giftPts}` : ''} | Pre-Market`,
    `${inst.name} Today: Above or Below ${P}? | ${dShort} Levels`,
    `${inst.name} Pre-Market Analysis ${dShort} ${yr} | CPR & Pivot`,
  ] : [
    `${inst.name} Levels for ${weekdayName(a.forDate)} ${dShort} | CPR + Pivot Analysis`,
    `${inst.name} ${nextDay ? 'Tomorrow' : weekdayName(a.forDate)}: Key Level ${P} | ${dShort} ${yr}`,
    `${inst.name} Support & Resistance ${dShort} ${yr} | Levels Only`,
  ], seed % 3);

  const tags = [...new Set([
    ...inst.tags, '#stockmarket', '#sharemarket', '#trading', '#cpr', '#pivotpoints',
    tf === 'W' ? '#swingtrading' : '#intraday', '#shorts',
  ])];

  const forLabel = tf === 'W'
    ? `the week of ${wk} ${yr}`
    : dayLabel(a.forDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const srcLabel = tf === 'W'
    ? `week of ${weekLabel(a.candleDate)}`
    : dayLabel(a.candleDate, { weekday: 'short', day: 'numeric', month: 'short' });
  const ohlcTxt = `O ${f(candle.o)} · H ${f(candle.h)} · L ${f(candle.l)} · C ${f(candle.c)}`;

  const levelsText = [
    `${inst.name} · ${fmt.label} · ${tf === 'W' ? `${wk} ${yr}` : dayLabel(a.forDate)}`,
    `R2 ${R2} · R1 ${R1}`,
    `CPR ${BOT}–${TOP} (pivot ${P}) · ${type} CPR`,
    `S1 ${S1} · S2 ${S2}`,
    `Camarilla: breakout ${H4} · breakdown ${L4}`,
  ].join('\n');

  const description = [
    `${inst.name} — ${format === 'P' ? 'opening levels' : 'levels'} for ${forLabel}`,
    '',
    `R2 ${R2} · R1 ${R1}`,
    `CPR ${BOT} – ${TOP} (pivot ${P}) · ${type} CPR`,
    `S1 ${S1} · S2 ${S2}`,
    `Camarilla: breakout ${H4} · breakdown ${L4}`,
    ...(openLine ? ['', openLine] : []),
    ...(checks.length ? ['', ...checks] : []),
    '',
    `How: classic pivots, CPR and Camarilla from the ${srcLabel} candle (${ohlcTxt}).`,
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
    `CPR ${BOT}–${TOP}`,
    `S1 ${S1} · S2 ${S2}`,
    '',
    T('Save karo, close ke baad check karna ✅', 'Save this and check it after the close ✅'),
    '',
    a.disclaimer,
    '',
    tags.slice(0, 10).join(' '),
  ].join('\n');

  const whenTag = tf === 'W' ? T('next week', 'next week') : when;
  const pinned = T(
    `📌 ${N} ${whenTag}: R1 ${R1} · CPR ${BOT}–${TOP} · S1 ${S1}\nPehle kaun aayega — R1 ya S1? Comment karo 👇 Scorecard yahin update hoga ✅`,
    `📌 ${N} ${whenTag}: R1 ${R1} · CPR ${BOT}–${TOP} · S1 ${S1}\nWhich comes first — R1 or S1? Comment 👇 I'll update the scorecard here ✅`,
  );

  const chartGuide = [
    'Optional, but it makes the Short look pro: 3–4 seconds of the real chart after the card.',
    `TradingView app → ${inst.tv || inst.name} → ${tf === 'W' ? '1-hour' : '15-minute'} chart.`,
    `Drawing tool → Horizontal Line at R2 ${R2}, R1 ${R1}, CPR ${TOP} and ${BOT}, S1 ${S1}, S2 ${S2} (tap a line → Settings → type the exact price).`,
    'Colours: resistance red, support green, CPR yellow. Then Control Centre → Screen Recording, 4 seconds.',
    'In VN: this card video first, the chart clip after it.',
    `Proof for viewers: once the ${tf === 'W' ? 'week' : 'session'} opens, TradingView's built-in "Pivot Points Standard" (Type: Traditional, Pivots Timeframe: ${tf === 'W' ? 'Weekly' : 'Daily'}) shows the same P ${P}, R1 ${R1}, S1 ${S1}.`,
  ];

  // Every number the AI is allowed to use in a hook.
  const pct = a.prevClose > 0 ? Math.abs(((candle.c - a.prevClose) / a.prevClose) * 100) : null;
  const numbers = [
    ...['p', 'top', 'bot', 'r1', 'r2', 'r3', 's1', 's2', 's3', 'h3', 'h4', 'l3', 'l4'].map(k => lv[k]),
    candle.o, candle.h, candle.l, candle.c,
    ...(a.prevClose > 0 ? [a.prevClose, +pct.toFixed(2)] : []),
    ...(hasGift ? [Math.abs(a.gift), io] : []),
    ...(F ? Object.values(F).filter(v => typeof v === 'number') : []),
    ...(F ? [parseInt(F.span, 10)] : []),
    ...[a.forDate, a.candleDate, addDays(a.forDate, 4)].map(d => +d.slice(8, 10)),
    yr,
    ...((inst.name.match(/\d+/g) || []).map(Number)),
  ].filter(v => Number.isFinite(v));

  const factsText = [
    `${inst.name}, ${format === 'P' ? 'opening levels' : 'levels'} for ${forLabel}.`,
    `Pivot ${P}. CPR ${BOT}–${TOP} (${type}). R1 ${R1}, R2 ${R2}. S1 ${S1}, S2 ${S2}.`,
    `${candleWord} close ${f(candle.c)}${chg ? ` (${chg})` : ''}, ${clvWord.replace(/ [^\w\s].*$/, '')}.`,
    ...(openLine ? [openLine] : []),
    ...checks,
  ].join('\n');

  return {
    lines, titles, description, igCaption, pinned, levelsText, chartGuide, hashtags: tags,
    numbers, factsText, checks, io, openSide,
    cardDate: tf === 'W' ? `Week of ${wk} ${yr}` : `${dayLabel(a.forDate)} ${yr}`,
    cardTag: format === 'D' && !nextDay ? `${weekdayName(a.forDate).toUpperCase()}'S LEVELS` : fmt.tag,
    srcLabel: `From ${srcLabel}: ${ohlcTxt}`,
  };
}

// ── optional AI hooks, with guard rails ─────────────────────────────────────
const BANNED = /\b(buy|sell|target|targets|stop ?loss|sl|calls?|puts?|ce|pe|jackpot|guarantee[ds]?|sure ?shot|confirm(ed)?|profit|loss|tips?|prediction|predict|crorepati|double)\b|100 ?%/i;

export function hookOk(text, allowed) {
  if (!text || text.length > 80 || BANNED.test(text)) return false;
  const nums = text.replace(/(\d),(?=\d)/g, '$1').match(/\d+(?:\.\d+)?/g) || [];
  return nums.every(s => {
    const x = parseFloat(s);
    if (Number.isInteger(x) && x <= 10) return true;
    return allowed.some(v => (x < 10 ? Math.abs(x - v) < 0.006 : Math.abs(x - v) <= 1));
  });
}

export async function freshHooks(analysis, style) {
  const system = [
    'You write the first on-screen line (the hook) of a faceless Indian stock-market YouTube Short that shows index levels.',
    style === 'en'
      ? 'Language: simple English.'
      : 'Language: mostly English with a few Hindi words in Roman script (Hinglish), like "kal", "dekho", "sirf", "ya".',
    'Each hook: at most 9 words and one emoji, and it makes people curious about a level or the setup.',
    'Never give advice. Never use the words buy, sell, target, stop loss, call, put, profit, guaranteed, sure shot, prediction or tips.',
    'Use only numbers that appear in the facts. Reply with a JSON array of 5 strings and nothing else.',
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
