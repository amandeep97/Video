// Shared "post it" panel: share the video to YouTube / Instagram with the title or
// caption already copied, plus description, pinned comment and a plain download.
import { useState, useEffect, useMemo } from 'react';
import { Share2, Youtube, Instagram, Check, Copy, AlertCircle, Download } from 'lucide-react';

export function useCopy() {
  const [copied, setCopied] = useState('');
  const copy = (text, label) => {
    navigator.clipboard?.writeText(text).then(() => { setCopied(label); setTimeout(() => setCopied(''), 1800); }).catch(() => {});
  };
  return [copied, copy];
}

export function CopyRow({ label, text, copied, copy, id }) {
  return (
    <button onClick={() => copy(text, id)}
      className="flex-1 py-2 rounded-xl text-xs font-semibold bg-white/5 border border-white/10 text-white/70 flex items-center justify-center gap-1.5">
      {copied === id ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />} {label}
    </button>
  );
}

// ── posting ─────────────────────────────────────────────────────────────────
export function PostVideo({ blob, an, fileBase }) {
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
