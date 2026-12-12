// More Shorts: 🏁 Market Race, 💰 $1,000 If, 🤔 Guess the Market, ⏰ Recovery Clock and 📖 Market Story, made from real
// prices. Race, $1,000 If, Recovery and Story can also start from any date you pick (✏️ Make your own). Same flow as the Chart Game: pick one, preview, make the video, post, tick it off.
import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Play, Square, Film, Loader2, Check, AlertCircle, Clapperboard, RotateCcw, Volume2, ChevronRight, ChevronDown, TrendingDown, Type, PencilLine, Trash2 } from 'lucide-react';
import { loadGameFonts, LW, LH } from '../services/chartGame.js';
import {
  createShort, shortBuffer, postFor, getPosted, markPosted, unmarkPosted, nextNumber, totalOf, getModel, money, multText, labM, clockText,
  TEXTS, textAt, textDefault, textWords,
} from '../services/shortsVideo.js';
import { recordCanvas, prepareAudio, canRecord } from '../services/aiVideo.js';
import { saveVideo, loadVideo } from '../services/videoStore.js';
import { PostVideo } from '../components/PostVideo.jsx';
import { MakeOwn } from '../components/MakeOwn.jsx';

const KINDS = [
  { id: 'race', list: 'races', label: '🏁 Market Race', sub: '$1,000 in each, who wins?', file: 'market-race',
    what: 'Two to four markets race from the same $1,000. A live leaderboard, lead changes and a winner. Viewers guess the winner in the comments.' },
  { id: 'thousand', list: 'thousand', label: '💰 $1,000 If', sub: 'What it would be worth now', file: 'thousand-if',
    what: '$1,000 put into one market at a famous moment. The money counts up (or down) month by month, with the top, the low and a lesson. Wins and losses are mixed.' },
  { id: 'guess', list: 'guess', label: '🤔 Guess the Market', sub: 'A, B, C or D?', file: 'guess-the-market',
    what: 'A real long-term chart with the name and prices hidden, four choices, 3-2-1, then the answer and a fact. Viewers comment their letter.' },
  { id: 'recovery', list: 'recovery', label: '⏰ Recovery Clock', sub: 'How long to get back?', file: 'recovery-clock',
    what: 'A market falls from its old high and a clock counts until the price is back above it (or shows it is still not back). Viewers guess how long. Fast and slow ones are mixed.' },
  { id: 'story', list: 'stories', label: '📖 Market Story', sub: 'Captions over a real chart', file: 'market-story',
    what: 'A short true market story told caption by caption over the real price chart, with a big number ticking and a lesson at the end. Every caption can be rewritten in Texts on screen.' },
];
const OWN = new Set(['race', 'thousand', 'recovery', 'story']); // the formats you can start from your own dates
const OWN_KEY = kind => `sh_custom_${kind}`;
const readOwn = kind => { try { const v = JSON.parse(localStorage.getItem(OWN_KEY(kind)) || '[]'); return Array.isArray(v) ? v.filter(e => e && typeof e.id === 'string') : []; } catch { return []; } };
const TAB_KEY = 'sh_tab';
// texts on screen: on/off per format (sh_texts_race…), your words per format (sh_words_race…) or per video (sh_words_video)
const TEXT_KEY = kind => `sh_texts_${kind}`;
const WORD_KEY = k => `sh_words_${k}`;
const readObj = key => { try { const o = JSON.parse(localStorage.getItem(key) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch { return {}; } };
const storeObj = (key, o) => { try { if (Object.keys(o).length) localStorage.setItem(key, JSON.stringify(o)); else localStorage.removeItem(key); } catch { /* private mode */ } };
const savedTab = () => { try { const v = localStorage.getItem(TAB_KEY); return KINDS.some(k => k.id === v) ? v : 'race'; } catch { return 'race'; } };

// one line about each episode for the list, and what only the user sees (the answer)
function rowText(kind, ep, data) {
  const m = getModel(kind, ep, data);
  if (kind === 'race') return [ep.title, `${ep.span} · 🏆 ${m.A[m.winner].name} ${multText(m.finals[m.winner])}`];
  if (kind === 'recovery') return [`${m.a.name} · ${labM(ep.peak)} high · −${-ep.dd}%`, m.back ? `Back in ${clockText(m.mo)}` : `Still not back after ${clockText(m.mo)}`];
  if (kind === 'thousand') return [`$1,000 in ${m.a.name} · ${ep.when}`, `→ ${money(m.fin)} (${multText(m.fin)})`];
  if (kind === 'story') return [ep.title.replace(/\n/g, ' '), `${ep.when} · ${m.B} caption${m.B === 1 ? '' : 's'}${ep.check ? ' · ⚠️ check the facts' : ''}`];
  return [`${labM(ep.start)} → ${labM(ep.end)} · ${ep.options.length} choices`, `Answer: ${'ABCD'[ep.answer]}. ${m.a.name}`];
}

export default function Shorts() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [kind, setKind] = useState(savedTab);
  const [posted, setPosted] = useState(() => Object.fromEntries(KINDS.map(k => [k.id, getPosted(k.id)])));
  const [selId, setSelId] = useState({});
  const [num, setNum] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | preview | recording | done
  const [progress, setProgress] = useState(0);
  const [video, setVideo] = useState(null);
  const [err, setErr] = useState('');
  const [texts, setTexts] = useState(() => Object.fromEntries(KINDS.map(k => [k.id, readObj(TEXT_KEY(k.id))])));
  const [words, setWords] = useState(() => ({ ...Object.fromEntries(KINDS.map(k => [k.id, readObj(WORD_KEY(k.id))])), video: readObj(WORD_KEY('video')) }));
  const [showTexts, setShowTexts] = useState(false);
  const [editing, setEditing] = useState(null); // id of the text being rewritten
  const [peek, setPeek] = useState(null); // the moment the picture shows after a text is changed
  const [own, setOwn] = useState(() => Object.fromEntries(KINDS.map(k => [k.id, readOwn(k.id)])));
  const [showOwn, setShowOwn] = useState(false);
  const canvasRef = useRef(null), playerRef = useRef(null), stopRef = useRef(null), videoRef = useRef(null);
  videoRef.current = video;

  useEffect(() => {
    let alive = true;
    Promise.all([import('../data/shortsData.json'), loadGameFonts()])
      .then(([m]) => { if (alive) setData(m.default); })
      .catch(() => { if (alive) setLoadErr("Couldn't load the price data. Check your connection and reload."); });
    return () => { alive = false; stopRef.current?.(); };
  }, []);

  const K = KINDS.find(k => k.id === kind);
  const listOf = k => (data ? [...own[k.id], ...data[k.list]] : []);
  const list = data ? listOf(K) : null;
  const myPosted = posted[kind];
  const postedIds = useMemo(() => new Set(myPosted.map(p => p.id)), [myPosted]);
  // start on the first one of this list that isn't posted yet
  const firstOpen = l => (l.find(e => !postedIds.has(e.id)) || l[0])?.id;
  const curId = list ? (list.some(e => e.id === selId[kind]) ? selId[kind] : firstOpen(list)) : null;
  const ep = list?.find(e => e.id === curId) || null;
  const postedAs = myPosted.find(p => p.id === curId);
  useEffect(() => { if (curId) setNum(String(postedAs?.n || nextNumber(kind, myPosted))); }, [kind, curId]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = Math.max(1, Math.min(9999, parseInt(num, 10) || 1));
  const busy = phase === 'recording';
  const vidKey = ep ? `sh:${kind}:${ep.id}:${n}` : null;
  const total = totalOf(kind);
  const pick = id => { if (!busy) setSelId(s => ({ ...s, [kind]: id })); };
  const pickKind = id => {
    if (busy || id === kind) return;
    stopRef.current?.();
    setKind(id);
    try { localStorage.setItem(TAB_KEY, id); } catch { /* private mode */ }
  };

  // ── texts on screen ──
  const m = ep && data ? getModel(kind, ep, data) : null;
  const TX = TEXTS[kind].filter(x => !m || !x.show || x.show(m) !== false); // only the lines this video has
  const groups = [...new Set(TX.map(x => x.group))];
  const myTexts = texts[kind];
  const textsKey = JSON.stringify(myTexts);
  const isOn = x => (typeof myTexts[x.id] === 'boolean' ? myTexts[x.id] : textDefault(x));
  // this video's words: rewrites for the whole format, then this video's own
  const myWords = useMemo(() => {
    const w = {};
    if (!ep) return w;
    for (const x of TEXTS[kind]) {
      const v = x.edit === 'list' ? words[kind][x.id] : x.edit === 'video' ? words.video[ep.id]?.[x.id] : undefined;
      if (typeof v === 'string') w[x.id] = v;
    }
    return w;
  }, [ep, kind, words]);
  const wordsKey = JSON.stringify(myWords);
  const offCount = TX.filter(x => !isOn(x)).length;
  const rewritten = Object.keys(myWords).length;
  const changed = rewritten > 0 || TX.some(x => isOn(x) !== textDefault(x));
  const wordsOf = x => (typeof myWords[x.id] === 'string' ? myWords[x.id] : x.def ? x.def(m, n) : '');
  const shownText = x => (x.def ? textWords(x, m, n, myWords).replace(/\n/g, ' ') : x.sample(m, n));
  const setWord = (x, v) => {
    const isDef = v === x.def(m, n);
    setWords(all => {
      const next = { ...all };
      if (x.edit === 'list') {
        const o = { ...all[kind] };
        if (isDef) delete o[x.id]; else o[x.id] = v;
        next[kind] = o; storeObj(WORD_KEY(kind), o);
      } else {
        const c = { ...all.video }, o = { ...(c[ep.id] || {}) };
        if (isDef) delete o[x.id]; else o[x.id] = v;
        if (Object.keys(o).length) c[ep.id] = o; else delete c[ep.id];
        next.video = c; storeObj(WORD_KEY('video'), c);
      }
      return next;
    });
    setPeek(textAt(x, m));
  };
  const setText = (x, on) => {
    const next = { ...myTexts };
    if (on === textDefault(x)) delete next[x.id]; else next[x.id] = on;
    setTexts(all => ({ ...all, [kind]: next }));
    storeObj(TEXT_KEY(kind), next);
    setPeek(textAt(x, m));
  };
  const resetTexts = () => {
    setTexts(all => ({ ...all, [kind]: {} }));
    storeObj(TEXT_KEY(kind), {});
    setWords(all => {
      const c = { ...all.video }; delete c[ep.id];
      storeObj(WORD_KEY(kind), {}); storeObj(WORD_KEY('video'), c);
      return { ...all, [kind]: {}, video: c };
    });
    setPeek(null); setEditing(null);
  };
  useEffect(() => { setPeek(null); setEditing(null); }, [kind, curId]);

  // a fresh player when the episode, number or texts change; frame 0 as the poster
  // (or the moment of the text you just changed, so you see it straight away)
  useEffect(() => {
    if (!ep || !data || !canvasRef.current) return;
    stopRef.current?.();
    playerRef.current = createShort(canvasRef.current, kind, ep, data, { n, texts: myTexts, words: myWords });
    playerRef.current.draw(peek ?? 0);
  }, [ep, n, kind, data, textsKey, wordsKey, peek]); // eslint-disable-line react-hooks/exhaustive-deps

  // a video made earlier for this one + number is still there when you come back to post
  useEffect(() => {
    setVideo(null); setPhase('idle'); setErr('');
    if (!vidKey) return;
    let alive = true;
    loadVideo(vidKey).then(b => { if (alive && b) { setVideo(b); setPhase('done'); } });
    return () => { alive = false; };
  }, [vidKey]);
  const videoUrl = useMemo(() => (video ? URL.createObjectURL(video) : null), [video]);
  useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);

  const preview = () => {
    if (phase === 'preview') { stopRef.current?.(); return; }
    const g = playerRef.current;
    if (!g || busy) return;
    let ac = null, src = null;
    try { // made inside the tap so iPhone plays the sound
      ac = prepareAudio();
      src = ac.createBufferSource(); src.buffer = shortBuffer(ac, kind, ep, data); src.connect(ac.destination);
    } catch { src = null; }
    g.prime();
    let stopped = false, raf = 0;
    const stop = () => {
      if (stopped) return; stopped = true;
      cancelAnimationFrame(raf);
      try { src?.stop(); } catch { /* already stopped */ }
      try { ac?.close(); } catch { /* closed */ }
      stopRef.current = null;
      g.draw(0); setPeek(null);
      setPhase(videoRef.current ? 'done' : 'idle');
    };
    stopRef.current = stop;
    setPhase('preview');
    const start = performance.now() + 60;
    try { src?.start(ac.currentTime + 0.06); } catch { /* no sound */ }
    const tick = () => {
      if (stopped) return;
      const t = (performance.now() - start) / 1000;
      if (t >= g.total) { stop(); return; }
      g.draw(Math.max(0, t));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  const make = async () => {
    const g = playerRef.current;
    if (!ep || !g || busy) return;
    setErr('');
    if (!canRecord()) { setErr("This browser can't record video. Use Safari on iPhone (iOS 14.3 or newer) or Chrome."); return; }
    stopRef.current?.();
    const ac = prepareAudio(); // inside the tap so iPhone records the sound
    const key = vidKey;
    setPhase('recording'); setProgress(0); setVideo(null);
    try {
      g.prime();
      const blob = await recordCanvas(canvasRef.current, (_, t) => g.draw(t), g.total, {
        audioCtx: ac, audioBuffer: shortBuffer(ac, kind, ep, data), videoBitsPerSecond: 8_000_000, onProgress: setProgress,
      });
      if (!blob.size) throw new Error('The recording came out empty. Keep this screen open while it records, then try again.');
      setVideo(blob); setPhase('done');
      saveVideo(key, blob);
    } catch (e) {
      setErr(e.message || 'Recording failed. Try again.');
      setPhase('idle');
    } finally {
      try { ac.close(); } catch { /* closed */ }
      g.draw(0); setPeek(null);
    }
  };

  const an = useMemo(() => (ep && data ? postFor(kind, ep, data, n) : null), [kind, ep, data, n]);
  const markDone = () => {
    const now = markPosted(kind, ep.id, n);
    setPosted(p => ({ ...p, [kind]: now }));
    const next = list.find(e => !now.some(p => p.id === e.id));
    if (next) setSelId(s => ({ ...s, [kind]: next.id }));
  };
  const undoPosted = () => setPosted(p => ({ ...p, [kind]: unmarkPosted(kind, ep.id) }));
  // ✏️ your own ones: saved on this phone, first in the list
  const addOwn = e => {
    const next = [e, ...own[kind]].slice(0, 60);
    setOwn(o => ({ ...o, [kind]: next }));
    try { localStorage.setItem(OWN_KEY(kind), JSON.stringify(next)); } catch { /* private mode */ }
    setSelId(s => ({ ...s, [kind]: e.id })); setShowOwn(false);
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  };
  const delOwn = id => {
    const next = own[kind].filter(e => e.id !== id);
    setOwn(o => ({ ...o, [kind]: next }));
    try { if (next.length) localStorage.setItem(OWN_KEY(kind), JSON.stringify(next)); else localStorage.removeItem(OWN_KEY(kind)); } catch { /* private mode */ }
  };
  const openFamous = () => { try { localStorage.setItem('cg_tab', 'famous'); } catch { /* private mode */ } navigate('/game'); };
  const [line1, line2] = ep && data ? rowText(kind, ep, data) : ['', ''];

  return (
    <div className="min-h-screen bg-dark-950 bg-grid">
      <nav className="sticky top-0 z-40 bg-dark-950/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center gap-3">
          <button onClick={() => navigate('/')} className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/60" title="Back">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-600 flex items-center justify-center">
            <Clapperboard className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-lg font-black text-white leading-tight">More Shorts</p>
            <p className="text-[11px] text-white/40 leading-tight">Race · $1,000 If · Guess · Recovery · Story</p>
          </div>
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">
        <div className="rounded-2xl border border-sky-500/25 bg-gradient-to-br from-sky-500/10 to-indigo-500/5 p-4 space-y-1.5">
          <p className="text-sm font-bold text-white">Five more kinds of video, made from real prices. Pick one, tap Make the video, then post it. Or tap ✏️ Make your own to start from any date.</p>
          <p className="text-xs text-white/55 leading-snug">Monthly closing prices of gold, silver, oil, Bitcoin, Ethereum, Solana, the S&amp;P 500, Nasdaq 100, Dow, Nvidia, Tesla and Apple, via TradingView (Bitstamp and Coinbase for crypto). Price only, no dividends. Music is made in the app, so there are no copyright problems.</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-1.5" role="tablist">
          {KINDS.map(k => {
            const l = listOf(k), all = l.length, d = posted[k.id].filter(p => l.some(e => e.id === p.id)).length;
            return (
              <button key={k.id} role="tab" aria-selected={kind === k.id} onClick={() => pickKind(k.id)} disabled={busy}
                className={`rounded-xl border px-2 py-2 text-left ${kind === k.id ? 'border-sky-400/50 bg-sky-500/15' : 'border-transparent'} ${k.id === 'story' ? 'col-span-2 sm:col-span-1' : ''}`}>
                <span className="block text-xs font-black text-white leading-tight">{k.label}</span>
                <span className="block text-[10px] text-white/45 leading-tight mt-0.5">{k.sub}{data ? ` · ${d}/${all}` : ''}</span>
              </button>
            );
          })}
        </div>
        <p className="text-[11px] text-white/50 leading-snug px-1">{K.what}</p>

        {loadErr && <p className="text-xs text-amber-300 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />{loadErr}</p>}
        {!data && !loadErr && <p className="text-sm text-white/50 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading the prices…</p>}

        {ep && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <p className="text-xs font-bold text-white/70 uppercase tracking-widest flex-1">{postedAs ? 'Already posted' : "Today's video"}</p>
              <span className="text-[11px] text-white/40">{list.filter(e => postedIds.has(e.id)).length}/{list.length} posted</span>
            </div>
            <div className="flex gap-3 items-start">
              <canvas ref={canvasRef} width={LW} height={LH} className="w-40 sm:w-48 rounded-xl border border-white/10 bg-black flex-shrink-0" />
              <div className="flex-1 min-w-0 space-y-2">
                <div>
                  <p className="text-base font-black text-white leading-tight">{line1}</p>
                  <p className="text-[11px] font-bold text-white/70 mt-1">{line2} <span className="font-normal text-white/35">(only you see this)</span></p>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-white/50">
                  Video #
                  <input value={num} onChange={e => setNum(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} inputMode="numeric" disabled={busy}
                    className="input-field text-base py-1 w-20 font-mono" />
                </label>
                <button onClick={preview} disabled={busy} className="btn-secondary w-full py-2 text-xs flex items-center justify-center gap-1.5">
                  {phase === 'preview' ? <><Square className="w-3.5 h-3.5" /> Stop</> : <><Play className="w-3.5 h-3.5" /> Preview <Volume2 className="w-3.5 h-3.5 opacity-60" /></>}
                </button>
                <p className="text-[10px] text-white/30 leading-snug">{Math.round(total)} s, loops smoothly (replays count as views). Text stays clear of the Shorts buttons.</p>
              </div>
            </div>

            {ep.check && (
              <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-3 space-y-1">
                <p className="text-xs font-bold text-amber-200 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />Check the facts before posting</p>
                <p className="text-[11px] text-white/60 leading-snug">No price series exists for this one, so the video shows a timeline of dates instead of a chart. The numbers come from {ep.sources}. Read them there and rewrite any caption in Texts on screen if needed.</p>
              </div>
            )}
            {ep.mine && (
              <div className="flex items-center gap-2 text-[11px] text-white/50">
                <PencilLine className="w-3.5 h-3.5 text-amber-300" /><span className="flex-1">Your own one (your dates). Saved on this phone.</span>
                <button onClick={() => delOwn(ep.id)} disabled={busy} className="underline flex items-center gap-1"><Trash2 className="w-3 h-3" /> Delete it</button>
              </div>
            )}

            <div className="rounded-xl border border-white/10 bg-black/20">
              <button onClick={() => setShowTexts(v => !v)} disabled={busy} aria-expanded={showTexts}
                className="w-full px-3 py-2.5 flex items-center gap-2 text-left">
                <Type className="w-4 h-4 text-amber-300 flex-shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-bold text-white">Texts on screen</span>
                  <span className="block text-[10px] text-white/45">{changed ? `Your choice: ${offCount} of ${TX.length} off${rewritten ? `, ${rewritten} rewritten` : ''}` : 'Recommended look · tap to choose or rewrite'} · {K.label.replace(/^\S+ /, '')}</span>
                </span>
                <ChevronDown className={`w-4 h-4 text-white/40 transition-transform ${showTexts ? 'rotate-180' : ''}`} />
              </button>
              {showTexts && m && (
                <div className="px-3 pb-3 space-y-3">
                  <p className="text-[11px] text-white/50 leading-snug">Tap a line to switch it on or off. Tap ✏️ to write your own words. The picture above jumps to that moment so you can see it. Tap Preview to watch the whole video.</p>
                  {groups.map(g => (
                    <div key={g} className="space-y-1">
                      <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">{g}</p>
                      {TX.filter(x => x.group === g).map(x => {
                        const on = isOn(x), own = typeof myWords[x.id] === 'string', open = editing === x.id;
                        return (
                          <div key={x.id}>
                            <div className={`rounded-lg border flex items-stretch ${on ? 'border-white/15 bg-white/5' : 'border-white/5 bg-transparent'}`}>
                              <button role="switch" aria-checked={on} onClick={() => setText(x, !on)} disabled={busy}
                                className="flex-1 min-w-0 px-2.5 py-2 flex items-center gap-2.5 text-left">
                                <span className={`relative w-8 h-[18px] rounded-full flex-shrink-0 transition-colors ${on ? 'bg-emerald-500' : 'bg-white/15'}`}>
                                  <span className={`absolute top-[2px] w-[14px] h-[14px] rounded-full bg-white transition-all ${on ? 'left-[16px]' : 'left-[2px]'}`} />
                                </span>
                                <span className="flex-1 min-w-0">
                                  <span className={`block text-xs leading-snug break-words ${on ? 'text-white' : 'text-white/35 line-through'}`}>{shownText(x)}{own && <span className="ml-1 text-[10px] text-amber-300/90 no-underline">(yours)</span>}</span>
                                  {x.where && <span className="block text-[10px] leading-tight text-white/35">{x.where}</span>}
                                </span>
                              </button>
                              {x.def && (
                                <button onClick={() => { setEditing(open ? null : x.id); setPeek(textAt(x, m)); }} disabled={busy} aria-label={`Rewrite: ${shownText(x)}`}
                                  className={`px-3 border-l border-white/10 text-sm ${open ? 'bg-amber-400/15' : ''}`}>✏️</button>
                              )}
                            </div>
                            {open && x.def && (
                              <div className="mt-1 rounded-lg border border-amber-400/30 bg-amber-400/5 p-2 space-y-1.5">
                                {x.lines > 1 ? (
                                  <textarea value={wordsOf(x)} rows={x.lines} onChange={e => setWord(x, e.target.value.split('\n').slice(0, x.lines).map(l => l.slice(0, 120)).join('\n'))} disabled={busy}
                                    className="input-field text-base py-1.5 w-full leading-snug" aria-label={`Your words for: ${x.def(m, n).replace(/\n/g, ' ')}`} />
                                ) : (
                                  <input value={wordsOf(x)} onChange={e => setWord(x, e.target.value.slice(0, 80))} disabled={busy}
                                    className="input-field text-base py-1.5 w-full" aria-label={`Your words for: ${x.def(m, n)}`} />
                                )}
                                <p className="text-[10px] text-white/45 leading-snug">
                                  {x.lines > 1 ? `Up to ${x.lines} lines. Long lines wrap by themselves. ` : ''}
                                  {x.id === 'badge' ? 'Keep a # number in it and it goes up by itself with each video. ' : ''}
                                  {x.edit === 'list' ? `Used on all ${K.label.replace(/^\S+ /, '')} videos.` : 'Only for this video.'}
                                  {own && <> <button onClick={() => setWord(x, x.def(m, n))} className="underline text-white/60">Use the original words</button></>}
                                </p>
                              </div>
                            )}
                            {x.keep && !on && <p className="text-[10px] text-amber-300/90 mt-1 leading-snug">Recommended: keep this on. It protects your channel on a finance topic.</p>}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                  <div className="flex items-center gap-3">
                    {changed && <button onClick={resetTexts} disabled={busy} className="text-[11px] text-white/50 underline flex items-center gap-1"><RotateCcw className="w-3 h-3" /> Back to recommended</button>}
                    {video && <p className="text-[10px] text-amber-300/80 leading-snug flex-1">Your saved video still has the old texts. Tap Make the video again to use these.</p>}
                  </div>
                </div>
              )}
            </div>

            <button onClick={make} disabled={busy} className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2">
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Recording… {Math.round(progress * 100)}%</> : <><Film className="w-4 h-4" /> {video ? 'Make the video again' : 'Make the video'}</>}
            </button>
            {busy && <p className="text-[11px] text-amber-300/80">Keep this screen open while it records (about {Math.round(total)} s). iPhone pauses it in the background.</p>}
            {err && <p className="text-xs text-amber-300 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />{err}</p>}
          </div>
        )}

        {ep && video && videoUrl && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
            <p className="text-xs font-bold text-white/70 uppercase tracking-widest">Your video</p>
            <video src={videoUrl} controls playsInline loop className="w-48 mx-auto rounded-xl border border-white/10 bg-black" />
          </div>
        )}
        {ep && video && an && <PostVideo blob={video} an={an} fileBase={`${K.file}-${n}`} />}
        {ep && video && (
          postedAs ? (
            <div className="rounded-2xl border border-green-500/20 bg-green-500/5 p-3 flex items-center gap-2">
              <Check className="w-4 h-4 text-green-400" />
              <p className="text-xs text-white/70 flex-1">Posted as #{postedAs.n}.</p>
              <button onClick={undoPosted} className="text-[11px] text-white/40 underline flex items-center gap-1"><RotateCcw className="w-3 h-3" /> Not posted yet</button>
            </div>
          ) : (
            <button onClick={markDone} className="w-full py-3 rounded-2xl border border-green-500/40 bg-green-500/15 text-sm font-bold text-green-200 flex items-center justify-center gap-2">
              <Check className="w-4 h-4" /> I posted it. Next one
            </button>
          )
        )}

        {data && OWN.has(kind) && (
          <div className="rounded-2xl border border-amber-400/25 bg-amber-400/5">
            <button onClick={() => setShowOwn(v => !v)} disabled={busy} aria-expanded={showOwn} className="w-full px-4 py-3 flex items-center gap-2 text-left">
              <PencilLine className="w-4 h-4 text-amber-300 flex-shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold text-white">Make your own {K.label.replace(/^\S+ /, '')}</span>
                <span className="block text-[11px] text-white/45 leading-snug">{kind === 'recovery' ? 'Pick any market and the month of its high' : 'Pick any market and any start date'}, up to the latest month in the app.</span>
              </span>
              <ChevronDown className={`w-4 h-4 text-white/40 transition-transform ${showOwn ? 'rotate-180' : ''}`} />
            </button>
            {showOwn && <div className="px-4 pb-4"><MakeOwn key={kind} kind={kind} data={data} onAdd={addOwn} disabled={busy} /></div>}
          </div>
        )}

        {list && data && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2.5">
            <p className="text-xs font-bold text-white/70 uppercase tracking-widest">{K.label}</p>
            <p className="text-[11px] text-white/40 leading-snug">Post them in this order: wins and losses are mixed on purpose. Tap any one to make it.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {list.map((e, i) => {
                const p = myPosted.find(x => x.id === e.id), [a, b] = rowText(kind, e, data);
                return (
                  <button key={e.id} onClick={() => pick(e.id)} disabled={busy}
                    className={`text-left rounded-xl border px-3 py-2 flex items-center gap-2 ${e.id === curId ? 'border-sky-400/50 bg-sky-500/10' : 'border-white/10 bg-black/20'}`}>
                    <span className="text-[11px] font-mono text-white/35 w-5">{e.mine ? '✏️' : i + 1 - own[kind].length}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-bold text-white truncate">{a}</span>
                      <span className="block text-[10px] text-white/40 truncate">{b}</span>
                    </span>
                    {p && <span className="text-[10px] font-bold text-green-300 flex items-center gap-0.5"><Check className="w-3 h-3" />#{p.n}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <button onClick={openFamous}
          className="w-full text-left rounded-2xl border border-red-500/25 bg-gradient-to-br from-red-500/10 to-orange-500/5 p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-red-500/15 flex items-center justify-center flex-shrink-0"><TrendingDown className="w-5 h-5 text-red-300" /></div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-red-300">Famous crashes &amp; stories</p>
            <p className="text-sm font-bold text-white">32 real market stories are ready in Chart Game</p>
            <p className="text-xs text-white/40">Crashes, bubbles and comebacks, with the name hidden until the end. Opens the ⭐ Famous charts list.</p>
          </div>
          <ChevronRight className="w-5 h-5 text-white/30" />
        </button>

        <p className="text-[10px] text-white/30 leading-snug">Every video says it shows real past prices for education only, and the description adds "Educational only. Not investment advice."</p>
      </div>
    </div>
  );
}
