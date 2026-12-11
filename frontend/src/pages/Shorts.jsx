// More Shorts: 🏁 Market Race, 💰 $1,000 If and 🤔 Guess the Market, made from real
// monthly prices. Same flow as the Chart Game: pick one, preview, make the video, post, tick it off.
import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Play, Square, Film, Loader2, Check, AlertCircle, Clapperboard, RotateCcw, Volume2, ChevronRight, TrendingDown } from 'lucide-react';
import { loadGameFonts, LW, LH } from '../services/chartGame.js';
import {
  createShort, shortBuffer, postFor, getPosted, markPosted, unmarkPosted, nextNumber, totalOf, getModel, money, multText, labM,
} from '../services/shortsVideo.js';
import { recordCanvas, prepareAudio, canRecord } from '../services/aiVideo.js';
import { saveVideo, loadVideo } from '../services/videoStore.js';
import { PostVideo } from '../components/PostVideo.jsx';

const KINDS = [
  { id: 'race', list: 'races', label: '🏁 Market Race', sub: '$1,000 in each, who wins?', file: 'market-race',
    what: 'Two to four markets race from the same $1,000. A live leaderboard, lead changes and a winner. Viewers guess the winner in the comments.' },
  { id: 'thousand', list: 'thousand', label: '💰 $1,000 If', sub: 'What it would be worth now', file: 'thousand-if',
    what: '$1,000 put into one market at a famous moment. The money counts up (or down) month by month, with the top, the low and a lesson. Wins and losses are mixed.' },
  { id: 'guess', list: 'guess', label: '🤔 Guess the Market', sub: 'A, B, C or D?', file: 'guess-the-market',
    what: 'A real long-term chart with the name and prices hidden, four choices, 3-2-1, then the answer and a fact. Viewers comment their letter.' },
];
const TAB_KEY = 'sh_tab';
const savedTab = () => { try { const v = localStorage.getItem(TAB_KEY); return KINDS.some(k => k.id === v) ? v : 'race'; } catch { return 'race'; } };

// one line about each episode for the list, and what only the user sees (the answer)
function rowText(kind, ep, data) {
  const m = getModel(kind, ep, data);
  if (kind === 'race') return [ep.title, `${ep.span} · 🏆 ${m.A[m.winner].name} ${multText(m.finals[m.winner])}`];
  if (kind === 'thousand') return [`$1,000 in ${m.a.name} · ${ep.when}`, `→ ${money(m.fin)} (${multText(m.fin)})`];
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
  const list = data ? data[K.list] : null;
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

  // a fresh player when the episode or number changes; frame 0 as the poster
  useEffect(() => {
    if (!ep || !data || !canvasRef.current) return;
    stopRef.current?.();
    playerRef.current = createShort(canvasRef.current, kind, ep, data, { n });
    playerRef.current.draw(0);
  }, [ep, n, kind, data]);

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
      g.draw(0);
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
      g.draw(0);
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
            <p className="text-[11px] text-white/40 leading-tight">Market Race · $1,000 If · Guess the Market</p>
          </div>
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">
        <div className="rounded-2xl border border-sky-500/25 bg-gradient-to-br from-sky-500/10 to-indigo-500/5 p-4 space-y-1.5">
          <p className="text-sm font-bold text-white">Three more kinds of video, made from real prices. Pick one, tap Make the video, then post it.</p>
          <p className="text-xs text-white/55 leading-snug">Monthly closing prices of gold, silver, oil, Bitcoin, Ethereum, Solana, the S&amp;P 500, Nasdaq 100, Dow, Nvidia, Tesla and Apple, via TradingView (Bitstamp and Coinbase for crypto). Price only, no dividends. Music is made in the app, so there are no copyright problems.</p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-1.5" role="tablist">
          {KINDS.map(k => {
            const all = data ? data[k.list].length : 0, d = posted[k.id].filter(p => data?.[k.list].some(e => e.id === p.id)).length;
            return (
              <button key={k.id} role="tab" aria-selected={kind === k.id} onClick={() => pickKind(k.id)} disabled={busy}
                className={`rounded-xl border px-2 py-2 text-left ${kind === k.id ? 'border-sky-400/50 bg-sky-500/15' : 'border-transparent'}`}>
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
                    <span className="text-[11px] font-mono text-white/35 w-5">{i + 1}</span>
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
