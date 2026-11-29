import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Wand2, Loader2, Music, Film, Download, Share2, Check, Copy,
  RefreshCw, AlertCircle, Youtube, Instagram, Send, ImageOff, Play,
} from 'lucide-react';
import { getKit, setStatus, STATUS } from '../services/kits.js';
import {
  W, H, writeScenePrompts, makeSceneImage, stockSceneImage, hasStockBackup, drawFrame, ensureFonts,
  recordVideo, prepareAudio, canRecord,
} from '../services/aiVideo.js';
import { saveVideo, loadVideo, saveItem, loadItem } from '../services/videoStore.js';
import { getLyrics, saveLyrics } from '../services/lyrics.js';
import { TapSync } from '../components/EditPlan.jsx';

const HANDLE_KEY = 'reel_handle';
const LENGTHS = [15, 20, 30];

function slug(s) {
  return String(s || 'video').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'video';
}

// ── Post panel ──────────────────────────────────────────────────────────────
function PostPanel({ rec, blob, onPosted }) {
  const kit = rec.kit;
  const [platform, setPlatform] = useState('youtube');
  const [titleIdx, setTitleIdx] = useState(0);
  const [copied, setCopied] = useState('');
  const [err, setErr] = useState('');
  const url = useRef(null);
  if (!url.current) url.current = URL.createObjectURL(blob);

  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const fileName = `${slug(rec.song)}.${ext}`;
  const title = (kit.ytTitles || [])[titleIdx] || rec.song;
  const ytDesc = `${kit.description || ''}\n\n${(kit.hashtags || []).join(' ')}`.trim();
  const caption = platform === 'youtube' ? title : (kit.igCaption || '');

  const copy = (text, label) => {
    navigator.clipboard?.writeText(text).then(() => { setCopied(label); setTimeout(() => setCopied(''), 1800); }).catch(() => {});
  };

  const share = async () => {
    setErr('');
    const file = new File([blob], fileName, { type: blob.type });
    // Copy first (same tap) so the caption is ready to paste in YouTube/Instagram.
    copy(caption, platform === 'youtube' ? 'title' : 'caption');
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); }
      catch (e) { if (e.name !== 'AbortError') setErr('Sharing failed — use Download instead.'); }
    } else {
      setErr('This browser can\'t share files directly — tap Download, then upload it from your gallery.');
    }
  };

  return (
    <div className="rounded-2xl border border-green-500/20 bg-green-500/5 p-4 space-y-3">
      <p className="text-xs font-bold text-green-300 uppercase tracking-widest flex items-center gap-1.5"><Send className="w-3.5 h-3.5" /> Post it</p>

      <div className="flex gap-1.5">
        {[{ id: 'youtube', label: 'YouTube Shorts', icon: Youtube }, { id: 'instagram', label: 'Instagram Reels', icon: Instagram }].map(p => (
          <button key={p.id} onClick={() => setPlatform(p.id)}
            className={`flex-1 py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-all ${platform === p.id ? 'bg-brand-500/20 border-brand-500/50 text-white' : 'bg-white/5 border-white/10 text-white/50'}`}>
            <p.icon className="w-3.5 h-3.5" /> {p.label}
          </button>
        ))}
      </div>

      {platform === 'youtube' ? (
        <div className="space-y-1.5">
          <p className="text-xs text-white/40">Pick a title</p>
          {(kit.ytTitles || [rec.song]).map((t, i) => (
            <button key={i} onClick={() => setTitleIdx(i)}
              className={`w-full text-left text-xs p-2.5 rounded-xl border transition-all ${titleIdx === i ? 'border-brand-500/50 bg-brand-500/10 text-white' : 'border-white/10 bg-black/20 text-white/60'}`}>{t}</button>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 bg-black/20 p-2.5 text-xs text-white/70 whitespace-pre-wrap">{kit.igCaption}</div>
      )}

      <button onClick={share} className="btn-primary w-full py-3 text-sm flex items-center justify-center gap-2">
        <Share2 className="w-4 h-4" /> Share video {platform === 'youtube' ? '+ copy title' : '+ copy caption'}
      </button>
      <p className="text-[11px] text-white/40 leading-snug">
        Pick <b className="text-white/60">{platform === 'youtube' ? 'YouTube' : 'Instagram'}</b> in the share sheet, then paste — the {platform === 'youtube' ? 'title' : 'caption'} is already copied.
        {platform === 'youtube' && ' After pasting the title, come back and copy the description too.'}
        {' '}For the song, you can also add it from {platform === 'youtube' ? 'YouTube' : 'Instagram'}'s own music library — that avoids copyright claims.
      </p>

      <div className="flex gap-2">
        {platform === 'youtube' && (
          <button onClick={() => copy(ytDesc, 'description')}
            className="flex-1 py-2 rounded-xl text-xs font-semibold bg-white/5 border border-white/10 text-white/70 flex items-center justify-center gap-1.5">
            {copied === 'description' ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />} Copy description
          </button>
        )}
        <a href={url.current} download={fileName}
          className="flex-1 py-2 rounded-xl text-xs font-semibold bg-white/5 border border-white/10 text-white/70 flex items-center justify-center gap-1.5">
          <Download className="w-3.5 h-3.5" /> Download
        </a>
      </div>
      {copied && copied !== 'description' && <p className="text-xs text-green-300 flex items-center gap-1"><Check className="w-3.5 h-3.5" /> {copied === 'title' ? 'Title' : 'Caption'} copied</p>}
      {err && <p className="text-xs text-amber-300 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />{err}</p>}
      {ext === 'webm' && (
        <p className="text-[11px] text-amber-300/80">This browser saved a WebM file. YouTube accepts it; Instagram may not — on iPhone, Safari makes MP4.</p>
      )}

      {rec.status !== STATUS.POSTED ? (
        <button onClick={onPosted}
          className="w-full py-2.5 rounded-xl text-sm font-semibold bg-green-500/15 border border-green-500/30 text-green-300 flex items-center justify-center gap-2">
          <Check className="w-4 h-4" /> I posted it
        </button>
      ) : (
        <p className="text-xs text-green-300 text-center flex items-center justify-center gap-1.5"><Check className="w-4 h-4" /> Marked as posted — streak updated</p>
      )}
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────
export default function Make() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [rec, setRec] = useState(() => getKit(id));
  const canvasRef = useRef(null);
  const previewing = useRef(false);
  const audioRef = useRef(null);

  const [phase, setPhase] = useState('idle');     // idle | scenes | ready | recording | done
  const [prompts, setPrompts] = useState([]);
  const [images, setImages] = useState([]);       // Image | null | undefined (loading)
  const [picCount, setPicCount] = useState(3);    // 3 = fast, 6 = one per line
  const restored = useRef(false);
  const [noPeople, setNoPeople] = useState(() => { try { return localStorage.getItem('reel_no_people') !== '0'; } catch { return true; } });
  useEffect(() => { try { localStorage.setItem('reel_no_people', noPeople ? '1' : '0'); } catch {} }, [noPeople]);
  // Save pictures as they arrive so leaving the app doesn't lose them.
  useEffect(() => {
    if (!rec || !restored.current || !images.length) return;
    saveItem(`pics:${rec.id}`, {
      prompts,
      pics: images.map(im => (im ? im._blob || null : im === false ? 'removed' : null)),
      savedAt: Date.now(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images, prompts]);

  const removePic = (i) => setImages(prev => { const n = [...prev]; n[i] = false; return n; }); // false = removed by you
  const stopRef = useRef(false);
  const [loaded, setLoaded] = useState(0);
  const [length, setLength] = useState(20);
  const [song, setSong] = useState(null);
  const [songStart, setSongStart] = useState(() => { const r = getKit(id); return (r && getLyrics(r.song)?.songStart) || 0; });
  const [translit, setTranslit] = useState(false);
  const [handle, setHandle] = useState(() => { try { return localStorage.getItem(HANDLE_KEY) || ''; } catch { return ''; } });
  const [progress, setProgress] = useState(0);
  const [blob, setBlob] = useState(null);
  const [error, setError] = useState('');

  const blobUrl = useMemo(() => (blob ? URL.createObjectURL(blob) : ''), [blob]);
  const kit = rec?.kit;
  const [, setLyrTick] = useState(0);
  const [lyricsText, setLyricsText] = useState(() => getLyrics(getKit(id)?.song)?.text || '');
  const lyr = rec ? getLyrics(rec.song) : null;
  const usingLyrics = !!lyr?.lines?.length;
  const lines = usingLyrics ? lyr.lines.map(t => ({ pa: t })) : (kit?.overlays || []).slice(0, 6);
  const times = usingLyrics ? lyr.times : null;
  const total = times ? times[times.length - 1] : length;
  const scene = { images, lines, total, times, mood: kit?.mood, translit, handle: handle.trim() };
  const sceneRef = useRef(scene);
  sceneRef.current = scene;

  // Saved video from an earlier visit
  useEffect(() => {
    if (!rec) return;
    (async () => {
      const b = await loadVideo(rec.id);
      if (b) { setBlob(b); setPhase('done'); restored.current = true; return; }
      // Pictures saved from an earlier visit (iOS may have reloaded the page
      // while you were in another app).
      const saved = await loadItem(`pics:${rec.id}`);
      if (saved?.pics?.length) {
        const imgs = await Promise.all(saved.pics.map(p => {
          if (p === 'removed') return false;
          if (!(p instanceof Blob)) return null;
          return new Promise(res => {
            const im = new Image();
            im.onload = () => { im._blob = p; res(im); };
            im.onerror = () => res(null);
            im.src = URL.createObjectURL(p);
          });
        }));
        setPrompts(saved.prompts || []);
        setImages(imgs);
        setLoaded(imgs.filter(x => x !== null).length);
        setPhase('ready');
      }
      restored.current = true;
    })();
    ensureFonts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { try { localStorage.setItem(HANDLE_KEY, handle); } catch {} }, [handle]);

  // Live looping preview while not recording
  useEffect(() => {
    if (phase !== 'ready' && phase !== 'scenes') return;
    const c = canvasRef.current; if (!c) return;
    const ctx = c.getContext('2d');
    previewing.current = true;
    const t0 = performance.now();
    let raf;
    const loop = () => {
      if (!previewing.current) return;
      const s = sceneRef.current;
      drawFrame(ctx, ((performance.now() - t0) / 1000) % s.total, s);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { previewing.current = false; cancelAnimationFrame(raf); };
  }, [phase]);

  const [waitMsg, setWaitMsg] = useState('');

  const loadOne = async (i, prompt, seedBase) => {
    let img = await makeSceneImage(prompt, kit.mood, seedBase + i * 37,
      secs => setWaitMsg(`Free image service is busy — waiting ${secs}s, then trying picture ${i + 1} again… (or tap "Make video now")`),
      { noWait: hasStockBackup(), noPeople });
    if (!img) img = await stockSceneImage((kit.footage || [])[i % Math.max(1, (kit.footage || []).length)]);
    setWaitMsg('');
    setImages(prev => { const n = [...prev]; n[i] = img; return n; });
    setLoaded(x => x + 1);
    return img;
  };

  // One at a time with a short pause — the free service rejects bursts.
  const loadSequential = async (items, seedBase) => {
    stopRef.current = false;
    for (let k = 0; k < items.length; k++) {
      if (stopRef.current) break;
      const [i, p] = items[k];
      await loadOne(i, p, seedBase);
      if (k < items.length - 1) await new Promise(r => setTimeout(r, 1500));
    }
  };

  const retryFailed = async () => {
    const failed = images.map((img, i) => (img === null ? i : -1)).filter(i => i >= 0);
    if (!failed.length) return;
    setPhase('scenes');
    setImages(prev => prev.map(img => (img === null ? undefined : img)));
    setLoaded(x => x - failed.length);
    await loadSequential(failed.map(i => [i, prompts[i]]), Math.floor(Math.random() * 100000));
    setPhase(ph => (ph === 'scenes' ? 'ready' : ph));
  };

  const createScenes = async () => {
    setError(''); setBlob(null); setPhase('scenes'); setLoaded(0);
    setImages(new Array(picCount).fill(undefined));
    await ensureFonts();
    const perLine = await writeScenePrompts(kit, { noPeople });
    // One prompt per picture, taken from the first line each picture covers.
    const ps = Array.from({ length: picCount }, (_, j) => perLine[Math.floor((j * perLine.length) / picCount)] || perLine[0]);
    setPrompts(ps);
    await loadSequential(ps.map((p, i) => [i, p]), Math.floor(Math.random() * 100000));
    setPhase(ph => (ph === 'scenes' ? 'ready' : ph));
  };

  const redo = async (i) => {
    if (!prompts[i] || phase === 'recording') return;
    setImages(prev => { const n = [...prev]; n[i] = undefined; return n; });
    setLoaded(x => x - 1);
    await loadOne(i, prompts[i], Math.floor(Math.random() * 100000));
  };

  const render = async () => {
    stopRef.current = true; // stop painting more pictures — use what's ready
    if (!canRecord()) { setError('This browser can\'t record video. Open the app in Safari (iPhone) or Chrome.'); return; }
    setError('');
    const audioCtx = song ? prepareAudio() : null; // must happen inside the tap
    previewing.current = false;
    setPhase('recording'); setProgress(0);
    try {
      const out = await recordVideo(canvasRef.current, sceneRef.current, {
        audioCtx, songFile: song, songStart: Number(songStart) || 0, onProgress: setProgress,
      });
      if (!out.size) throw new Error('Recording came out empty — keep the screen on and try again.');
      setBlob(out);
      await saveVideo(rec.id, out);
      if (rec.status === STATUS.TODO) { setStatus(rec.id, STATUS.MADE); setRec(getKit(rec.id)); }
      setPhase('done');
    } catch (e) {
      setError(e.message || 'Recording failed.');
      setPhase('ready');
    } finally {
      audioCtx?.close?.();
    }
  };

  const markPosted = () => { setStatus(rec.id, STATUS.POSTED); setRec(getKit(rec.id)); };

  if (!rec) {
    return (
      <div className="min-h-screen bg-dark-950 flex flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm text-white/50">This kit isn't saved on this device.</p>
        <button onClick={() => navigate('/library')} className="btn-primary px-6 py-2.5 text-sm">Open My Content</button>
      </div>
    );
  }

  const busy = phase === 'scenes' || phase === 'recording';
  const missing = images.filter(x => x === null).length;
  const haveImages = images.filter(Boolean).length;
  const canMake = phase === 'ready' || (phase === 'scenes' && haveImages > 0);

  return (
    <div className="min-h-screen bg-dark-950 bg-grid">
      <nav className="sticky top-0 z-40 bg-dark-950/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-white/60 hover:text-white transition-all">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <p className="font-black text-white leading-tight">Make AI video</p>
            <p className="text-xs text-white/40 truncate">{rec.song}</p>
          </div>
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">

        {/* Canvas / result */}
        <div className="mx-auto w-full max-w-[300px]">
          {phase === 'done' && blob ? (
            <video src={blobUrl} controls playsInline loop
              className="w-full rounded-2xl border border-white/10 bg-black" style={{ aspectRatio: `${W}/${H}` }} />
          ) : (
            <div className="relative">
              <canvas ref={canvasRef} width={W} height={H}
                className="w-full rounded-2xl border border-white/10 bg-black" style={{ aspectRatio: `${W}/${H}` }} />
              {phase === 'idle' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <Film className="w-8 h-8 text-white/30" />
                  <p className="text-xs text-white/40">AI makes one image per line, animates them with slow camera moves, and puts your Gurmukhi lines on top.</p>
                </div>
              )}
              {phase === 'recording' && (
                <div className="absolute top-3 left-3 right-3 flex items-center gap-2 text-[11px] font-bold text-white bg-black/60 rounded-full px-3 py-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" /> Recording {Math.round(progress * 100)}%
                </div>
              )}
            </div>
          )}
        </div>

        {error && <p className="text-xs text-red-400 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />{error}</p>}

        {phase === 'done' && blob ? (
          <>
            <PostPanel rec={rec} blob={blob} onPosted={markPosted} />
            <button onClick={createScenes}
              className="w-full py-2.5 rounded-xl text-xs font-semibold bg-white/5 border border-white/10 text-white/50 hover:text-white flex items-center justify-center gap-1.5">
              <RefreshCw className="w-3.5 h-3.5" /> Make a new version
            </button>
          </>
        ) : phase === 'idle' ? (
          <div className="space-y-2">
            <div className="flex gap-1.5">
              {[{ n: 3, label: '3 pictures', sub: 'Fast · ~1 min' }, { n: 6, label: '6 pictures', sub: 'One per line · slower' }].map(o => (
                <button key={o.n} onClick={() => setPicCount(o.n)}
                  className={`flex-1 py-2 rounded-xl border text-center ${picCount === o.n ? 'bg-brand-500/20 border-brand-500/50' : 'bg-white/5 border-white/10'}`}>
                  <p className={`text-xs font-bold ${picCount === o.n ? 'text-white' : 'text-white/60'}`}>{o.label}</p>
                  <p className="text-[10px] text-white/40">{o.sub}</p>
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-white/60 px-1">
              <input type="checkbox" checked={noPeople} onChange={e => setNoPeople(e.target.checked)} className="accent-brand-500" />
              No people — only places, objects and light
            </label>
            <button onClick={createScenes} className="btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2">
              <Wand2 className="w-4 h-4" /> Create AI scenes (free)
            </button>
          </div>
        ) : (
          <>
            {/* Scene strip */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-xs text-white/40">
                  {phase === 'scenes' ? `Painting pictures… ${loaded} of ${images.length}` : 'Pictures — tap to repaint, ✕ to remove'}
                </p>
                {phase === 'scenes' && <Loader2 className="w-3.5 h-3.5 animate-spin text-white/40" />}
              </div>
              <div className={`grid gap-1.5 ${images.length <= 3 ? 'grid-cols-3 max-w-[240px]' : 'grid-cols-6'}`}>
                {images.map((_, i) => (
                  <div key={i} className="relative">
                    <button onClick={() => redo(i)} disabled={images[i] === undefined || busy}
                      className={`relative w-full rounded-lg overflow-hidden border bg-white/5 ${images[i] === false ? 'border-dashed border-white/20' : 'border-white/10'}`} style={{ aspectRatio: '9/16' }}>
                      {images[i] ? <img src={images[i].src} alt="" className="w-full h-full object-cover" />
                        : images[i] === false ? <span className="absolute inset-0 flex flex-col items-center justify-center text-[10px] text-white/35 gap-1"><RefreshCw className="w-3.5 h-3.5" />removed<br />tap = new</span>
                        : images[i] === null ? <ImageOff className="w-4 h-4 text-white/30 absolute inset-0 m-auto" />
                        : <Loader2 className="w-4 h-4 animate-spin text-white/30 absolute inset-0 m-auto" />}
                    </button>
                    {images[i] && phase !== 'recording' && (
                      <button onClick={() => removePic(i)} title="Remove this picture"
                        className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-black/80 border border-white/20 text-white text-xs font-bold flex items-center justify-center">✕</button>
                    )}
                  </div>
                ))}
              </div>
              {phase === 'scenes' && (
                <p className="text-[11px] text-white/40 mt-1.5">{waitMsg || 'Free AI images come one at a time. You can tap "Make video now" as soon as one is ready — the others get reused.'}</p>
              )}
              {missing > 0 && phase === 'ready' && (
                <div className="mt-2 space-y-1.5">
                  <button onClick={retryFailed}
                    className="w-full py-2 rounded-xl text-xs font-semibold bg-amber-500/15 border border-amber-500/30 text-amber-300 flex items-center justify-center gap-1.5">
                    <RefreshCw className="w-3.5 h-3.5" /> Paint {missing} missing {missing === 1 ? 'picture' : 'pictures'}
                  </button>
                  <p className="text-[11px] text-white/40 leading-snug">
                    The free image service is busy right now. Retry in a minute, or make the video anyway — the pictures that loaded get reused.
                    {!hasStockBackup() && ' Tip: save a free Pexels key in 🔑 settings on the Today screen and failed scenes use a real stock photo instead.'}
                  </p>
                </div>
              )}
            </div>

            {/* Settings */}
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-3">
              <div>
                <p className="text-xs text-white/40 mb-1.5">Length</p>
                <div className="flex gap-1.5">
                  {times ? <p className="text-xs text-pink-200/80 py-1.5">Timed to your lyrics — {Math.round(total)}s (change it in the kit's Edit plan)</p> : LENGTHS.map(s => (
                    <button key={s} onClick={() => setLength(s)} disabled={phase === 'recording'}
                      className={`flex-1 py-2 rounded-xl text-xs font-semibold border ${length === s ? 'bg-brand-500/20 border-brand-500/50 text-white' : 'bg-white/5 border-white/10 text-white/50'}`}>{s}s</button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs text-white/40 mb-1.5">Song (from your phone)</p>
                <label className={`flex items-center gap-2 p-2.5 rounded-xl border border-dashed cursor-pointer ${song ? 'border-green-500/40 bg-green-500/5' : 'border-white/15 bg-black/20'}`}>
                  <Music className={`w-4 h-4 flex-shrink-0 ${song ? 'text-green-400' : 'text-white/40'}`} />
                  <span className="text-xs text-white/70 truncate flex-1">{song ? song.name : 'Choose an audio file (mp3, m4a…)'}</span>
                  <input type="file" accept="audio/*" className="hidden" disabled={phase === 'recording'}
                    onChange={e => setSong(e.target.files?.[0] || null)} />
                </label>
                {song && (
                  <div className="flex items-center gap-2 mt-2">
                    <span className="text-xs text-white/40">Start the song at</span>
                    <input type="number" inputMode="numeric" min="0" value={songStart} onChange={e => setSongStart(e.target.value)} disabled={phase === 'recording'}
                      className="input-field text-sm w-20 py-1.5" />
                    <span className="text-xs text-white/40">seconds (jump to the hook)</span>
                    <button onClick={() => {
                      if (audioRef.current) { audioRef.current.pause(); audioRef.current = null; return; }
                      const a = new Audio(URL.createObjectURL(song)); a.currentTime = Number(songStart) || 0; a.play(); audioRef.current = a;
                      setTimeout(() => { a.pause(); if (audioRef.current === a) audioRef.current = null; }, 6000);
                    }} title="Hear 6 seconds" className="ml-auto w-8 h-8 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-white/60">
                      <Play className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {!song && <p className="text-[11px] text-white/30 mt-1">No song? Render silent and add the song inside YouTube/Instagram from their music library.</p>}
              </div>

              <div>
                <p className="text-xs text-white/40 mb-1.5">Text on the video</p>
                <textarea value={lyricsText} rows={4} disabled={phase === 'recording'}
                  onChange={e => setLyricsText(e.target.value)}
                  onBlur={e => {
                    const changed = e.target.value !== (lyr?.text || '');
                    saveLyrics(rec.song, changed ? { text: e.target.value, times: null } : { text: e.target.value });
                    setLyrTick(t => t + 1);
                  }}
                  placeholder={'Type the song lyrics you\'ll show — one line each (the hook, 4–8 lines).\nLeave empty to use the kit\'s story lines.'}
                  className="input-field text-sm w-full leading-relaxed" />
                {usingLyrics && song && (
                  <div className="mt-2">
                    <TapSync song={song} songStart={songStart} lines={lyr.lines} synced={!!times}
                      onDone={({ songStart: ss, times: tt }) => { setSongStart(ss); saveLyrics(rec.song, { songStart: ss, times: tt }); setLyrTick(t => t + 1); }} />
                  </div>
                )}
                <p className="text-[11px] text-white/35 mt-1">
                  {usingLyrics
                    ? (song ? (times ? 'Lines are timed to your taps.' : 'Tap "Time the lyrics" so each line appears exactly when it\'s sung.') : 'Choose the song above, then you can time each line to it.')
                    : 'Showing the kit\'s story lines. Type lyrics above to use the song\'s own words instead.'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input value={handle} onChange={e => setHandle(e.target.value)} disabled={phase === 'recording'}
                  placeholder="@yourhandle on video (optional)" className="input-field text-sm flex-1 py-2" />
              </div>
              <label className="flex items-center gap-2 text-xs text-white/50">
                <input type="checkbox" checked={translit} onChange={e => setTranslit(e.target.checked)} disabled={phase === 'recording'} className="accent-brand-500" />
                Also show Roman (transliteration) under each line
              </label>
            </div>

            <button onClick={render} disabled={!canMake}
              className="btn-primary w-full py-3.5 text-sm flex items-center justify-center gap-2 disabled:opacity-40">
              {phase === 'recording'
                ? <><Loader2 className="w-4 h-4 animate-spin" /> Recording… keep this screen open</>
                : phase === 'scenes'
                  ? <><Film className="w-4 h-4" /> Make video now with {haveImages} {haveImages === 1 ? 'picture' : 'pictures'}</>
                  : <><Film className="w-4 h-4" /> Make the video ({Math.round(total)}s)</>}
            </button>
            {phase === 'recording' && <p className="text-[11px] text-white/40 text-center">It records in real time — {length} seconds. Don't lock your phone or switch apps.</p>}
          </>
        )}
      </div>
    </div>
  );
}
