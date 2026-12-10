import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Play, Square, Film, Loader2, Check, AlertCircle, Gamepad2, TrendingUp, TrendingDown, RotateCcw, Volume2, Type, ChevronDown,
} from 'lucide-react';
import {
  createGame, loadGameFonts, soundtrackBuffer, postFor, getPosted, markPosted, unmarkPosted, nextGameNumber, LW, LH, TOTAL,
  TEXTS, textDefault, textsFor,
} from '../services/chartGame.js';
import { recordCanvas, prepareAudio, canRecord } from '../services/aiVideo.js';
import { saveVideo, loadVideo } from '../services/videoStore.js';
import { PostVideo } from '../components/PostVideo.jsx';

const MARKET_ICON = { India: '🇮🇳', US: '🇺🇸', Crypto: '🪙', Forex: '💱', Gold: '✨', Oil: '🛢️', Japan: '🇯🇵' };
const TABS = [
  { id: 'famous', label: '⭐ Famous charts', sub: 'Real stories, name hidden' },
  { id: 'blind', label: '🙈 No-clue charts', sub: '15-min to 4-hour, no name, no dates' },
];
const TAB_KEY = 'cg_tab';
const savedTab = () => { try { return localStorage.getItem(TAB_KEY) === 'blind' ? 'blind' : 'famous'; } catch { return 'famous'; } };
// which texts are on screen: the user's own choice, one set per chart list
const TEXT_KEY = kind => `cg_texts_${kind}`;
const savedTexts = kind => { try { const o = JSON.parse(localStorage.getItem(TEXT_KEY(kind)) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
const TEXT_GROUPS = [...new Set(TEXTS.map(x => x.group))];
// the user's own words: for a whole list (cg_words_famous / cg_words_blind) or one chart (cg_words_chart)
const WORD_KEY = k => `cg_words_${k}`;
const savedWords = k => { try { const o = JSON.parse(localStorage.getItem(WORD_KEY(k)) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
const storeWords = (k, o) => { try { if (Object.keys(o).length) localStorage.setItem(WORD_KEY(k), JSON.stringify(o)); else localStorage.removeItem(WORD_KEY(k)); } catch {} };

function AnswerChip({ up }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-lg ${up ? 'bg-green-500/15 text-green-300' : 'bg-red-500/15 text-red-300'}`}>
      {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}{up ? 'UP' : 'DOWN'}
    </span>
  );
}

export default function ChartGame() {
  const navigate = useNavigate();
  const [episodes, setEpisodes] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [posted, setPosted] = useState(getPosted);
  const [selId, setSelId] = useState(null);
  const [tab, setTab] = useState(savedTab);
  const [gameNo, setGameNo] = useState('');
  const [phase, setPhase] = useState('idle'); // idle | preview | recording | done
  const [progress, setProgress] = useState(0);
  const [video, setVideo] = useState(null);
  const [err, setErr] = useState('');
  const [texts, setTexts] = useState(() => ({ famous: savedTexts('famous'), blind: savedTexts('blind') }));
  const [showTexts, setShowTexts] = useState(false);
  const [words, setWords] = useState(() => ({ famous: savedWords('famous'), blind: savedWords('blind'), chart: savedWords('chart') }));
  const [editing, setEditing] = useState(null); // id of the text being rewritten
  const [peek, setPeek] = useState(null); // the moment the thumbnail shows after a text is switched
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const stopRef = useRef(null);
  const videoRef = useRef(null);
  videoRef.current = video;

  useEffect(() => {
    let alive = true;
    Promise.all([import('../data/chartGameData.json'), loadGameFonts()])
      .then(([m]) => { if (alive) setEpisodes(m.default.episodes); })
      .catch(() => { if (alive) setLoadErr("Couldn't load the chart bank. Check your connection and reload."); });
    return () => { alive = false; stopRef.current?.(); };
  }, []);

  const postedIds = useMemo(() => new Set(posted.map(p => p.id)), [posted]);
  // the two kinds of chart are two lists; the game numbers run on across both
  const list = useMemo(() => (episodes ? episodes.filter(e => !!e.blind === (tab === 'blind')) : null), [episodes, tab]);
  useEffect(() => { // start on the next chart of this list that isn't posted yet
    if (!list?.length || (selId && list.some(e => e.id === selId))) return;
    setSelId((list.find(e => !postedIds.has(e.id)) || list[0]).id);
  }, [list, selId, postedIds]);
  const pickTab = id => {
    if (id === tab) return;
    const l = (episodes || []).filter(e => !!e.blind === (id === 'blind'));
    const next = l.find(e => !postedIds.has(e.id)) || l[0];
    setTab(id); if (next) setSelId(next.id);
    try { localStorage.setItem(TAB_KEY, id); } catch {}
  };

  const ep = episodes?.find(e => e.id === selId) || null;
  const postedAs = posted.find(p => p.id === selId);
  useEffect(() => { if (selId) setGameNo(String(postedAs?.n || nextGameNumber(posted))); }, [selId]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = Math.max(1, Math.min(9999, parseInt(gameNo, 10) || 1));
  const busy = phase === 'recording';
  const vidKey = ep ? `cg:${ep.id}:${n}` : null;
  const kind = ep?.blind ? 'blind' : 'famous';
  const myTexts = texts[kind];
  const textsKey = JSON.stringify(myTexts);
  const shown = useMemo(() => (ep ? textsFor(ep, myTexts) : {}), [ep, textsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const offCount = TEXTS.filter(x => shown[x.id] === false).length;
  // this chart's words: list-wide rewrites, then this chart's own
  const myWords = useMemo(() => {
    const w = {};
    if (!ep) return w;
    for (const x of TEXTS) {
      const v = x.edit === 'list' ? words[kind][x.id] : x.edit === 'chart' ? words.chart[ep.id]?.[x.id] : undefined;
      if (typeof v === 'string') w[x.id] = v;
    }
    return w;
  }, [ep, kind, words]);
  const wordsKey = JSON.stringify(myWords);
  const rewritten = Object.keys(myWords).length;
  const changed = rewritten > 0 || TEXTS.some(x => ep && shown[x.id] !== textDefault(x, !!ep.blind));
  const wordsOf = x => (typeof myWords[x.id] === 'string' ? myWords[x.id] : x.def ? x.def(ep, n) : '');
  const shownText = x => (x.def ? wordsOf(x).replace(/\n/g, ' ').replace(x.id === 'badge' ? /#\d+/ : /$^/, `#${n}`) : x.sample(ep, n));
  const setWord = (x, v) => {
    const isDef = v === x.def(ep, n);
    setWords(all => {
      const next = { ...all };
      if (x.edit === 'list') {
        const o = { ...all[kind] };
        if (isDef) delete o[x.id]; else o[x.id] = v;
        next[kind] = o; storeWords(kind, o);
      } else {
        const c = { ...all.chart }, o = { ...(c[ep.id] || {}) };
        if (isDef) delete o[x.id]; else o[x.id] = v;
        if (Object.keys(o).length) c[ep.id] = o; else delete c[ep.id];
        next.chart = c; storeWords('chart', c);
      }
      return next;
    });
    setPeek(x.at);
  };
  const an = useMemo(() => (ep ? postFor(ep, n, { nameHidden: !shown.name }) : null), [ep, n, shown.name]);
  const setText = (x, on) => {
    const def = textDefault(x, kind === 'blind');
    const next = { ...myTexts };
    if (on === def) delete next[x.id]; else next[x.id] = on;
    setTexts(all => ({ ...all, [kind]: next }));
    setPeek(x.at);
    try { localStorage.setItem(TEXT_KEY(kind), JSON.stringify(next)); } catch {}
  };
  const resetTexts = () => {
    setTexts(all => ({ ...all, [kind]: {} }));
    setWords(all => {
      const c = { ...all.chart }; delete c[ep.id];
      storeWords(kind, {}); storeWords('chart', c);
      return { ...all, [kind]: {}, chart: c };
    });
    setPeek(null); setEditing(null);
    try { localStorage.removeItem(TEXT_KEY(kind)); } catch {}
  };
  useEffect(() => { setPeek(null); setEditing(null); }, [selId]);

  // A fresh player whenever the chart, the game number or the texts change; frame 0 as the poster
  // (or the moment of the text that was just switched, so the change shows straight away).
  useEffect(() => {
    if (!ep || !canvasRef.current) return;
    stopRef.current?.();
    gameRef.current = createGame(canvasRef.current, ep, { gameNo: n, texts: myTexts, words: myWords });
    gameRef.current.draw(peek ?? 0);
  }, [ep, n, textsKey, wordsKey, peek]); // eslint-disable-line react-hooks/exhaustive-deps

  // A video made earlier for this chart + number is still there when you come back to post.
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
    const g = gameRef.current;
    if (!g || busy) return;
    let ac = null, src = null;
    try { // created inside the tap so iPhone plays the sound
      ac = prepareAudio();
      src = ac.createBufferSource(); src.buffer = soundtrackBuffer(ac, ep); src.connect(ac.destination);
    } catch { src = null; }
    g.prime();
    let stopped = false, raf = 0;
    const stop = () => {
      if (stopped) return; stopped = true;
      cancelAnimationFrame(raf);
      try { src?.stop(); } catch {}
      try { ac?.close(); } catch {}
      stopRef.current = null;
      g.draw(0);
      setPhase(videoRef.current ? 'done' : 'idle');
    };
    stopRef.current = stop;
    setPhase('preview');
    const start = performance.now() + 60;
    try { src?.start(ac.currentTime + 0.06); } catch {}
    const tick = () => {
      if (stopped) return;
      const t = (performance.now() - start) / 1000;
      if (t >= TOTAL) { stop(); return; }
      g.draw(Math.max(0, t));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  const make = async () => {
    const g = gameRef.current;
    if (!ep || !g || busy) return;
    setErr('');
    if (!canRecord()) { setErr("This browser can't record video. Use Safari on iPhone (iOS 14.3 or newer) or Chrome."); return; }
    stopRef.current?.();
    const ac = prepareAudio(); // inside the tap so iPhone records the sound
    const key = vidKey;
    setPhase('recording'); setProgress(0); setVideo(null);
    try {
      g.prime();
      const blob = await recordCanvas(canvasRef.current, (_, t) => g.draw(t), TOTAL, {
        audioCtx: ac, audioBuffer: soundtrackBuffer(ac, ep), videoBitsPerSecond: 8_000_000, onProgress: setProgress,
      });
      if (!blob.size) throw new Error('The recording came out empty. Keep this screen open while it records, then try again.');
      setVideo(blob); setPhase('done');
      saveVideo(key, blob);
    } catch (e) {
      setErr(e.message || 'Recording failed. Try again.');
      setPhase('idle');
    } finally {
      try { ac.close(); } catch {}
      g.draw(0);
    }
  };

  const markDone = () => {
    const now = markPosted(ep.id, n);
    setPosted(now);
    const next = (episodes || []).filter(e => !!e.blind === !!ep.blind).find(e => !now.some(p => p.id === e.id));
    if (next) setSelId(next.id);
  };
  const undoPosted = () => setPosted(unmarkPosted(ep.id));

  const countOf = id => {
    const l = (episodes || []).filter(e => !!e.blind === (id === 'blind'));
    return [l.filter(e => postedIds.has(e.id)).length, l.length];
  };
  const [doneCount, total] = countOf(tab);

  return (
    <div className="min-h-screen bg-dark-950 bg-grid">
      <nav className="sticky top-0 z-40 bg-dark-950/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center gap-3">
          <button onClick={() => navigate('/')} className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/60" title="Back">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 flex items-center justify-center">
            <Gamepad2 className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-lg font-black text-white leading-tight">Chart Game</p>
            <p className="text-[11px] text-white/40 leading-tight">UP or DOWN? Real charts, name hidden</p>
          </div>
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">
        <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-amber-500/10 to-orange-500/5 p-4 space-y-1.5">
          <p className="text-sm font-bold text-white">A real chart plays with the name hidden. It freezes, viewers guess UP or DOWN in the comments, then the real result, the name and a lesson appear.</p>
          <p className="text-xs text-white/60 leading-snug"><b className="text-white/80">⭐ Famous charts</b> are real market stories. <b className="text-white/80">🙈 No-clue charts</b> are real 15-min to 4-hour candles with no name and no dates, so viewers can only read the price.</p>
          <p className="text-xs text-white/50 leading-snug">Real prices from NSE, Nasdaq, NYSE, Binance, Coinbase and OANDA, plus index and oil prices via TradingView. Music is made in the app, so there are no copyright problems. Titles never give away the name. Answers are mixed, so viewers can't guess the pattern.</p>
        </div>

        {episodes && (
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-1.5" role="tablist">
            {TABS.map(x => {
              const [d, all] = countOf(x.id);
              return (
                <button key={x.id} role="tab" aria-selected={tab === x.id} onClick={() => !busy && pickTab(x.id)} disabled={busy}
                  className={`rounded-xl border px-3 py-2 text-left ${tab === x.id ? 'border-amber-500/50 bg-amber-500/15' : 'border-transparent'}`}>
                  <span className="block text-xs font-black text-white">{x.label}</span>
                  <span className="block text-[10px] text-white/45 leading-tight">{x.sub} · {d}/{all} posted</span>
                </button>
              );
            })}
          </div>
        )}

        {loadErr && <p className="text-xs text-amber-300 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />{loadErr}</p>}
        {!episodes && !loadErr && <p className="text-sm text-white/50 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Loading the chart bank…</p>}

        {ep && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <p className="text-xs font-bold text-white/70 uppercase tracking-widest flex-1">{postedAs ? 'Already posted' : "Today's chart"}</p>
              <span className="text-[11px] text-white/40">{doneCount}/{total} posted</span>
            </div>
            <div className="flex gap-3 items-start">
              <canvas ref={canvasRef} width={LW} height={LH} className="w-40 sm:w-48 rounded-xl border border-white/10 bg-black flex-shrink-0" />
              <div className="flex-1 min-w-0 space-y-2">
                <div>
                  <p className="text-base font-black text-white leading-tight">{MARKET_ICON[ep.market]} {ep.name}</p>
                  <p className="text-[11px] text-white/45">{ep.ticker} · {ep.period}</p>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <AnswerChip up={ep.answer === 'UP'} />
                  <span className="text-[11px] font-bold text-white/70">{ep.banner.move[2]}</span>
                  <span className="text-[10px] text-white/35">(only you see this)</span>
                </div>
                <label className="flex items-center gap-2 text-[11px] text-white/50">
                  Game #
                  <input value={gameNo} onChange={e => setGameNo(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))} inputMode="numeric" disabled={busy}
                    className="input-field text-base py-1 w-20 font-mono" />
                </label>
                <button onClick={preview} disabled={busy} className="btn-secondary w-full py-2 text-xs flex items-center justify-center gap-1.5">
                  {phase === 'preview' ? <><Square className="w-3.5 h-3.5" /> Stop</> : <><Play className="w-3.5 h-3.5" /> Preview <Volume2 className="w-3.5 h-3.5 opacity-60" /></>}
                </button>
                <p className="text-[10px] text-white/30 leading-snug">{Math.round(TOTAL)} s, loops smoothly (replays count as views). Text stays clear of the Shorts buttons.</p>
              </div>
            </div>

            <div className="rounded-xl border border-white/10 bg-black/20">
              <button onClick={() => setShowTexts(v => !v)} disabled={busy} aria-expanded={showTexts}
                className="w-full px-3 py-2.5 flex items-center gap-2 text-left">
                <Type className="w-4 h-4 text-amber-300 flex-shrink-0" />
                <span className="flex-1 min-w-0">
                  <span className="block text-xs font-bold text-white">Texts on screen</span>
                  <span className="block text-[10px] text-white/45">{changed ? `Your choice: ${offCount} of ${TEXTS.length} off${rewritten ? `, ${rewritten} rewritten` : ''}` : 'Recommended look · tap to choose or rewrite'} · all {kind === 'blind' ? 'no-clue' : 'famous'} charts</span>
                </span>
                <ChevronDown className={`w-4 h-4 text-white/40 transition-transform ${showTexts ? 'rotate-180' : ''}`} />
              </button>
              {showTexts && (
                <div className="px-3 pb-3 space-y-3">
                  <p className="text-[11px] text-white/50 leading-snug">Tap a line to switch it on or off. Tap ✏️ to write your own words. The picture above jumps to that moment so you can see it. Tap Preview to watch the whole video.</p>
                  {TEXT_GROUPS.map(g => (
                    <div key={g} className="space-y-1">
                      <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">{g}</p>
                      {TEXTS.filter(x => x.group === g).map(x => {
                        const on = shown[x.id], own = typeof myWords[x.id] === 'string', open = editing === x.id;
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
                                <button onClick={() => { setEditing(open ? null : x.id); setPeek(x.at); }} disabled={busy} aria-label={`Rewrite: ${shownText(x)}`}
                                  className={`px-3 border-l border-white/10 text-sm ${open ? 'bg-amber-400/15' : ''}`}>✏️</button>
                              )}
                            </div>
                            {open && x.def && (
                              <div className="mt-1 rounded-lg border border-amber-400/30 bg-amber-400/5 p-2 space-y-1.5">
                                {x.lines > 1 ? (
                                  <textarea value={wordsOf(x)} rows={x.lines} onChange={e => setWord(x, e.target.value.split('\n').slice(0, x.lines).map(l => l.slice(0, 80)).join('\n'))} disabled={busy}
                                    className="input-field text-base py-1.5 w-full leading-snug" aria-label={`Your words for: ${x.def(ep, n).replace(/\n/g, ' ')}`} />
                                ) : (
                                  <input value={wordsOf(x)} onChange={e => setWord(x, e.target.value.slice(0, 80))} disabled={busy}
                                    className="input-field text-base py-1.5 w-full" aria-label={`Your words for: ${x.def(ep, n)}`} />
                                )}
                                <p className="text-[10px] text-white/45 leading-snug">
                                  {x.lines > 1 ? `One line per row (${x.lines} rows). ` : ''}
                                  {x.id === 'badge' ? 'Keep a # number in it and it goes up by itself with each game. ' : ''}
                                  {x.edit === 'list' ? `Used on all ${kind === 'blind' ? 'no-clue' : 'famous'} charts.` : 'Only for this chart.'}
                                  {own && <> <button onClick={() => setWord(x, x.def(ep, n))} className="underline text-white/60">Use the original words</button></>}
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
              {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Recording… {Math.round(progress * 100)}%</> : <><Film className="w-4 h-4" /> {video ? 'Make the video again' : `Make Chart Game #${n}`}</>}
            </button>
            {busy && <p className="text-[11px] text-amber-300/80">Keep this screen open while it records (about {Math.round(TOTAL)} s). iPhone pauses it in the background.</p>}
            {err && <p className="text-xs text-amber-300 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />{err}</p>}
          </div>
        )}

        {ep && video && videoUrl && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
            <p className="text-xs font-bold text-white/70 uppercase tracking-widest">Your video</p>
            <video src={videoUrl} controls playsInline loop className="w-48 mx-auto rounded-xl border border-white/10 bg-black" />
          </div>
        )}

        {ep && video && an && <PostVideo blob={video} an={an} fileBase={`chart-game-${n}`} />}

        {ep && video && (
          postedAs ? (
            <div className="rounded-2xl border border-green-500/20 bg-green-500/5 p-3 flex items-center gap-2">
              <Check className="w-4 h-4 text-green-400" />
              <p className="text-xs text-white/70 flex-1">Posted as Game #{postedAs.n}.</p>
              <button onClick={undoPosted} className="text-[11px] text-white/40 underline flex items-center gap-1"><RotateCcw className="w-3 h-3" /> Not posted yet</button>
            </div>
          ) : (
            <button onClick={markDone} className="w-full py-3 rounded-2xl border border-green-500/40 bg-green-500/15 text-sm font-bold text-green-200 flex items-center justify-center gap-2">
              <Check className="w-4 h-4" /> I posted it. Next chart
            </button>
          )
        )}

        {list && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2.5">
            <p className="text-xs font-bold text-white/70 uppercase tracking-widest">{tab === 'blind' ? 'No-clue charts' : 'Famous charts'}</p>
            <p className="text-[11px] text-white/40 leading-snug">Post them in this order: the answers are mixed on purpose. Tap any chart to make it. Game numbers carry on across both lists.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {list.map((e, i) => {
                const p = posted.find(x => x.id === e.id);
                return (
                  <button key={e.id} onClick={() => !busy && setSelId(e.id)} disabled={busy}
                    className={`text-left rounded-xl border px-3 py-2 flex items-center gap-2 ${e.id === selId ? 'border-amber-500/50 bg-amber-500/10' : 'border-white/10 bg-black/20'}`}>
                    <span className="text-[11px] font-mono text-white/35 w-5">{i + 1}</span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-xs font-bold text-white truncate">{MARKET_ICON[e.market]} {e.name}</span>
                      <span className="block text-[10px] text-white/35 truncate">{e.period}</span>
                    </span>
                    {p ? <span className="text-[10px] font-bold text-green-300 flex items-center gap-0.5"><Check className="w-3 h-3" />#{p.n}</span> : <AnswerChip up={e.answer === 'UP'} />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <p className="text-[10px] text-white/30 leading-snug">Every video says it shows real past prices for education only, and the description adds "Educational only. Not investment advice."</p>
      </div>
    </div>
  );
}
