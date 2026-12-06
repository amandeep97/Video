import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, CandlestickChart, Loader2, Film, Download, Share2, Check, Copy, AlertCircle,
  Youtube, Instagram, Music, Sparkles, ChevronDown, Image as ImageIcon, Play, ShieldCheck,
  Rocket, History, X, Settings2, DownloadCloud,
} from 'lucide-react';
import {
  GROUPS, groupInfo, groupOf, instrumentsIn, formatsFor, instrumentFor, computeLevels, cprType, parseCandle, parsePastedCandle, parseNum,
  defaultDates, suggestFormat, nextSession, weekStart, addDays, dayLabel, weekLabel, entryId, saveEntry, getHistory, historyFor, levelsMadeFor,
  previousClose, typicalRangePct, checkLevels, trackStats, fmtPrice, deleteEntry, maxJump, istTimeOf,
  fetchCryptoCandle, binanceSymbol,
} from '../services/levels.js';
import { buildAnalysis, freshHooks, scoreLines, DISCLAIMERS } from '../services/marketScript.js';
import { buildScene, drawMarketFrame, drawMarketCard } from '../services/marketCard.js';
import { W, H, recordCanvas, prepareAudio, canRecord } from '../services/aiVideo.js';
import { saveVideo, loadVideo } from '../services/videoStore.js';
import { hasValidKey } from '../services/api.js';

