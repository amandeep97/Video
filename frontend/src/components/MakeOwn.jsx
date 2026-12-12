// ✏️ Make your own: any market, any start date (monthly closes in the data file, up to data.end).
// Builds an episode in the same shape as the built-in ones, so the same video engine draws it.
import { useState, useMemo } from 'react';
import { Plus, AlertCircle, Wand2 } from 'lucide-react';
import { addM, monthsBetween, labM, longMonth, money, multText, priceOf, recoveryStats, getModel, STORY_BEATS } from '../services/shortsVideo.js';

const YM = /^\d{4}-(0[1-9]|1[0-2])$/;
const later = (a, b) => (a > b ? a : b);
const sinceText = mo => (mo >= 24 ? `${Math.round(mo / 12)} years` : `${mo} months`);
const pct = x => `${x >= 0 ? '+' : '−'}${Math.abs(Math.round(x * 100))}%`;
const closeAt = (data, key, ym) => { const a = data.assets[key], i = monthsBetween(a.start, ym); return i >= 0 && i < a.c.length ? a.c[i] : null; };

function MonthInput({ label, value, onChange, min, max, disabled }) {
  return (
    <label className="block flex-1 min-w-0">
      <span className="block text-[10px] font-bold text-white/45 uppercase tracking-widest mb-0.5">{label}</span>
      <input type="month" value={value} min={min} max={max} disabled={disabled} placeholder="YYYY-MM"
        onChange={e => onChange(e.target.value)} className="input-field text-base py-1.5 w-full font-mono" />
    </label>
  );
}
function Field({ label, children }) {
  return <label className="block"><span className="block text-[10px] font-bold text-white/45 uppercase tracking-widest mb-0.5">{label}</span>{children}</label>;
}

// the earliest month a format can start for these markets (the race and $1,000 If need the month before as a base)
const firstOf = (data, keys, base) => keys.reduce((x, k) => later(x, addM(data.assets[k].start, base ? 1 : 0)), '0000-01');

