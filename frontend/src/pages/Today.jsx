import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Video, Key, Flame, Radar, Library as LibraryIcon, Youtube, Instagram, Film, Send,
  ChevronRight, ChevronDown, ChevronUp, Target, Zap, Rocket, TestTube2, FlaskConical,
  MapPin, TrendingUp, Scissors, Sparkles, AlertCircle, BarChart3, Check,
} from 'lucide-react';
import ApiKeyModal from '../components/ApiKeyModal.jsx';
import { hasValidKey } from '../services/api.js';
import { getKits, getStats, getMoodPreference, getInsights, STATUS } from '../services/kits.js';
import { getYtKey } from '../services/youtube.js';

const MORE_TOOLS = [
  { icon: Zap,          label: 'Growth Tools',      desc: 'Hooks & Shorts scripts',  route: '/tools' },
  { icon: Rocket,       label: 'Launch Kit',        desc: 'Keywords & 30-day plan',  route: '/launch' },
  { icon: TestTube2,    label: 'Script Lab',        desc: 'DNA clone & angles',      route: '/scriptlab' },
  { icon: FlaskConical, label: 'Alchemy Lab',       desc: 'Viral content angles',    route: '/alchemy' },
  { icon: MapPin,       label: 'Trend Intel',       desc: 'Live trending topics',    route: '/trends' },
  { icon: TrendingUp,   label: 'Algorithm Cracker', desc: 'Beat the algorithm',      route: '/viral' },
  { icon: Scissors,     label: 'Video Editor',      desc: 'Edit your own clips',     route: '/editor' },
  { icon: Sparkles,     label: 'Explainer maker',   desc: 'Topic → narrated video',  route: '/classic' },
];

function Step({ n, label, value, active, done }) {
  return (
    <div className={`flex-1 rounded-xl border p-2 text-center ${active ? 'border-brand-500/50 bg-brand-500/10' : 'border-white/10 bg-white/5'}`}>
      <p className={`text-[10px] font-bold uppercase tracking-wider ${active ? 'text-brand-300' : 'text-white/35'}`}>{n}. {label}</p>
      <p className="text-sm font-black text-white mt-0.5 flex items-center justify-center gap-1">
        {done ? <Check className="w-3.5 h-3.5 text-green-400" /> : null}{value}
      </p>
    </div>
  );
}