const DRAFT = 'mkt_draft';
const ls = k => { try { return localStorage.getItem(k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const loadDraft = () => { try { return JSON.parse(ls(DRAFT) || 'null'); } catch { return null; } };
const FRESH_MS = 6 * 3600 * 1000; // after this, start a new analysis instead of restoring the last one
const EMPTY = { o: '', h: '', l: '', c: '', prev: '', gift: '', giftSign: '+' };
const lsDel = k => { try { localStorage.removeItem(k); } catch {} };
const GROUP_IDS = GROUPS.map(g => g.id);
// India keeps its original keys; each other market has its own.
const styleKey = g => (g === 'IN' ? 'mkt_style' : `mkt_style_${g}`);
const discKey = g => (g === 'IN' ? 'mkt_disclaimer' : `mkt_disclaimer_${g}`);
const fileSafe = s => String(s).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'levels';
const NIFTY_EX = ['25677.65', '25802.65', '25457.15', '25698.90'];
const CUSTOM_LABEL = { IN: 'Other…', US: 'Other…', FX: 'Other pair…', CRYPTO: 'Other coin…' };
const CUSTOM_HINT = { IN: 'Name, e.g. RELIANCE', US: 'Name, e.g. AAPL or RUSSELL 2000', FX: 'Pair, e.g. AUD/USD or SILVER', CRYPTO: 'Coin, e.g. XRP or BNB' };
const CUSTOM_ERR = { IN: 'Type the stock or index name first.', US: 'Type the stock or index name first.', FX: 'Type the pair name first.', CRYPTO: 'Type the coin name first.' };

function useCopy() {
  const [copied, setCopied] = useState('');
  const copy = (text, label) => {
    navigator.clipboard?.writeText(text).then(() => { setCopied(label); setTimeout(() => setCopied(''), 1800); }).catch(() => {});
  };
  return [copied, copy];
}

function CopyRow({ label, text, copied, copy, id }) {
  return (
    <button onClick={() => copy(text, id)}
      className="flex-1 py-2 rounded-xl text-xs font-semibold bg-white/5 border border-white/10 text-white/70 flex items-center justify-center gap-1.5">
      {copied === id ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />} {label}
    </button>
  );
}

function Chip({ on, onClick, children }) {
  return (
    <button onClick={onClick}
      className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${on ? 'bg-emerald-500/20 border-emerald-500/50 text-white' : 'bg-white/5 border-white/10 text-white/50'}`}>
      {children}
    </button>
  );
}

function NumField({ label, value, onChange, onPaste, placeholder }) {
  return (
    <label className="block">
      <span className="text-[11px] font-bold uppercase tracking-wider text-white/40">{label}</span>
      <input value={value} onChange={e => onChange(e.target.value)} onPaste={onPaste} inputMode="decimal"
        placeholder={placeholder} className="input-field text-base py-2.5 mt-1 font-mono" />
    </label>
  );
}

// ── posting ─────────────────────────────────────────────────────────────────
function PostVideo({ blob, an, fileBase }) {
  const [platform, setPlatform] = useState('youtube');
  const [titleIdx, setTitleIdx] = useState(0);
  const [copied, copy] = useCopy();
  const [err, setErr] = useState('');
  const url = useMemo(() => URL.createObjectURL(blob), [blob]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const fileName = `${fileBase}.${ext}`;
  const title = an.titles[titleIdx];

  const share = async () => {
    setErr('');
    const file = new File([blob], fileName, { type: blob.type });
    copy(platform === 'youtube' ? title : an.igCaption, platform === 'youtube' ? 'title' : 'caption');
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); }
      catch (e) { if (e.name !== 'AbortError') setErr('Sharing failed — use Download instead.'); }
    } else {
      setErr("This browser can't share files directly — tap Download, then upload it from your gallery.");
    }
  };

  return (
    <div className="rounded-2xl border border-green-500/20 bg-green-500/5 p-4 space-y-3">
      <p className="text-xs font-bold text-green-300 uppercase tracking-widest flex items-center gap-1.5"><Share2 className="w-3.5 h-3.5" /> Post it</p>
      <div className="flex gap-1.5">
        {[{ id: 'youtube', label: 'YouTube Shorts', icon: Youtube }, { id: 'instagram', label: 'Instagram Reels', icon: Instagram }].map(p => (
          <button key={p.id} onClick={() => setPlatform(p.id)}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 ${platform === p.id ? 'bg-brand-500/20 border-brand-500/50 text-white' : 'bg-white/5 border-white/10 text-white/50'}`}>
            <p.icon className="w-3.5 h-3.5" /> {p.label}
          </button>
        ))}
      </div>
      {platform === 'youtube' ? (
        <div className="space-y-1.5">
          <p className="text-xs text-white/40">Pick a title</p>
          {an.titles.map((t, i) => (
            <button key={i} onClick={() => setTitleIdx(i)}
              className={`w-full text-left text-xs p-2.5 rounded-xl border ${titleIdx === i ? 'border-brand-500/50 bg-brand-500/10 text-white' : 'border-white/10 bg-black/20 text-white/60'}`}>{t}</button>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 bg-black/20 p-2.5 text-xs text-white/70 whitespace-pre-wrap max-h-40 overflow-y-auto">{an.igCaption}</div>
      )}
      <button onClick={share} className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2">
        <Share2 className="w-4 h-4" /> Share video {platform === 'youtube' ? '+ copy title' : '+ copy caption'}
      </button>
      <p className="text-[11px] text-white/40 leading-snug">
        Pick <b className="text-white/60">{platform === 'youtube' ? 'YouTube' : 'Instagram'}</b> in the share sheet and paste — the {platform === 'youtube' ? 'title' : 'caption'} is already copied.
        {platform === 'youtube' && ' Then come back for the description and the pinned comment.'}
      </p>
      <div className="flex gap-2">
        {platform === 'youtube' && <CopyRow label="Description" text={an.description} copied={copied} copy={copy} id="desc" />}
        <CopyRow label="Pinned comment" text={an.pinned} copied={copied} copy={copy} id="pin" />
        <a href={url} download={fileName}
          className="flex-1 py-2 rounded-xl text-xs font-semibold bg-white/5 border border-white/10 text-white/70 flex items-center justify-center gap-1.5">
          <Download className="w-3.5 h-3.5" /> Download
        </a>
      </div>
      {copied === 'title' && <p className="text-xs text-green-300 flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Title copied</p>}
      {copied === 'caption' && <p className="text-xs text-green-300 flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Caption copied</p>}
      {err && <p className="text-xs text-amber-300 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />{err}</p>}
      {ext === 'webm' && <p className="text-[11px] text-white/35">This browser made a .webm file — YouTube takes it; for Instagram, make it on iPhone Safari (MP4).</p>}
    </div>
  );
}

// ── page ────────────────────────────────────────────────────────────────────
export default function Market() {
  const navigate = useNavigate();
  const saved = useRef(loadDraft()).current;
  // Restore the work in progress only if it's recent; otherwise start fresh
  // (but remember which index you post).
  const draft = saved && Date.now() - (saved.at || 0) < FRESH_MS ? saved : null;
  // Market, symbol and language are remembered; the candle only while fresh.
  const init = useRef(null);
  if (!init.current) {
    const g = GROUP_IDS.includes(saved?.group) ? saved.group : groupOf(saved?.instId) || 'IN';
    const id = saved?.instId === 'CUSTOM' || groupOf(saved?.instId) === g ? saved.instId : instrumentsIn(g)[0].id;
    const fm = formatsFor(g).some(f => f.id === draft?.format) ? draft.format : suggestFormat(g);
    const d = fm === draft?.format && draft?.dates ? draft.dates : defaultDates(fm, g);
    init.current = { g, id, fm, dates: { candle: d.candle, forDate: d.forDate } };
  }

  const [group, setGroup] = useState(init.current.g);
  const [format, setFormat] = useState(init.current.fm);
  const [instId, setInstId] = useState(init.current.id);
  const [customNames, setCustomNames] = useState(() => saved?.customNames || { IN: saved?.customName || '' });
  const customName = customNames[group] || '';
  const setCustomName = v => setCustomNames(m => ({ ...m, [group]: v }));
  const [dates, setDates] = useState(init.current.dates);
  const [fields, setFields] = useState(() => ({ ...EMPTY, ...(draft?.fields || {}) }));
  // Language and disclaimer are per market: global markets start in English.
  const [styles, setStyles] = useState(() => Object.fromEntries(GROUP_IDS.map(g => [g, ls(styleKey(g)) || (g === 'IN' ? 'mix' : 'en')])));
  const style = styles[group];
  const setStyle = v => setStyles(m => ({ ...m, [group]: v }));
  const [handle, setHandle] = useState(() => ls('mkt_handle') || '');
  const [disclaimers, setDisclaimers] = useState(() => Object.fromEntries(GROUP_IDS.map(g => [g, ls(discKey(g)) || DISCLAIMERS[g]])));
  const disclaimer = disclaimers[group];
  const setDisclaimer = v => setDisclaimers(m => ({ ...m, [group]: v }));
  const [showSetup, setShowSetup] = useState(() => !ls('mkt_handle'));
  const [made, setMade] = useState(null);
  const [linesText, setLinesText] = useState('');
  const [err, setErr] = useState('');
  const [histV, setHistV] = useState(0);

  const [hooks, setHooks] = useState(null);
  const [hookBusy, setHookBusy] = useState(false);
  const [hookErr, setHookErr] = useState('');
  const [fetching, setFetching] = useState(false);
  const [fetchNote, setFetchNote] = useState('');

  const [song, setSong] = useState(null);
  const [songStart, setSongStart] = useState('0');
  const [phase, setPhase] = useState('idle'); // idle | preview | recording | done
  const [progress, setProgress] = useState(0);
  const [video, setVideo] = useState(null);
  const [vErr, setVErr] = useState('');
  const [cardBlob, setCardBlob] = useState(null);
  const [copied, copy] = useCopy();
  const [openGuide, setOpenGuide] = useState(false);
  const [openGrow, setOpenGrow] = useState(false);

  const canvasRef = useRef(null);
  const resultsRef = useRef(null);
  const stopPreview = useRef(false);

  const inst = useMemo(() => instrumentFor(instId, customName, group), [instId, customName, group]);
  const formats = useMemo(() => formatsFor(group), [group]);
  const fmtDef = formats.find(f => f.id === format) || formats[0];
  const tf = fmtDef.tf;
  const candleKey = entryId(inst.key, tf, dates.candle);
  const autoPrev = useMemo(() => previousClose(inst.key, tf, dates.candle), [inst.key, tf, dates.candle, histV]);
  const IN = group === 'IN';

  // Settings persist.
  useEffect(() => { for (const g of GROUP_IDS) lsSet(styleKey(g), styles[g]); }, [styles]);
  useEffect(() => { lsSet('mkt_handle', handle); }, [handle]);
  useEffect(() => {
    for (const g of GROUP_IDS) (disclaimers[g] && disclaimers[g] !== DISCLAIMERS[g] ? lsSet(discKey(g), disclaimers[g]) : lsDel(discKey(g)));
  }, [disclaimers]);
  // Each market remembers the symbol you last posted.
  const lastInst = useRef(null);
  if (!lastInst.current) { try { lastInst.current = JSON.parse(ls('mkt_lastinst') || '{}') || {}; } catch { lastInst.current = {}; } }
  useEffect(() => {
    lastInst.current = { ...lastInst.current, [group]: instId };
    lsSet('mkt_lastinst', JSON.stringify(lastInst.current));
  }, [group, instId]);

  // A different candle (instrument, timeframe or date): fill it from history or clear it.
  const lastKey = useRef(candleKey);
  useEffect(() => {
    if (lastKey.current === candleKey) return;
    lastKey.current = candleKey;
    const e = getHistory().find(x => x.id === candleKey);
    setFields(f => ({
      ...f,
      ...(e ? { o: String(e.candle.o), h: String(e.candle.h), l: String(e.candle.l), c: String(e.candle.c) } : { o: '', h: '', l: '', c: '' }),
      prev: '',
    }));
    setMade(null);
    setFetchNote('');
    setErr(''); // an error about the old candle no longer applies
  }, [candleKey]);

  const invalidate = () => { setMade(null); setVideo(null); setPhase('idle'); setHooks(null); };
  const setField = (k, v) => { setFields(f => ({ ...f, [k]: v })); setFetchNote(''); invalidate(); };

  // Crypto: pull the real candle (and the one before, for the % change) from Binance.
  const fillFromBinance = async () => {
    setErr(''); setFetchNote('');
    if (instId === 'CUSTOM' && !customName.trim()) { setErr(CUSTOM_ERR.CRYPTO); return; }
    const key = candleKey;
    const when = tf === 'W' ? `the ${weekLabel(dates.candle, 'CRYPTO')} week` : dayLabel(dates.candle);
    setFetching(true);
    const r = await fetchCryptoCandle(inst, tf, dates.candle);
    setFetching(false);
    if (lastKey.current !== key) return; // a different coin or date was picked meanwhile
    if (r.error === 'open') {
      setErr(tf === 'W'
        ? "That week's candle hasn't closed yet. Weekly crypto candles close Monday 5:30 AM IST, so pick an earlier week."
        : `The ${when} candle hasn't closed yet. Daily crypto candles close at 5:30 AM IST, so pick an earlier day.`);
    } else if (r.error === 'symbol') {
      setErr(`Binance has no ${r.symbol || 'such'} pair. Check the coin name, or type the numbers from TradingView.`);
    } else if (r.error === 'missing') {
      setErr(`Binance has no ${r.symbol} candle for ${when}. The coin may not have been listed yet.`);
    } else if (r.error) {
      setErr("Couldn't reach Binance from this phone right now. Type the four numbers from TradingView instead.");
    } else {
      setFields(f => ({ ...f, ...r.candle, prev: r.prev || f.prev || '' }));
      invalidate();
      setFetchNote(`✓ Real ${r.symbol} ${tf === 'W' ? 'weekly' : 'daily'} candle for ${when}, straight from Binance (the same numbers TradingView shows). Now tap Make the analysis.`);
    }
  };
  const pickFormat = id => {
    setFormat(id);
    const d = defaultDates(id, group);
    setDates({ candle: d.candle, forDate: d.forDate });
    invalidate();
  };
  // A different market runs on a different clock: fresh dates and the format that fits now.
  const pickGroup = g => {
    if (g === group || phase === 'recording') return;
    const remembered = lastInst.current[g];
    const id = remembered === 'CUSTOM' || groupOf(remembered) === g ? remembered : instrumentsIn(g)[0].id;
    const fm = suggestFormat(g);
    const d = defaultDates(fm, g);
    setGroup(g); setInstId(id); setFormat(fm);
    setDates({ candle: d.candle, forDate: d.forDate });
    setErr('');
    invalidate();
  };
  // Changing the candle moves "levels for" to the next session too.
  const pickCandleDate = v => {
    const candle = tf === 'W' ? weekStart(v) : v;
    setDates({ candle, forDate: tf === 'W' ? addDays(candle, 7) : nextSession(candle, group) });
  };
  const onPaste = e => {
    const got = parsePastedCandle(e.clipboardData?.getData('text'));
    if (got) { e.preventDefault(); setFields(f => ({ ...f, ...got })); invalidate(); }
  };

  // ── make the analysis ──
  const compute = (opts = {}) => {
    if (['o', 'h', 'l', 'c'].every(k => !String(fields[k] ?? '').trim())) {
      return { error: group === 'CRYPTO'
        ? 'The four boxes are empty: the grey numbers are only examples. Tap the Binance button above the boxes, or type the numbers from TradingView.'
        : 'The four boxes are empty: the grey numbers are only examples. Type the real candle from TradingView, or paste all four numbers into one box.' };
    }
    const parsed = parseCandle(fields);
    if (parsed.error) return { error: parsed.error };
    if (instId === 'CUSTOM' && !customName.trim()) return { error: CUSTOM_ERR[group] };
    const candle = parsed.candle;
    const fp = v => fmtPrice(v, candle.c, inst);
    // A slipped decimal point (10827 for EUR/USD 1.0827) is the classic typo.
    if (!opts.quiet && inst.ex && (candle.c / inst.ex[3] > 20 || candle.c / inst.ex[3] < 0.05)) {
      return { error: `${inst.name} trades around ${fmtPrice(inst.ex[3], inst.ex[3], inst)}, but the close you typed is ${fp(candle.c)} — check the decimal point.` };
    }
    const typedPrev = parseNum(fields.prev);
    const prevClose = typedPrev > 0 ? typedPrev : autoPrev;
    if (!opts.quiet && prevClose && Math.abs(candle.c / prevClose - 1) > maxJump(inst, tf)) {
      return { error: `Close ${fp(candle.c)} is ${(Math.abs(candle.c / prevClose - 1) * 100).toFixed(1)}% away from the previous close ${fp(prevClose)} — check for a typo, or clear the previous close.` };
    }
    const giftNum = parseNum(fields.gift);
    const gift = format === 'P' && Number.isFinite(giftNum) ? (fields.giftSign === '−' ? -giftNum : giftNum) : null;
    const lv = computeLevels(candle);
    const typical = inst.id === 'CUSTOM' ? (typicalRangePct(inst.key, tf) || ((candle.h - candle.l) / candle.c) * 100) : null;
    const type = cprType(lv.width, inst.id, tf, typical, inst.group);
    const madeFor = levelsMadeFor(inst.key, tf, dates.candle);
    const check = madeFor ? checkLevels(madeFor, candle) : null;
    const id = candleKey;
    return { input: { inst, format, tf, candleDate: dates.candle, forDate: dates.forDate, candle, prevClose: prevClose || null, gift, lv, type, check, id } };
  };

  const make = () => {
    setErr('');
    const r = compute();
    if (r.error) { setErr(r.error); return; }
    const { input } = r;
    saveEntry({
      id: input.id, instKey: inst.key, name: inst.name, tf, candleDate: input.candleDate, forDate: input.forDate,
      candle: input.candle, prevClose: input.prevClose, lv: input.lv, type: input.type, check: input.check, at: Date.now(),
    });
    setHistV(v => v + 1);
    const an = buildAnalysis({ ...input, style, disclaimer });
    setMade(input);
    setLinesText(an.lines.join('\n'));
    setVideo(null); setPhase('idle'); setHooks(null);
    setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const an = useMemo(() => (made ? buildAnalysis({ ...made, style, disclaimer }) : null), [made, style, disclaimer]);

  // Style switch rewrites the lines.
  const lastStyle = useRef(style);
  useEffect(() => {
    if (lastStyle.current === style) return;
    lastStyle.current = style;
    if (an) { setLinesText(an.lines.join('\n')); setVideo(null); setPhase('idle'); }
  }, [style, an]);

  // Restore the last session after a reload (iOS drops tabs in the background).
  useEffect(() => {
    if (!draft?.made) return;
    const r = compute({ quiet: true });
    if (r.error) return;
    setMade(r.input);
    if (draft.linesText) setLinesText(draft.linesText);
    loadVideo(`mkt:${r.input.id}`).then(b => { if (b && draft.videoFor === r.input.id) { setVideo(b); setPhase('done'); } });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    lsSet(DRAFT, JSON.stringify({ at: Date.now(), group, format, instId, customNames, dates, fields, made: !!made, linesText, videoFor: video && made ? made.id : null }));
  }, [group, format, instId, customNames, dates, fields, made, linesText, video]);

  const lines = useMemo(() => linesText.split('\n').map(s => s.trim()).filter(Boolean), [linesText]);

  const scene = useMemo(() => {
    if (!made || !an || !lines.length) return null;
    const marker = made.format === 'P' && an.io != null
      ? { label: 'Indicated open', v: an.io }
      : { label: made.tf === 'W' ? 'Week close' : 'Close', v: made.candle.c };
    return buildScene({
      inst: made.inst, format: made.format, type: made.type, lv: made.lv, candle: made.candle, lines,
      handle: handle.trim(), disclaimer, marker, cardDate: an.cardDate, srcLabel: an.srcLabel, tag: an.cardTag,
    });
  }, [made, an, lines, handle, disclaimer]);

  // Still card on the preview canvas + a PNG ready to share.
  useEffect(() => {
    setCardBlob(null); // never share a card from the previous analysis
    if (!scene || phase === 'recording' || phase === 'preview') return;
    const c = canvasRef.current;
    if (c) drawMarketCard(c.getContext('2d'), scene);
    const t = setTimeout(() => {
      const off = document.createElement('canvas');
      off.width = W; off.height = H;
      drawMarketCard(off.getContext('2d'), scene);
      off.toBlob(b => setCardBlob(b), 'image/png');
    }, 350);
    return () => clearTimeout(t);
  }, [scene, phase]);

  const preview = () => {
    if (!scene) return;
    if (phase === 'preview') { stopPreview.current = true; return; }
    stopPreview.current = false;
    setPhase('preview');
    const ctx = canvasRef.current.getContext('2d');
    const t0 = performance.now();
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      if (stopPreview.current || t >= scene.total) { setPhase(video ? 'done' : 'idle'); return; }
      drawMarketFrame(ctx, t, scene);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const makeVideo = async () => {
    if (!scene) return;
    setVErr('');
    if (!canRecord()) { setVErr("This browser can't record video. Use Safari on iPhone (iOS 14.3 or newer) or Chrome."); return; }
    stopPreview.current = true;
    const audioCtx = song ? prepareAudio() : null; // created inside the tap so iOS allows sound
    setPhase('recording'); setProgress(0); setVideo(null);
    try {
      const blob = await recordCanvas(canvasRef.current, (ctx, t) => drawMarketFrame(ctx, t, scene), scene.total, {
        audioCtx, songFile: song, songStart: Math.max(0, parseNum(songStart) || 0), onProgress: setProgress,
      });
      if (!blob.size) throw new Error('The recording came out empty — keep this screen open while it records, then try again.');
      setVideo(blob);
      setPhase('done');
      saveVideo(`mkt:${made.id}`, blob);
    } catch (e) {
      setVErr(e.message || 'Recording failed — try again.');
      setPhase('idle');
    } finally {
      try { audioCtx?.close(); } catch {}
    }
  };

  const shareCard = async () => {
    if (!cardBlob) return;
    const file = new File([cardBlob], `${fileSafe(made.inst.short)}-${made.forDate}-levels.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); } catch {}
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(cardBlob); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
  };

  const getHooks = async () => {
    setHookErr(''); setHookBusy(true);
    try {
      const r = await freshHooks(an, style);
      setHooks(r);
      if (!r.hooks.length) setHookErr('Every AI hook failed the safety check (wrong numbers or advice words) — tap again.');
    } catch (e) { setHookErr(e.message || 'AI failed — tap again.'); }
    setHookBusy(false);
  };
  const applyHook = h => {
    const rest = linesText.split('\n').slice(1);
    setLinesText([h, ...rest].join('\n'));
    setVideo(null); setPhase('idle');
  };

  // ── track record ──
  const hist = useMemo(() => historyFor(inst.key, tf), [inst.key, tf, histV]);
  const stats = useMemo(() => trackStats(inst.key, tf), [inst.key, tf, histV]);
  const resultFor = e => hist.find(x => x.candleDate === e.forDate && x.check);

  const dateLabelFor = s => (tf === 'W' ? `wk ${weekLabel(s, group)}` : dayLabel(s));
  const busy = phase === 'recording';
  const binSym = group === 'CRYPTO' && (instId !== 'CUSTOM' || customName.trim()) ? binanceSymbol(inst) : null;
  const ex = inst.ex ? inst.ex.map(String) : NIFTY_EX;
  const candleHelp = group === 'US'
    ? (instId === 'CUSTOM'
      ? 'Use the regular-session daily candle (9:30 AM–4 PM New York), not extended hours.'
      : 'Use the cash index (SPX, NDX, DJI), not futures: its daily candle is the regular 9:30 AM–4 PM New York session.')
    : group === 'FX'
      ? `Forex days end at 5 PM New York (${istTimeOf('America/New_York', 17 * 60)} IST). OANDA is the standard feed on TradingView; other brokers' candles can differ by a few pips.`
      : group === 'CRYPTO'
        ? 'Crypto days end at 00:00 UTC (5:30 AM IST). Use the Binance spot chart (e.g. BTCUSDT) so viewers can check the same levels.'
        : null;

  return (
    <div className="min-h-screen bg-dark-950 bg-grid pb-16">
      <nav className="sticky top-0 z-40 bg-dark-950/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center gap-3">
          <button onClick={() => navigate('/')} className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/60">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center">
            <CandlestickChart className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-base font-black text-white leading-tight">Market Analysis</p>
            <p className="text-[11px] text-white/40 leading-tight">Faceless trading Shorts · real levels · no voice</p>
          </div>
          <button onClick={() => setShowSetup(s => !s)} title="Channel setup"
            className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/60">
            <Settings2 className="w-4 h-4" />
          </button>
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">
        {showSetup && (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
            <p className="text-xs font-bold text-white/70 uppercase tracking-widest">Channel setup</p>
            <input value={handle} onChange={e => setHandle(e.target.value)} placeholder="@yourtradingchannel (shown on every video)"
              className="input-field text-base py-2.5" />
            <div>
              <p className="text-[11px] text-white/40 mb-1.5">Language on screen · {groupInfo(group).label}</p>
              <div className="flex gap-1.5">
                <Chip on={style === 'mix'} onClick={() => setStyle('mix')}>English + little Hindi</Chip>
                <Chip on={style === 'en'} onClick={() => setStyle('en')}>Only English</Chip>
              </div>
            </div>
            <div>
              <p className="text-[11px] text-white/40 mb-1.5">Disclaimer for {groupInfo(group).label} (printed on every video and description)</p>
              <textarea value={disclaimer} onChange={e => setDisclaimer(e.target.value)} rows={3} className="input-field text-sm" />
              {disclaimer !== DISCLAIMERS[group] && (
                <button onClick={() => setDisclaimer(DISCLAIMERS[group])} className="text-[11px] text-white/40 underline mt-1">Use the recommended text</button>
              )}
            </div>
            <button onClick={() => setShowSetup(false)} className="btn-secondary w-full py-2 text-xs">Done</button>
          </div>
        )}

        {/* 1. what */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
          <p className="text-xs font-bold text-emerald-300 uppercase tracking-widest">1 · What are we posting?</p>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-black/30 border border-white/10">
            {GROUPS.map(g => (
              <button key={g.id} onClick={() => pickGroup(g.id)} disabled={busy}
                className={`py-2 px-1 rounded-xl text-[11px] font-bold leading-tight transition-all ${group === g.id ? 'bg-emerald-500/25 text-white border border-emerald-500/40' : 'text-white/45 border border-transparent'}`}>
                {g.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {instrumentsIn(group).map(i => (
              <Chip key={i.id} on={instId === i.id} onClick={() => { setInstId(i.id); invalidate(); }}>{i.name}</Chip>
            ))}
            <Chip on={instId === 'CUSTOM'} onClick={() => { setInstId('CUSTOM'); invalidate(); }}>{CUSTOM_LABEL[group]}</Chip>
          </div>
          {instId === 'CUSTOM' && (
            <input value={customName} onChange={e => { setCustomName(e.target.value); invalidate(); }} placeholder={CUSTOM_HINT[group]}
              className="input-field text-base py-2.5" />
          )}
          <div className="flex flex-wrap gap-1.5">
            {formats.map(f => <Chip key={f.id} on={format === f.id} onClick={() => pickFormat(f.id)}>{f.label}</Chip>)}
          </div>
          <p className="text-[11px] text-white/40 -mt-1">⏰ {fmtDef.when}</p>
          {!IN && style === 'mix' && (
            <p className="text-[11px] text-sky-300/80 leading-snug">
              Global markets get global viewers, and they don't read Hindi.{' '}
              <button onClick={() => setStyle('en')} className="underline font-semibold">Use Only English for {groupInfo(group).label}</button>
            </p>
          )}
        </div>

        {/* 2. candle */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
          <p className="text-xs font-bold text-emerald-300 uppercase tracking-widest">2 · Type the {tf === 'W' ? 'weekly' : 'daily'} candle</p>
          <p className="text-[11px] text-white/45 leading-snug">
            TradingView app → {(IN ? inst.name : inst.tv || inst.name) || 'your symbol'} → chart set to <b className="text-white/70">{tf === 'W' ? '1W' : '1D'}</b> → press and hold the {format === 'P' ? "previous session's" : tf === 'W' ? 'last finished weekly' : IN ? "day's" : 'last finished daily'} candle → copy the O, H, L, C numbers at the top. Pasting all four into any box works too.
          </p>
          {candleHelp && <p className="text-[11px] text-white/35 leading-snug -mt-1">{candleHelp}</p>}
          <div className="grid grid-cols-2 gap-2">
            <label className="block min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-white/40">{tf === 'W' ? 'Week starting' : 'Candle date'}</span>
              <input type="date" value={dates.candle} onChange={e => { if (e.target.value) { pickCandleDate(e.target.value); invalidate(); } }}
                className="input-field text-base py-2 mt-1" />
            </label>
            <label className="block min-w-0">
              <span className="text-[11px] font-bold uppercase tracking-wider text-white/40">Levels for</span>
              <input type="date" value={dates.forDate} onChange={e => { if (e.target.value) { setDates(d => ({ ...d, forDate: e.target.value })); invalidate(); } }}
                className="input-field text-base py-2 mt-1" />
            </label>
          </div>
          {group === 'CRYPTO' && (
            <div className="space-y-1">
              <button onClick={fillFromBinance} disabled={fetching || busy}
                className="w-full py-2.5 rounded-xl text-xs font-bold border border-amber-400/40 bg-amber-400/10 text-amber-200 flex items-center justify-center gap-1.5">
                {fetching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <DownloadCloud className="w-3.5 h-3.5" />}
                Fill the real {tf === 'W' ? 'weekly' : 'daily'} candle from Binance{binSym ? ` (${binSym})` : ''}
              </button>
              {fetchNote && <p className="text-[11px] text-emerald-300/90 leading-snug">{fetchNote}</p>}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <NumField label="Open" value={fields.o} onChange={v => setField('o', v)} onPaste={onPaste} placeholder={`e.g. ${ex[0]}`} />
            <NumField label="High" value={fields.h} onChange={v => setField('h', v)} onPaste={onPaste} placeholder={`e.g. ${ex[1]}`} />
            <NumField label="Low" value={fields.l} onChange={v => setField('l', v)} onPaste={onPaste} placeholder={`e.g. ${ex[2]}`} />
            <NumField label="Close" value={fields.c} onChange={v => setField('c', v)} onPaste={onPaste} placeholder={`e.g. ${ex[3]}`} />
          </div>
          <NumField label={`Previous ${tf === 'W' ? 'week' : 'day'} close (optional, for the % change)`} value={fields.prev}
            onChange={v => setField('prev', v)} placeholder={autoPrev ? `auto: ${autoPrev}` : inst.ex ? `e.g. ${inst.ex[0]}` : 'e.g. 25648.50'} />
          {format === 'P' && (
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-white/40">
                {inst.id === 'NIFTY' ? 'GIFT Nifty change now (points, optional)' : group === 'US' ? 'Futures change now (points, optional)' : 'Expected move at open (points, optional)'}
              </span>
              <div className="flex gap-2 mt-1">
                <button onClick={() => setField('giftSign', fields.giftSign === '−' ? '+' : '−')}
                  className={`w-14 rounded-2xl border text-lg font-black ${fields.giftSign === '−' ? 'border-red-500/40 bg-red-500/15 text-red-300' : 'border-green-500/40 bg-green-500/15 text-green-300'}`}>
                  {fields.giftSign}
                </button>
                <input value={fields.gift} onChange={e => setField('gift', e.target.value)} inputMode="decimal" placeholder={group === 'US' ? '18' : '45'}
                  className="input-field text-base py-2.5 font-mono flex-1" />
              </div>
              <p className="text-[11px] text-white/35 mt-1">
                {group === 'US'
                  ? 'From any market app: ES futures for the S&P 500, NQ for the Nasdaq, YM for the Dow, e.g. “ES +18”. Tap the sign to switch to minus.'
                  : 'From any market app, e.g. “GIFT Nifty +45”. Tap the sign to switch to minus.'}
              </p>
            </div>
          )}
          {err && <p className="text-xs text-amber-300 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />{err}</p>}
          <button onClick={make} disabled={busy} className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2">
            <CandlestickChart className="w-4 h-4" /> Make the analysis
          </button>
        </div>

        {/* 3. result */}
        {made && an && (
          <div ref={resultsRef} className="space-y-4 scroll-mt-20">
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-2">
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-emerald-300 uppercase tracking-widest flex-1">3 · Levels for {made.tf === 'W' ? `week ${weekLabel(made.forDate, made.inst.group)}` : dayLabel(made.forDate)}</p>
                <span className="text-[10px] font-bold px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 uppercase">{made.type} CPR</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center">
                {[['R2', made.lv.r2, 'text-rose-300'], ['R1', made.lv.r1, 'text-rose-300'], ['H4', made.lv.h4, 'text-violet-300'],
                  ['CPR top', made.lv.top, 'text-amber-300'], ['Pivot', made.lv.p, 'text-white'], ['CPR bottom', made.lv.bot, 'text-amber-300'],
                  ['S1', made.lv.s1, 'text-emerald-300'], ['S2', made.lv.s2, 'text-emerald-300'], ['L4', made.lv.l4, 'text-violet-300']].map(([k, v, c]) => (
                  <div key={k} className="rounded-xl bg-black/25 border border-white/5 py-1.5">
                    <p className="text-[10px] text-white/40 font-semibold">{k}</p>
                    <p className={`text-sm font-black font-mono ${c}`}>{fmtPrice(v, made.candle.c, made.inst)}</p>
                  </div>
                ))}
              </div>
              {an.checks.length > 0 && (
                <div className="rounded-xl bg-black/25 border border-white/5 p-2.5 text-xs text-white/70 space-y-0.5">
                  {an.checks.map((c, i) => <p key={i}>{c}</p>)}
                </div>
              )}
              <div className="flex gap-2">
                <CopyRow label="Copy levels" text={an.levelsText} copied={copied} copy={copy} id="levels" />
                <CopyRow label="Pinned comment" text={an.pinned} copied={copied} copy={copy} id="pin2" />
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2">
              <div className="flex items-center gap-2">
                <p className="text-xs font-bold text-white/70 uppercase tracking-widest flex-1">On-screen lines</p>
                <button onClick={() => { setLinesText(an.lines.join('\n')); setVideo(null); }} className="text-[11px] text-white/40 underline">Reset</button>
              </div>
              <textarea value={linesText} onChange={e => { setLinesText(e.target.value); setVideo(null); }} rows={Math.min(12, lines.length + 1)}
                disabled={busy} className="input-field text-sm leading-relaxed" />
              <p className="text-[11px] text-white/35">One line per row, shown one at a time. The ladder lights up whichever level a line mentions. Numbers come from your candle — if you edit them, double-check.</p>
              {hasValidKey() && (
                <div className="space-y-1.5">
                  <button onClick={getHooks} disabled={hookBusy || busy} className="btn-secondary w-full py-2 text-xs flex items-center justify-center gap-1.5">
                    {hookBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />} 5 fresh opening hooks (AI, number-checked)
                  </button>
                  {hooks?.hooks?.map((h, i) => (
                    <button key={i} onClick={() => applyHook(h)} className="w-full text-left text-xs p-2.5 rounded-xl border border-white/10 bg-black/20 text-white/75">{h}</button>
                  ))}
                  {hooks?.dropped > 0 && <p className="text-[11px] text-white/35">{hooks.dropped} AI {hooks.dropped === 1 ? 'hook was' : 'hooks were'} thrown out — wrong numbers or advice words.</p>}
                  {hookErr && <p className="text-xs text-amber-300">{hookErr}</p>}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
              <p className="text-xs font-bold text-white/70 uppercase tracking-widest">4 · The video</p>
              <div className="flex gap-3 items-start">
                <canvas ref={canvasRef} width={W} height={H} className="w-36 sm:w-44 rounded-xl border border-white/10 bg-black flex-shrink-0" />
                <div className="flex-1 space-y-2 min-w-0">
                  <p className="text-[11px] text-white/45 leading-snug">{lines.length} lines · {scene ? Math.round(scene.total) : 0} s. Levels and text stay clear of the YouTube and Instagram buttons.</p>
                  <button onClick={preview} disabled={busy || !scene} className="btn-secondary w-full py-2 text-xs flex items-center justify-center gap-1.5">
                    <Play className="w-3.5 h-3.5" /> {phase === 'preview' ? 'Stop preview' : 'Preview'}
                  </button>
                  <button onClick={shareCard} disabled={!cardBlob || busy} className="btn-secondary w-full py-2 text-xs flex items-center justify-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5" /> Save card (photo)
                  </button>
                  <p className="text-[10px] text-white/30 leading-snug">The photo is for Instagram Stories, a post, or a YouTube community post.</p>
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/20 p-3 space-y-2">
                <p className="text-[11px] text-white/50 flex items-center gap-1.5"><Music className="w-3.5 h-3.5" /> Background music (optional)</p>
                <input type="file" accept="audio/*" disabled={busy} onChange={e => { setSong(e.target.files?.[0] || null); setVideo(null); }}
                  className="block w-full text-xs text-white/60 file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-white/10 file:text-white/80" />
                {song && (
                  <label className="flex items-center gap-2 text-[11px] text-white/50">Start at
                    <input value={songStart} onChange={e => setSongStart(e.target.value)} inputMode="decimal" className="input-field text-base py-1 w-20" /> sec
                  </label>
                )}
                <p className="text-[10px] text-white/30 leading-snug">Safer for copyright: leave this empty and add a sound from YouTube's or Instagram's own library while posting.</p>
              </div>

              <button onClick={makeVideo} disabled={busy || !scene} className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2">
                {busy ? <><Loader2 className="w-4 h-4 animate-spin" /> Recording… {Math.round(progress * 100)}%</> : <><Film className="w-4 h-4" /> {video ? 'Make the video again' : 'Make the video'}</>}
              </button>
              {busy && <p className="text-[11px] text-amber-300/80">Keep this screen open while it records (about {Math.round(scene.total)} s) — iPhone pauses it in the background.</p>}
              {vErr && <p className="text-xs text-amber-300 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />{vErr}</p>}
            </div>

            {video && <PostVideo blob={video} an={an} fileBase={`${fileSafe(made.inst.short)}-${made.forDate}`} />}

            <div className="rounded-2xl border border-white/10 bg-white/5">
              <button onClick={() => setOpenGuide(o => !o)} className="w-full p-4 flex items-center gap-2 text-left">
                <CandlestickChart className="w-4 h-4 text-white/50" />
                <span className="text-xs font-bold text-white/70 uppercase tracking-widest flex-1">Pro touch: real chart clip</span>
                <ChevronDown className={`w-4 h-4 text-white/40 transition-transform ${openGuide ? 'rotate-180' : ''}`} />
              </button>
              {openGuide && (
                <ol className="px-4 pb-4 space-y-1.5 list-decimal list-inside text-xs text-white/60 leading-snug">
                  {an.chartGuide.map((s, i) => <li key={i}>{s}</li>)}
                </ol>
              )}
            </div>
          </div>
        )}

        {/* Track record */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2">
          <p className="text-xs font-bold text-white/70 uppercase tracking-widest flex items-center gap-1.5"><History className="w-3.5 h-3.5" /> Track record · {inst.name || 'Other'} {tf === 'W' ? 'weekly' : 'daily'}</p>
          {stats.cpr.n + stats.open.n > 0 ? (
            <p className="text-xs text-white/60">
              {stats.cpr.n > 0 && <>CPR setups played out <b className="text-white">{stats.cpr.hit}/{stats.cpr.n}</b>. </>}
              {stats.open.n > 0 && <>Open-side rule held <b className="text-white">{stats.open.hit}/{stats.open.n}</b>. </>}
              Misses stay in the list — showing them is what makes viewers trust you.
            </p>
          ) : (
            <p className="text-xs text-white/45">Each time you type a new candle, the app checks the levels you posted for that session. Post 2 days in a row to see the first check.</p>
          )}
          {hist.slice(0, 8).map(e => {
            const res = resultFor(e);
            const txt = res ? scoreLines(res.check, { style, tf, ref: e.candle.c, inst }).map(s => s.replace(/^Last (week'?s? )?check: /, '')).join(' · ') : null;
            return (
              <div key={e.id} className="rounded-xl bg-black/20 border border-white/5 p-2.5 flex gap-2 items-start">
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-white/80 font-semibold">For {dateLabelFor(e.forDate)} <span className="text-white/35 font-normal">· {e.type} CPR · pivot {fmtPrice(e.lv.p, e.candle.c, inst)}</span></p>
                  <p className="text-[11px] text-white/50 leading-snug">{txt || 'Waiting for that session’s candle.'}</p>
                </div>
                <button onClick={() => { deleteEntry(e.id); setHistV(v => v + 1); }} title="Delete" className="text-white/25 hover:text-white/60 p-1"><X className="w-3.5 h-3.5" /></button>
              </div>
            );
          })}
        </div>

        {/* Rules */}
        <div className="rounded-2xl border border-sky-500/20 bg-sky-500/5 p-4 space-y-2">
          <p className="text-xs font-bold text-sky-300 uppercase tracking-widest flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" /> Keep the channel safe · {groupInfo(group).label}</p>
          {IN && (
            <p className="text-xs text-white/60 leading-snug">
              ✅ Levels, scenarios ("above X → Y"), data, and what happened yesterday. These are education.<br />
              ❌ "Buy/sell", targets or stop-losses for viewers, paid tips, Telegram "premium" groups, profit screenshots, "sure shot". In India, giving recommendations needs SEBI research-analyst registration.<br />
              The disclaimer is printed on every video and in every description.
            </p>
          )}
          {group === 'US' && (
            <p className="text-xs text-white/60 leading-snug">
              ✅ Levels, scenarios ("above X → Y"), data and the daily scorecard, same as for India.<br />
              ❌ Buy/sell calls, targets or stop-losses for viewers, paid "signal" groups, broker referral links.<br />
              🇮🇳 Indians can buy US stocks and ETFs through LRS, but leveraged CFDs on US indices from offshore apps are not allowed. Never promote those apps, even if they offer to pay you.
            </p>
          )}
          {group === 'FX' && (
            <p className="text-xs text-white/60 leading-snug">
              ✅ Levels, scenarios and the scorecard. That's analysis, and gold and the majors are watched worldwide.<br />
              ❌ Never promote forex brokers, trading apps, copy-trading or "signal" groups. RBI's Alert List names dozens of unauthorised forex platforms, and they pay creators to promote them. Don't.<br />
              🇮🇳 Indian residents may trade forex only on Indian exchanges (NSE, BSE): rupee pairs, plus EUR-USD, GBP-USD and USD-JPY contracts. Say "educational analysis" and never tell viewers where to trade.
            </p>
          )}
          {group === 'CRYPTO' && (
            <p className="text-xs text-white/60 leading-snug">
              ✅ Levels, scenarios and the scorecard. Crypto viewers are global and the market never closes.<br />
              ❌ No coin shilling, "next 100x", exchange referral links, giveaways or paid groups.<br />
              🇮🇳 Crypto is unregulated in India. If you ever do a paid crypto promotion, ASCI rules need the risk warning in it. Your disclaimer for this market already carries it.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5">
          <button onClick={() => setOpenGrow(o => !o)} className="w-full p-4 flex items-center gap-2 text-left">
            <Rocket className="w-4 h-4 text-white/50" />
            <span className="text-xs font-bold text-white/70 uppercase tracking-widest flex-1">How this channel grows</span>
            <ChevronDown className={`w-4 h-4 text-white/40 transition-transform ${openGrow ? 'rotate-180' : ''}`} />
          </button>
          {openGrow && (
            <ol className="px-4 pb-4 space-y-2 list-decimal list-inside text-xs text-white/60 leading-snug">
              {IN && <li><b className="text-white/80">Same time, every trading day.</b> Tomorrow's levels by 6–8 PM; Opening levels at 8:30 AM if you can; Next week on Sunday. People search “nifty tomorrow levels” every evening, and a daily habit is how the algorithm learns who to show you to.</li>}
              {group === 'US' && <li><b className="text-white/80">Same time, every session.</b> "Next session" levels in your morning (that's the US evening before), "US open levels" about an hour before the {istTimeOf('America/New_York', 9 * 60 + 30)} IST open, "Next week" on Sunday. US viewers search “spx levels for tomorrow” and “s&p 500 key levels” every evening.</li>}
              {group === 'FX' && <li><b className="text-white/80">Beat the London open.</b> Post the daily levels by noon IST, before London opens at {istTimeOf('Europe/London', 8 * 60)} IST, when forex volume starts. Gold and EUR/USD get the most searches; "Next week" on Saturday or Sunday.</li>}
              {group === 'CRYPTO' && <li><b className="text-white/80">Every single day, weekends too.</b> Post at 6–9 AM IST, right after the 5:30 AM IST daily close. Crypto never closes, so a daily rhythm beats everything. Weekly levels every Monday morning.</li>}
              <li><b className="text-white/80">Own 2–3 markets, not 13.</b> A daily rhythm like NIFTY + Gold + Bitcoin beats posting every symbol now and then. The algorithm learns your audience from consistency.</li>
              {!IN && <li><b className="text-white/80">Only English for global markets.</b> Viewers from the US, UK, Europe and the Gulf are worth several times more per view than Indian viewers, and they don't read Hinglish. The app already starts this market in English.</li>}
              <li><b className="text-white/80">The scorecard is your edge.</b> Most level channels never check their levels. You show the hits and the misses on screen every day. That honesty is what makes people subscribe.</li>
              <li><b className="text-white/80">Pin the comment.</b> “R1 or S1 first?” gets replies, and replies push the Short.</li>
              <li><b className="text-white/80">Don't look mass-produced.</b> YouTube doesn't pay channels whose videos are near-identical templates. The app changes the hooks and lines every day and adds the real scorecard. Adding a real chart clip a few times a week helps more.</li>
              <li><b className="text-white/80">Post the same Short to Instagram Reels,</b> and the card photo to your Story. One analysis gives you three posts.</li>
              <li><b className="text-white/80">Big days get an extra post:</b> {IN ? 'RBI policy, Budget, US Fed, big results, expiry day' : group === 'US' ? 'Fed (FOMC) days, CPI, the jobs report (NFP), big-tech earnings' : group === 'FX' ? 'NFP (first Friday of the month), CPI, Fed, ECB, BoE and BoJ decisions — gold and the majors move most then' : 'Fed days, CPI, big ETF or regulation news, and sharp weekend moves while stock markets are shut'}. That's when searches spike.</li>
              <li><b className="text-white/80">Give it 90 days</b> of daily posts before you judge the channel. Finance Shorts start slowly and then compound.</li>
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