export function MakeOwn({ kind, data, onAdd, disabled }) {
  const keys = Object.keys(data.assets), end = data.end;
  const [mk, setMk] = useState(kind === 'race' ? ['gold', 'btc'] : ['gold']);
  const [start, setStart] = useState('2025-06');
  const [to, setTo] = useState(end);
  const [peak, setPeak] = useState('2026-01');
  const [title, setTitle] = useState('');
  const [lesson, setLesson] = useState('');
  const [counter, setCounter] = useState('price');
  const [caps, setCaps] = useState([{ ym: '', text: '' }]);
  const [err, setErr] = useState('');
  const key = mk[0];
  const names = mk.map(k => data.assets[k].name);
  const min = firstOf(data, mk, kind === 'race' || kind === 'thousand');

  const toggle = k => setMk(cur => {
    if (kind !== 'race') return [k];
    if (cur.includes(k)) return cur.length > 2 ? cur.filter(x => x !== k) : cur;
    return cur.length < 4 ? [...cur, k] : cur;
  });

  // what the recovery pick looks like, live
  const rec = useMemo(() => (kind === 'recovery' && YM.test(peak) ? recoveryStats(data, key, peak) : null), [kind, data, key, peak]);
  const snapTop = () => { // the highest close within 6 months of the month you picked
    if (!YM.test(peak)) return;
    let best = peak, bv = -1;
    for (let d = -6; d <= 6; d++) { const ym = addM(peak, d), v = closeAt(data, key, ym); if (v != null && ym < end && v > bv) { bv = v; best = ym; } }
    setPeak(best);
  };

  // story captions written for you: the start, the highest close, the lowest after it, the end
  const autoCaps = () => {
    if (!YM.test(start) || !YM.test(to) || to <= start) { setErr('Pick the start and end months first.'); return; }
    const a = data.assets[key], i0 = monthsBetween(a.start, start), s = a.c.slice(i0, monthsBetween(a.start, to) + 1), pf = priceOf(key);
    const ih = s.indexOf(Math.max(...s)), il = ih + s.slice(ih).indexOf(Math.min(...s.slice(ih)));
    const at = i => addM(start, i), out = [{ ym: start, text: `${longMonth(start)}: ${a.name} at ${pf(s[0])}.` }];
    if (ih > 0 && ih < s.length - 1) out.push({ ym: at(ih), text: `${longMonth(at(ih))}: the highest close, ${pf(s[ih])}. ${pct(s[ih] / s[0] - 1)} from the start.` });
    if (il > ih && il < s.length - 1 && s[il] < s[ih] * 0.95) out.push({ ym: at(il), text: `${longMonth(at(il))}: down to ${pf(s[il])}. ${pct(s[il] / s[ih] - 1)} from the top.` });
    const last = s.length - 1;
    out.push({ ym: to, text: `${longMonth(to)}: ${pf(s[last])}. ${ih > 0 && ih < last ? `${pct(s[last] / s[ih] - 1)} from the top.` : `${pct(s[last] / s[0] - 1)} in total.`}` });
    setCaps(out); setErr('');
    if (!title) setTitle(ih > 0 && ih < last && s[last] < s[ih] * 0.9 ? `${a.name} after its ${labM(at(ih))} top` : `${a.name}: ${labM(start)} to ${labM(to)}`);
  };

  const build = () => {
    const id = `u-${Date.now()}`;
    if (kind === 'recovery') {
      if (!YM.test(peak)) return 'Pick the month of the high.';
      if (peak < data.assets[key].start || peak >= end) return `Pick a month from ${labM(data.assets[key].start)} to ${labM(addM(end, -1))}.`;
      if (!rec) return 'That month has no price after it to follow.';
      if (rec.dd > -5) return `${data.assets[key].name} only fell ${-rec.dd}% after ${labM(peak)}. Pick a month at a top (try "Find the top").`;
      const l = lesson.trim() || `A −${-rec.dd}% fall needed +${rec.need.toLocaleString('en-US')}% to get back.`;
      return { id, key, peak, ...rec, lesson: l, mine: true };
    }
    if (!YM.test(start) || !YM.test(to)) return 'Pick the start and end months.';
    if (start < min) return `${names.join(' and ')} prices start in ${labM(min)}. Pick ${labM(min)} or later.`;
    if (to > end) return `Prices go up to ${labM(end)}.`;
    const mo = monthsBetween(start, to) + 1;
    if (mo < (kind === 'story' ? 6 : 3)) return `Make it at least ${kind === 'story' ? 6 : 3} months long.`;
    if (kind === 'race') {
      return { id, keys: [...mk], start, end: to, title: title.trim() || names.join(' vs '), span: sinceText(mo), lesson: lesson.trim() || "Past winners don't pick future winners.", mine: true };
    }
    if (kind === 'thousand') {
      return { id, key, start, end: to, when: longMonth(start), lesson: lesson.trim() || 'Holding through the drops is the hard part.', mine: true };
    }
    // story
    const beats = caps.filter(c => c.text.trim()).map(c => ({ ym: c.ym, text: c.text.trim().slice(0, 140) }));
    if (!beats.length) return 'Write at least one caption (or tap "Write captions for me").';
    for (const b of beats) if (!YM.test(b.ym) || b.ym < start || b.ym > to) return `Each caption needs a month from ${labM(start)} to ${labM(to)}.`;
    beats.sort((x, y) => (x.ym < y.ym ? -1 : 1));
    const [y1, y2] = [start.slice(0, 4), to.slice(0, 4)];
    return {
      id, title: (title.trim() || `${names[0]}: ${labM(start)} to ${labM(to)}`).slice(0, 60),
      when: y1 === y2 ? `${labM(start).slice(0, 3)}–${labM(to)}` : `${y1}–${y2}`,
      chart: { key, start, end: to, freq: 'M' }, counter: { kind: counter },
      beats: beats.map(b => ({ i: monthsBetween(start, b.ym), text: b.text })),
      lesson: lesson.trim() || 'Nobody rings a bell at the top.', sources: `${names[0]} monthly closes via TradingView`, mine: true,
    };
  };

  const save = () => {
    const ep = build();
    if (typeof ep === 'string') { setErr(ep); return; }
    try { getModel(kind, ep, data); } catch { setErr("Couldn't make a chart from those dates. Try other months."); return; }
    setErr(''); onAdd(ep);
  };

  // a one-line look at the result before saving
  const peekLine = (() => {
    if (kind === 'recovery') {
      if (!rec) return null;
      const pf = priceOf(key);
      return `${labM(peak)} close ${pf(rec.high)} → low ${pf(rec.low)} (−${-rec.dd}%) → ${rec.back ? `back in ${labM(rec.back)}` : `not back yet (${rec.below}% below)`}`;
    }
    if (!YM.test(start) || !YM.test(to) || start < min || to > end || to <= start) return null;
    if (kind === 'race') {
      return mk.map(k => { const a = closeAt(data, k, addM(start, -1)), b = closeAt(data, k, to); return a && b ? `${data.assets[k].name} ${multText(1000 * b / a)}` : ''; }).join(' · ');
    }
    if (kind === 'thousand') {
      const a = closeAt(data, key, addM(start, -1)), b = closeAt(data, key, to);
      return a && b ? `$1,000 → ${money(1000 * b / a)} (${multText(1000 * b / a)})` : null;
    }
    const a = closeAt(data, key, start), b = closeAt(data, key, to);
    return a && b ? `${priceOf(key)(a)} → ${priceOf(key)(b)} (${pct(b / a - 1)})` : null;
  })();

  return (
    <div className="space-y-3">
      <Field label={kind === 'race' ? 'Markets (2 to 4)' : 'Market'}>
        <div className="flex flex-wrap gap-1.5">
          {keys.map(k => (
            <button key={k} type="button" onClick={() => toggle(k)} disabled={disabled} aria-pressed={mk.includes(k)}
              className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${mk.includes(k) ? 'border-sky-400/60 bg-sky-500/20 text-white' : 'border-white/10 text-white/50'}`}>
              {data.assets[k].name}
            </button>
          ))}
        </div>
      </Field>

      {kind === 'recovery' ? (
        <div className="space-y-1.5">
          <div className="flex items-end gap-2">
            <MonthInput label="Month of the high" value={peak} onChange={setPeak} min={data.assets[key].start} max={addM(end, -1)} disabled={disabled} />
            <button type="button" onClick={snapTop} disabled={disabled} className="btn-secondary px-3 py-2 text-[11px] flex-shrink-0">Find the top</button>
          </div>
          <p className="text-[10px] text-white/40 leading-snug">The clock starts at this month's close and stops when a later monthly close is back above it. "Find the top" moves to the highest close within 6 months.</p>
        </div>
      ) : (
        <div className="flex gap-2">
          <MonthInput label="Start" value={start} onChange={setStart} min={min} max={addM(end, -1)} disabled={disabled} />
          <MonthInput label="End" value={to} onChange={setTo} min={start} max={end} disabled={disabled} />
        </div>
      )}

      {(kind === 'race' || kind === 'story') && (
        <Field label="Title">
          <input value={title} onChange={e => setTitle(e.target.value.slice(0, 60))} disabled={disabled}
            placeholder={kind === 'race' ? names.join(' vs ') : 'e.g. Gold after its January 2026 record'} className="input-field text-base py-1.5 w-full" />
        </Field>
      )}

      {kind === 'story' && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <p className="flex-1 text-[10px] font-bold text-white/45 uppercase tracking-widest">Captions (up to {STORY_BEATS}, one per moment)</p>
            <button type="button" onClick={autoCaps} disabled={disabled} className="text-[11px] text-amber-300 underline flex items-center gap-1"><Wand2 className="w-3 h-3" /> Write captions for me</button>
          </div>
          {caps.map((c, j) => (
            <div key={j} className="rounded-lg border border-white/10 bg-black/20 p-2 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-white/40 w-4">{j + 1}</span>
                <input type="month" value={c.ym} min={start} max={to} disabled={disabled} aria-label={`Month for caption ${j + 1}`}
                  onChange={e => setCaps(cs => cs.map((x, i) => (i === j ? { ...x, ym: e.target.value } : x)))} className="input-field text-base py-1 flex-1 font-mono" />
                <button type="button" onClick={() => setCaps(cs => (cs.length > 1 ? cs.filter((_, i) => i !== j) : [{ ym: '', text: '' }]))} disabled={disabled}
                  className="text-[11px] text-white/40 underline">Remove</button>
              </div>
              <textarea value={c.text} rows={2} disabled={disabled} aria-label={`Caption ${j + 1}`} placeholder="What happened that month"
                onChange={e => setCaps(cs => cs.map((x, i) => (i === j ? { ...x, text: e.target.value.replace(/\n/g, ' ').slice(0, 140) } : x)))}
                className="input-field text-base py-1.5 w-full leading-snug" />
            </div>
          ))}
          {caps.length < STORY_BEATS && (
            <button type="button" onClick={() => setCaps(cs => [...cs, { ym: '', text: '' }])} disabled={disabled} className="text-[11px] text-white/60 underline flex items-center gap-1">
              <Plus className="w-3 h-3" /> Add a caption
            </button>
          )}
          <Field label="Big number on screen">
            <select value={counter} onChange={e => setCounter(e.target.value)} disabled={disabled} className="input-field text-base py-1.5 w-full">
              <option value="price">The price</option>
              <option value="change">% change since the start</option>
            </select>
          </Field>
        </div>
      )}

      <Field label="Lesson at the end (optional)">
        <input value={lesson} onChange={e => setLesson(e.target.value.slice(0, 90))} disabled={disabled} className="input-field text-base py-1.5 w-full"
          placeholder={kind === 'race' ? "Past winners don't pick future winners." : kind === 'thousand' ? 'Holding through the drops is the hard part.' : kind === 'story' ? 'Nobody rings a bell at the top.' : 'Written for you from the fall'} />
      </Field>

      {peekLine && <p className="text-[11px] text-white/60 leading-snug">Result: <span className="font-bold text-white/80">{peekLine}</span> <span className="text-white/35">(only you see this)</span></p>}
      {err && <p className="text-xs text-amber-300 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />{err}</p>}
      <button type="button" onClick={save} disabled={disabled} className="btn-primary w-full py-2.5 text-sm flex items-center justify-center gap-2">
        <Plus className="w-4 h-4" /> Add it to the list
      </button>
      <p className="text-[10px] text-white/35 leading-snug">Uses real monthly closes up to {labM(end)}. Your own ones are saved on this phone and marked ✏️ in the list.</p>
    </div>
  );
}
