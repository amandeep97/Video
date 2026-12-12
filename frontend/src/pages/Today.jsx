import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Video, Key, Flame, Radar, Library as LibraryIcon, Youtube, Instagram, Film, Send,
  ChevronRight, Target, Zap, Rocket, TestTube2, FlaskConical,
  MapPin, TrendingUp, Scissors, Sparkles, AlertCircle, BarChart3, Check, CandlestickChart, Gamepad2, Clapperboard,
} from 'lucide-react';
import ApiKeyModal from '../components/ApiKeyModal.jsx';
import MoveData from '../components/MoveData.jsx';
import { hasValidKey } from '../services/api.js';
import { getKits, getStats, getMoodPreference, getInsights, STATUS } from '../services/kits.js';
import { getYtKey } from '../services/youtube.js';

const ALL_TOOLS = [
  { icon: CandlestickChart, label: 'Market Analysis', desc: 'Trading Shorts: India, US, forex, crypto', route: '/market', grad: 'from-emerald-500 to-teal-600' },
  { icon: Gamepad2,     label: 'Chart Game',        desc: 'UP or DOWN? daily Shorts', route: '/game',     grad: 'from-amber-400 to-orange-600' },
  { icon: Clapperboard, label: 'More Shorts',       desc: 'Race · $1,000 If · Guess · Recovery · Story', route: '/shorts', grad: 'from-sky-400 to-indigo-600' },
  { icon: Radar,        label: 'AI Producer',       desc: 'What to make today',      route: '/producer',  grad: 'from-orange-500 to-pink-600' },
  { icon: LibraryIcon,  label: 'My Content',        desc: 'Saved kits & videos',     route: '/library',   grad: 'from-violet-500 to-purple-600' },
  { icon: Scissors,     label: 'Video Editor',      desc: 'Edit your videos',        route: '/editor',    grad: 'from-violet-400 to-purple-600' },
  { icon: Sparkles,     label: 'AI Video Creator',  desc: 'Topic → full video (old home)', route: '/classic', grad: 'from-brand-500 to-purple-600' },
  { icon: Youtube,      label: 'YouTube Studio',    desc: 'Spy + analyze + titles',  route: '/youtube',   grad: 'from-red-500 to-red-600' },
  { icon: Instagram,    label: 'Reel Insights',     desc: 'Analyze your reels',      route: '/insights',  grad: 'from-pink-500 to-orange-500' },
  { icon: Zap,          label: 'Growth Tools',      desc: 'Hooks & Shorts scripts',  route: '/tools',     grad: 'from-cyan-400 to-blue-500' },
  { icon: Rocket,       label: 'Launch Kit',        desc: 'Keywords & 30-day plan',  route: '/launch',    grad: 'from-sky-400 to-indigo-500' },
  { icon: TestTube2,    label: 'Script Lab',        desc: 'DNA clone & angles',      route: '/scriptlab', grad: 'from-rose-400 to-pink-600' },
  { icon: FlaskConical, label: 'Alchemy Lab',       desc: 'Viral content angles',    route: '/alchemy',   grad: 'from-amber-400 to-orange-500' },
  { icon: MapPin,       label: 'Trend Intel',       desc: 'Live trending topics',    route: '/trends',    grad: 'from-orange-400 to-red-500' },
  { icon: TrendingUp,   label: 'Algorithm Cracker', desc: 'Beat the algorithm',      route: '/viral',     grad: 'from-green-400 to-emerald-600' },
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

        {/* Trading channel */}
        <button onClick={() => navigate('/market')}
          className="w-full text-left rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/15 to-teal-500/5 p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-500/20 flex items-center justify-center flex-shrink-0"><CandlestickChart className="w-5 h-5 text-emerald-300" /></div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">Trading channel</p>
            <p className="text-sm font-bold text-white">Make today's market Short</p>
            <p className="text-xs text-white/40">NIFTY · S&amp;P 500 · Gold · Bitcoin: type 4 numbers, get levels, scorecard, video and title</p>
          </div>
          <ChevronRight className="w-5 h-5 text-white/30" />
        </button>

        {/* Chart game */}
        <button onClick={() => navigate('/game')}
          className="w-full text-left rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/15 to-orange-500/5 p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/20 flex items-center justify-center flex-shrink-0"><Gamepad2 className="w-5 h-5 text-amber-300" /></div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-300">Chart game</p>
            <p className="text-sm font-bold text-white">Make today's UP or DOWN? Short</p>
            <p className="text-xs text-white/40">A real chart with the name hidden. Viewers guess, then the answer appears. One tap.</p>
          </div>
          <ChevronRight className="w-5 h-5 text-white/30" />
        </button>

        {/* More Shorts: market race, $1,000 if, guess the market */}
        <button onClick={() => navigate('/shorts')}
          className="w-full text-left rounded-2xl border border-sky-500/30 bg-gradient-to-br from-sky-500/15 to-indigo-500/5 p-4 flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-sky-500/20 flex items-center justify-center flex-shrink-0"><Clapperboard className="w-5 h-5 text-sky-300" /></div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-sky-300">More Shorts</p>
            <p className="text-sm font-bold text-white">🏁 Market Race · 💰 $1,000 If · 🤔 Guess the Market · ⏰ Recovery Clock · 📖 Story</p>
            <p className="text-xs text-white/40">Real long-term prices turned into races, what-ifs, guessing games, recovery clocks and market stories. One tap.</p>
          </div>
          <ChevronRight className="w-5 h-5 text-white/30" />
        </button>

        {/* All tools — every tool from before, always visible */}
        <p className="text-xs text-white/30 uppercase tracking-widest font-semibold pt-1">All tools</p>
        <div className="grid grid-cols-2 gap-2.5">
          {ALL_TOOLS.map(t => (
            <button key={t.route} onClick={() => navigate(t.route)}
              className="text-left rounded-2xl border border-white/10 bg-white/5 hover:bg-white/10 p-3.5 transition-all">
              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${t.grad} flex items-center justify-center mb-2`}>
                <t.icon className="w-4.5 h-4.5 text-white" />
              </div>
              <p className="text-sm font-bold text-white">{t.label}</p>
              <p className="text-xs text-white/40">
                {t.route === '/library' && stats.todo ? `${stats.todo} to make · ${stats.made} to post` : t.desc}
              </p>
            </button>
          ))}
        </div>

        <MoveData />
      </div>

      {showKey && <ApiKeyModal onClose={() => setShowKey(false)} />}
    </div>
  );
}
