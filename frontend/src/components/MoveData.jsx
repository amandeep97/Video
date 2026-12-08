import { useState } from 'react';
import { Copy, Check, Upload, ChevronDown, ChevronUp } from 'lucide-react';

// iPhone keeps a Home Screen app's data separate from Safari's, so moving
// between them needs a copy → paste. Covers kits, lyrics, results, settings
// and keys (the user's own, copied only to their own clipboard). Pictures
// and finished videos are not included.
const KEYS = /^(reel_|mkt_|cg_|ai_|yt_|ig_|voice_|videoai_|pexels_key|pixabay_key|fal_api_key|replicate_key|backend_url|elevenlabs_|did_api_key|hf_token|freesound_api_key|jamendo_client_id)/;

function snapshot() {
  const out = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (KEYS.test(k)) out[k] = localStorage.getItem(k);
  }
  return out;
}

export default function MoveData() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');

  const copy = () => {
    const data = JSON.stringify({ videoai: 1, at: Date.now(), data: snapshot() });
    navigator.clipboard?.writeText(data).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); })
      .catch(() => setMsg('Couldn\'t copy — try again.'));
  };

  const restore = () => {
    try {
      const parsed = JSON.parse(text.trim());
      if (!parsed?.videoai || typeof parsed.data !== 'object') throw new Error();
      let n = 0;
      for (const [k, v] of Object.entries(parsed.data)) {
        if (KEYS.test(k) && typeof v === 'string') { localStorage.setItem(k, v); n++; }
      }
      setMsg(`Restored ${n} items — reloading…`);
      setTimeout(() => window.location.reload(), 800);
    } catch { setMsg('That doesn\'t look like a VideoAI backup. Copy it again and paste the whole thing.'); }
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
      <button onClick={() => setOpen(o => !o)} className="w-full p-3.5 flex items-center justify-between text-sm text-white/60">
        <span>📲 Move my data (Safari ↔ Home Screen app)</span>
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
      </button>
      {open && (
        <div className="px-3.5 pb-3.5 space-y-2.5">
          <p className="text-[11px] text-white/45 leading-snug">
            iPhone keeps the Home Screen app's data separate from Safari. Here (where your data is) tap <b className="text-white/70">Copy backup</b>, then open the other one and paste it below. Includes kits, lyrics, results and your keys — not pictures or finished videos.
          </p>
          <button onClick={copy} className="w-full py-2.5 rounded-xl text-xs font-semibold bg-brand-500/20 border border-brand-500/40 text-white flex items-center justify-center gap-1.5">
            {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />} {copied ? 'Copied — now paste it in the other one' : 'Copy backup'}
          </button>
          <textarea value={text} onChange={e => setText(e.target.value)} rows={3}
            placeholder="Paste a backup here to restore it" className="input-field text-xs w-full" />
          <button onClick={restore} disabled={!text.trim()}
            className="w-full py-2.5 rounded-xl text-xs font-semibold bg-white/5 border border-white/10 text-white/70 flex items-center justify-center gap-1.5 disabled:opacity-40">
            <Upload className="w-3.5 h-3.5" /> Restore from backup
          </button>
          {msg && <p className="text-[11px] text-amber-300">{msg}</p>}
          <p className="text-[10px] text-white/30">The backup contains your API keys — only paste it into your own phone.</p>
        </div>
      )}
    </div>
  );
}