export default function Today() {
  const navigate = useNavigate();
  const [showKey, setShowKey] = useState(false);
  const [more, setMore] = useState(false);

  const kits = getKits();
  const stats = getStats();
  const pref = getMoodPreference();
  const insights = getInsights();
  const aiReady = hasValidKey();
  const ytReady = !!getYtKey();

  // Oldest first — finish what's been waiting longest.
  const readyToPost = kits.filter(k => k.status === STATUS.MADE).at(-1);
  const toMake = kits.filter(k => k.status === STATUS.TODO).at(-1);
  const toLog = kits.filter(k => k.status === STATUS.POSTED && !k.results).length;

  const activeStep = readyToPost ? 3 : toMake ? 2 : 1;

  return (
    <div className="min-h-screen bg-dark-950 bg-grid">
      <nav className="sticky top-0 z-40 bg-dark-950/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-2xl mx-auto px-4 h-16 flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-brand-500 to-purple-600 flex items-center justify-center shadow-lg shadow-brand-500/30">
            <Video className="w-5 h-5 text-white" />
          </div>
          <span className="text-xl font-black gradient-text tracking-tight flex-1">VideoAI</span>
          {stats.streak > 0 && (
            <span className={`flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-xl border ${stats.postedToday ? 'border-orange-500/40 bg-orange-500/15 text-orange-300' : 'border-white/10 bg-white/5 text-white/60'}`}>
              <Flame className="w-3.5 h-3.5" /> {stats.streak}
            </span>
          )}
          <button onClick={() => setShowKey(true)} title="AI key settings"
            className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-all ${aiReady ? 'bg-white/5 border-white/10 text-white/60' : 'bg-amber-500/15 border-amber-500/40 text-amber-300'}`}>
            <Key className="w-4 h-4" />
          </button>
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-4 py-5 space-y-4">
        <div>
          <h1 className="text-2xl font-black text-white">Today</h1>
          <p className="text-sm text-white/40">
            {stats.postedToday
              ? `Posted today ✓ — ${stats.streak} day streak. Batch tomorrow's while you're here.`
              : stats.streak > 0
                ? `Post today to keep your ${stats.streak} day streak alive.`
                : 'Find a trend, make the video, post it — all from here.'}
          </p>
        </div>

        {/* Setup warnings */}
        {(!aiReady || !ytReady) && (
          <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3 space-y-2">
            <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5"><AlertCircle className="w-4 h-4" /> One-time setup</p>
            {!aiReady && (
              <button onClick={() => setShowKey(true)} className="w-full text-left text-xs text-white/70 flex items-center gap-2">
                <Key className="w-3.5 h-3.5 text-amber-300" /> Add a free AI key — it writes your kits and scenes <ChevronRight className="w-3.5 h-3.5 ml-auto" />
              </button>
            )}
            {!ytReady && (
              <button onClick={() => navigate('/youtube')} className="w-full text-left text-xs text-white/70 flex items-center gap-2">
                <Youtube className="w-3.5 h-3.5 text-amber-300" /> Add a free YouTube key — it finds this week's trends <ChevronRight className="w-3.5 h-3.5 ml-auto" />
              </button>
            )}
          </div>
        )}

        {/* Pipeline */}
        <div className="flex gap-1.5">
          <Step n={1} label="Find" value={kits.length} active={activeStep === 1} />
          <Step n={2} label="Make" value={stats.todo} active={activeStep === 2} />
          <Step n={3} label="Post" value={stats.made} active={activeStep === 3} done={stats.postedToday} />
          <Step n={4} label="Learn" value={insights.logged || 0} />
        </div>

        {/* Next action */}
        {readyToPost ? (
          <button onClick={() => navigate(`/make/${readyToPost.id}`)}
            className="w-full text-left rounded-2xl border border-green-500/30 bg-gradient-to-br from-green-500/15 to-emerald-500/5 p-4 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-green-500/20 flex items-center justify-center flex-shrink-0"><Send className="w-5 h-5 text-green-300" /></div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-green-300">Ready to post</p>
              <p className="text-sm font-bold text-white truncate">{readyToPost.song}</p>
              <p className="text-xs text-white/40">Video's made — share it to YouTube or Instagram</p>
            </div>
            <ChevronRight className="w-5 h-5 text-white/30" />
          </button>
        ) : toMake ? (
          <button onClick={() => navigate(`/make/${toMake.id}`)}
            className="w-full text-left rounded-2xl border border-pink-500/30 bg-gradient-to-br from-orange-500/15 to-pink-500/10 p-4 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-pink-500/20 flex items-center justify-center flex-shrink-0"><Film className="w-5 h-5 text-pink-300" /></div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-pink-300">Next to make</p>
              <p className="text-sm font-bold text-white truncate">{toMake.song}</p>
              <p className="text-xs text-white/40">{toMake.kit?.mood ? `${toMake.kit.mood} · ` : ''}tap to make the AI video</p>
            </div>
            <ChevronRight className="w-5 h-5 text-white/30" />
          </button>
        ) : (
          <button onClick={() => navigate('/producer')}
            className="w-full text-left rounded-2xl border border-orange-500/30 bg-gradient-to-br from-orange-500/15 to-pink-500/10 p-4 flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-orange-500/20 flex items-center justify-center flex-shrink-0"><Radar className="w-5 h-5 text-orange-300" /></div>
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-orange-300">Start here</p>
              <p className="text-sm font-bold text-white">Find today's trend</p>
              <p className="text-xs text-white/40">Songs several creators are remaking this week</p>
            </div>
            <ChevronRight className="w-5 h-5 text-white/30" />
          </button>
        )}

        {/* Learning */}
        <button onClick={() => navigate(pref ? '/producer' : toLog ? '/library' : '/youtube')}
          className="w-full text-left rounded-2xl border border-white/10 bg-white/5 p-3 flex gap-2.5 items-start">
          {pref ? <Target className="w-4 h-4 text-green-400 flex-shrink-0 mt-0.5" /> : <BarChart3 className="w-4 h-4 text-white/40 flex-shrink-0 mt-0.5" />}
          <p className="text-xs text-white/55 leading-snug flex-1">
            {pref ? (
              <>Your <b className="text-white capitalize">{pref.best}</b> reels get <b className="text-white">{pref.lift}×</b> the views of <span className="capitalize">{pref.weak}</span> — trends are picked for that.</>
            ) : toLog ? (
              <>{toLog} posted {toLog === 1 ? 'reel needs' : 'reels need'} results logged — that's how picks get smarter.</>
            ) : insights.ready ? (
              <>No mood is clearly winning yet — keep posting and counting results.</>
            ) : (
              <>Count {insights.need} more posted {insights.need === 1 ? 'video' : 'videos'} (YouTube Studio or My Content) and the app starts picking the moods that work for you.</>
            )}
          </p>
          <ChevronRight className="w-4 h-4 text-white/25 flex-shrink-0" />
        </button>

        {/* Main tools */}
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { icon: Radar,       label: 'AI Producer',    desc: 'What to make today',  route: '/producer', grad: 'from-orange-500 to-pink-600' },
            { icon: LibraryIcon, label: 'My Content',     desc: stats.todo ? `${stats.todo} to make · ${stats.made} to post` : 'Saved kits & videos', route: '/library', grad: 'from-violet-500 to-purple-600' },
            { icon: Youtube,     label: 'YouTube Studio', desc: 'Your results & spy',  route: '/youtube',  grad: 'from-red-500 to-red-600' },
            { icon: Instagram,   label: 'Reel Insights',  desc: 'Analyze your reels',  route: '/insights', grad: 'from-pink-500 to-orange-500' },
          ].map(t => (
            <button key={t.route} onClick={() => navigate(t.route)}
              className="text-left rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 p-3.5 transition-all">
              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${t.grad} flex items-center justify-center mb-2`}>
                <t.icon className="w-4.5 h-4.5 text-white" />
              </div>
              <p className="text-sm font-bold text-white">{t.label}</p>
              <p className="text-xs text-white/40">{t.desc}</p>
            </button>
          ))}
        </div>

        {/* More tools */}
        <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
          <button onClick={() => setMore(m => !m)} className="w-full p-3.5 flex items-center justify-between text-sm font-semibold text-white/60">
            More tools
            {more ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
          {more && (
            <div className="border-t border-white/5">
              {MORE_TOOLS.map(t => (
                <button key={t.route} onClick={() => navigate(t.route)}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-white/5 text-left">
                  <t.icon className="w-4 h-4 text-white/40" />
                  <span className="text-sm text-white/80 flex-1">{t.label}</span>
                  <span className="text-xs text-white/30">{t.desc}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {showKey && <ApiKeyModal onClose={() => setShowKey(false)} />}
    </div>
  );
}
