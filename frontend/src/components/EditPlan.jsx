import { useState, useMemo } from 'react';
import {
  Music, Loader2, Copy, Check, Download, Share2, RefreshCw, ExternalLink, AlertCircle, Clapperboard,
} from 'lucide-react';
import { findTempo, buildPlan, planText, getPexelsKey, findVerticalClip, downloadClip } from '../services/editPlan.js';
import { getLyrics, saveLyrics } from '../services/lyrics.js';
import { useRef } from 'react';

const LENGTHS = [15, 20, 30];

function slug(s) {
  return String(s || 'clip').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'clip';
}

// ── Clips for the plan ──────────────────────────────────────────────────────
function Clips({ terms }) {
  const key = getPexelsKey();
  const [clips, setClips] = useState([]);        // { term, url, thumb, page } | null
  const [files, setFiles] = useState(null);      // File[] once downloaded
  const [state, setState] = useState('idle');    // idle | finding | found | downloading | ready | blocked
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  if (!key) {
    return (
      <p className="text-xs text-white/45 leading-snug">
        Add a free <b className="text-white/70">Pexels key</b> (pexels.com/api → 🔑 on the Today screen) and the app finds a vertical clip for each part of the plan and saves them to your Photos, ready to pick in VN.
      </p>
    );
  }

  const find = async () => {
    setState('finding'); setError(''); setFiles(null); setSaved(false);
    try {
      const out = [];
      for (const t of terms) out.push(await findVerticalClip(t, key).catch(e => { throw e; }));
      setClips(out); setState('found');
    } catch (e) { setError(e.message); setState('idle'); }
  };

  const swap = async (i) => {
    setFiles(null); setSaved(false);
    const next = await findVerticalClip(terms[i], key, Math.floor(Math.random() * 7) + 1).catch(() => null);
    if (next) setClips(c => c.map((x, k) => (k === i ? next : x)));
    if (state === 'ready' || state === 'blocked') setState('found');
  };

  // Step 1: download (slow). Step 2: share (needs a fresh tap — Safari won't
  // open the share sheet after a long wait).
  const prepare = async () => {
    setState('downloading'); setError('');
    const out = [];
    for (let i = 0; i < clips.length; i++) {
      if (!clips[i]) continue;
      const f = await downloadClip(clips[i], `clip-${i + 1}-${slug(clips[i].term)}`);
      if (!f) { setState('blocked'); return; }
      out.push(f);
    }
    setFiles(out); setState('ready');
  };

  const save = async () => {
    setError('');
    if (navigator.canShare?.({ files })) {
      try { await navigator.share({ files }); setSaved(true); }
      catch (e) { if (e.name !== 'AbortError') setError('Couldn\'t open the share sheet — use the links below.'); }
    } else {
      setError('This browser can\'t save several videos at once — use the links below.');
      setState('blocked');
    }
  };

  return (
    <div className="space-y-2">
      {state === 'idle' || state === 'finding' ? (
        <button onClick={find} disabled={state === 'finding'}
          className="w-full py-2.5 rounded-xl text-xs font-semibold bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 flex items-center justify-center gap-1.5">
          {state === 'finding' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clapperboard className="w-3.5 h-3.5" />}
          {state === 'finding' ? 'Finding vertical clips…' : `Find ${terms.length} vertical clips for this plan`}
        </button>
      ) : (
        <>
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${clips.length}, minmax(0, 1fr))` }}>
            {clips.map((c, i) => (
              <div key={i} className="space-y-1">
                <div className="relative rounded-lg overflow-hidden border border-white/10 bg-black/30" style={{ aspectRatio: '9/16' }}>
                  {c ? <img src={c.thumb} alt="" className="w-full h-full object-cover" /> : <span className="absolute inset-0 flex items-center justify-center text-[10px] text-white/30">none</span>}
                  <span className="absolute top-1 left-1 text-[10px] font-black text-white bg-black/60 rounded px-1">{i + 1}</span>
                </div>
                <button onClick={() => swap(i)} disabled={state === 'downloading'}
                  className="w-full text-[10px] text-white/40 hover:text-white flex items-center justify-center gap-0.5"><RefreshCw className="w-2.5 h-2.5" />swap</button>
              </div>
            ))}
          </div>

          {state === 'found' && (
            <button onClick={prepare} className="w-full py-2.5 rounded-xl text-xs font-semibold btn-primary flex items-center justify-center gap-1.5">
              <Download className="w-3.5 h-3.5" /> Download clips
            </button>
          )}
          {state === 'downloading' && (
            <p className="text-xs text-white/40 flex items-center justify-center gap-1.5 py-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Downloading clips…</p>
          )}
          {state === 'ready' && (
            <button onClick={save} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-green-500/15 border border-green-500/30 text-green-300 flex items-center justify-center gap-1.5">
              {saved ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              {saved ? 'Shared — pick "Save Videos" if you haven\'t' : `Save ${files.length} clips to Photos`}
            </button>
          )}
          {state === 'ready' && !saved && <p className="text-[11px] text-white/40">In the share sheet tap <b className="text-white/60">Save {files.length} Videos</b>. They land in Photos in order 1, 2, 3… — pick them in that order in VN.</p>}
          {state === 'blocked' && (
            <div className="space-y-1">
              <p className="text-[11px] text-white/45">Open each clip, then tap Share → <b className="text-white/60">Save Video</b>:</p>
              {clips.map((c, i) => c && (
                <a key={i} href={c.url} target="_blank" rel="noreferrer"
                  className="flex items-center gap-2 text-xs text-cyan-300 py-1">
                  <ExternalLink className="w-3.5 h-3.5" /> Clip {i + 1} — {c.term}
                </a>
              ))}
            </div>
          )}
          <p className="text-[10px] text-white/25">Free stock footage from Pexels{clips.some(c => c?.by) ? ` · by ${[...new Set(clips.filter(Boolean).map(c => c.by))].join(', ')}` : ''}</p>
        </>
      )}
      {error && <p className="text-xs text-amber-300 flex gap-1.5"><AlertCircle className="w-4 h-4 flex-shrink-0" />{error}</p>}
    </div>
  );
}

// ── Tap along to time the lyrics ────────────────────────────────────────────
export function TapSync({ song, songStart, lines, synced, onDone }) {
  const audio = useRef(null);
  const [taps, setTaps] = useState(null); // null = not running

  const start = () => {
    const a = new Audio(URL.createObjectURL(song));
    a.currentTime = Math.max(0, Number(songStart) || 0);
    a.play().catch(() => {});
    audio.current = a;
    setTaps([]);
  };
  const stop = () => { audio.current?.pause(); audio.current = null; setTaps(null); };

  const tap = () => {
    const t = audio.current?.currentTime ?? 0;
    const next = [...taps, t];
    if (next.length === lines.length + 1) {
      audio.current?.pause(); audio.current = null; setTaps(null);
      const first = next[0];
      onDone({ songStart: Math.round(first * 10) / 10, times: next.map(x => Math.round((x - first) * 100) / 100) });
    } else setTaps(next);
  };

  if (!taps) {
    return (
      <button onClick={start}
        className={`w-full py-2.5 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 ${synced ? 'bg-white/5 border-white/10 text-white/60' : 'bg-pink-500/15 border-pink-500/30 text-pink-200'}`}>
        <Music className="w-3.5 h-3.5" /> {synced ? '✓ Timed to the song · redo' : 'Time the lyrics: play the song & tap along'}
      </button>
    );
  }
  const k = taps.length;
  return (
    <div className="space-y-2">
      <button onClick={tap}
        className="w-full rounded-2xl p-4 bg-gradient-to-br from-pink-500 to-orange-500 text-white text-center active:scale-[0.98] transition-transform">
        <p className="text-[10px] font-bold uppercase tracking-widest opacity-80">
          {k < lines.length ? `Tap the moment line ${k + 1} is sung` : 'Tap when the last line ends'}
        </p>
        <p className="text-lg font-bold mt-1 leading-snug">{k < lines.length ? lines[k] : '■ end'}</p>
        {k + 1 < lines.length && <p className="text-[11px] opacity-70 mt-1">next: {lines[k + 1]}</p>}
      </button>
      <button onClick={stop} className="w-full text-[11px] text-white/40">Cancel</button>
    </div>
  );
}

// ── Plan ────────────────────────────────────────────────────────────────────
export default function EditPlan({ kit, songKey }) {
  const [length, setLength] = useState(20);
  const [lyrics, setLyrics] = useState(() => (songKey ? getLyrics(songKey) : null));
  const [mode, setMode] = useState('lyrics');
  const [lyricsText, setLyricsText] = useState(() => (songKey ? getLyrics(songKey)?.text || '' : ''));
  const [song, setSong] = useState(null);
  const [songStart, setSongStart] = useState(() => (songKey ? getLyrics(songKey)?.songStart || 0 : 0));
  const [tempo, setTempo] = useState(null);
  const [analysing, setAnalysing] = useState(false);
  const [tempoErr, setTempoErr] = useState('');
  const [copied, setCopied] = useState(false);

  const useLyrics = mode === 'lyrics' && lyrics?.lines?.length > 0;
  const plan = useMemo(() => buildPlan(kit, { length, bpm: tempo?.bpm, lyrics: useLyrics ? lyrics : null }), [kit, length, tempo, useLyrics, lyrics]);

  const commitLyrics = (text) => {
    if (!songKey) return;
    const changed = text !== (lyrics?.text || '');
    setLyrics(saveLyrics(songKey, changed ? { text, times: null } : { text }));
  };
  const onSynced = ({ songStart: ss, times }) => {
    setSongStart(ss);
    setLyrics(saveLyrics(songKey, { text: lyricsText, songStart: ss, times }));
  };
  const usedClips = useMemo(() => [...new Set(plan.rows.map(r => r.clip))].map(i => plan.clips[i]), [plan]);

  const analyse = async (file, start = songStart) => {
    if (!file) return;
    setAnalysing(true); setTempoErr('');
    try { setTempo(await findTempo(file, Number(start) || 0)); }
    catch { setTempo(null); setTempoErr('Couldn\'t read that audio file — the plan uses even timing instead.'); }
    finally { setAnalysing(false); }
  };

  const copy = () => {
    navigator.clipboard?.writeText(planText(kit, plan, Number(songStart) || 0))
      .then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => {});
  };

  return (
    <div className="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-3.5 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-cyan-300 uppercase tracking-widest">Edit plan for VN</p>
        <button onClick={copy} className="text-[11px] font-semibold text-white/60 flex items-center gap-1">
          {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />} Copy plan
        </button>
      </div>

      {songKey && (
        <div className="flex gap-1.5">
          {[{ id: 'lyrics', label: '🎵 Song lyrics' }, { id: 'story', label: '✍️ Story lines' }].map(m => (
            <button key={m.id} onClick={() => setMode(m.id)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border ${mode === m.id ? 'bg-cyan-500/20 border-cyan-500/50 text-white' : 'bg-white/5 border-white/10 text-white/50'}`}>{m.label}</button>
          ))}
        </div>
      )}

      {mode === 'lyrics' && songKey && (
        <div className="space-y-1.5">
          <textarea value={lyricsText} rows={5}
            onChange={e => setLyricsText(e.target.value)} onBlur={e => commitLyrics(e.target.value)}
            placeholder={'Type the lyric lines you\'ll show — one per line.\nJust the hook you\'re using (4–8 lines), in Gurmukhi or Roman.'}
            className="input-field text-sm w-full leading-relaxed" />
          <p className="text-[10px] text-white/35">The app doesn't download lyrics — type the part of the song you're using. Saved for this song on your phone.{!lyrics?.lines?.length && ' Until you add lyrics, the plan below uses the story lines.'}</p>
          {lyrics?.lines?.length > 0 && !song && (
            <p className="text-[11px] text-pink-200/80">Choose the song below to time each line exactly to when it's sung.</p>
          )}
        </div>
      )}

      <div className={`flex gap-1.5 ${plan.synced ? 'hidden' : ''}`}>
        {LENGTHS.map(s => (
          <button key={s} onClick={() => setLength(s)}
            className={`flex-1 py-1.5 rounded-lg text-xs font-semibold border ${length === s ? 'bg-cyan-500/20 border-cyan-500/50 text-white' : 'bg-white/5 border-white/10 text-white/50'}`}>{s}s</button>
        ))}
      </div>

      <div>
        <label className={`flex items-center gap-2 p-2 rounded-xl border border-dashed cursor-pointer ${song ? 'border-green-500/40 bg-green-500/5' : 'border-white/15 bg-black/20'}`}>
          {analysing ? <Loader2 className="w-4 h-4 animate-spin text-white/50" /> : <Music className={`w-4 h-4 ${song ? 'text-green-400' : 'text-white/40'}`} />}
          <span className="text-xs text-white/70 truncate flex-1">
            {song ? (tempo ? `${song.name} · ~${tempo.bpm} BPM — cuts land on the beat` : song.name) : 'Optional: choose the song — the plan cuts on its beat'}
          </span>
          <input type="file" accept="audio/*" className="hidden"
            onChange={e => { const f = e.target.files?.[0] || null; setSong(f); setTempo(null); analyse(f); }} />
        </label>
        {song && (
          <div className="flex items-center gap-2 mt-1.5 text-xs text-white/40">
            Song starts at
            <input type="number" inputMode="numeric" min="0" value={songStart}
              onChange={e => setSongStart(e.target.value)} onBlur={() => analyse(song)}
              className="input-field text-sm w-16 py-1" />
            sec (the hook)
          </div>
        )}
        {tempoErr && <p className="text-[11px] text-amber-300 mt-1">{tempoErr}</p>}
      </div>

      {useLyrics && song && (
        <TapSync song={song} songStart={songStart} lines={lyrics.lines} synced={plan.synced} onDone={onSynced} />
      )}

      <div className="space-y-1.5">
        {plan.rows.map(r => (
          <div key={r.i} className="flex gap-2 rounded-xl bg-black/25 border border-white/5 p-2">
            <div className="w-16 flex-shrink-0">
              <p className="text-[11px] font-bold text-white tabular-nums">{r.from}</p>
              <p className="text-[10px] text-white/35 tabular-nums">→ {r.to}</p>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white leading-snug">{r.line}</p>
              <p className="text-[10px] text-cyan-300/70 mt-0.5">Clip {r.clip + 1}{r.sameClip ? ' (keep going)' : ''} · {r.clipTerm}</p>
            </div>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-white/40 leading-snug">
        Total {plan.total.toFixed(1)}s{plan.synced ? ' · timed to your taps' : plan.bpm ? ` · each line = ${plan.beatsPerLine} beats` : ''}. In VN: add the clips in order, add the song{Number(songStart) ? ` from ${songStart}s` : ''}, then one text per line at these times. White text, soft shadow, lower-middle of the screen.
        {kit.firstFrame && <> First second: <span className="text-white/60">{kit.firstFrame}</span></>}
      </p>

      <Clips key={usedClips.join('|')} terms={usedClips} />
    </div>
  );
}
