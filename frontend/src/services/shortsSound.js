// Synthesised soundtracks for the other Shorts (Market Race, $1,000 If, Guess the Market).
// No samples, so no copyright: every sound is made from sine waves and filtered noise,
// the same way as the Chart Game music. A score is a list of sounds at set times.
import { rand } from './chartGame.js';

export function makeMixer(total, sr = 44100) {
  const N = Math.round(total * sr);
  const L = new Float32Array(N), R = new Float32Array(N);
  const r = rand(11);
  const len = d => Math.max(1, Math.floor(d * sr));
  const noise = n => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = (r() + r() + r() - 1.5) * 1.4; return x; };
  const biquad = (x, type, f, q = 0.707) => {
    f = Math.min(f, sr * 0.45);
    const w = 2 * Math.PI * f / sr, cw = Math.cos(w), al = Math.sin(w) / (2 * q);
    let b0, b1, b2;
    if (type === 'lp') { b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = b0; }
    else if (type === 'hp') { b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = b0; }
    else { b0 = al; b1 = 0; b2 = -al; }
    const a0 = 1 + al, a1 = -2 * cw, a2 = 1 - al;
    const y = new Float32Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < x.length; i++) { const v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
    return y;
  };
  const norm = x => { let mx = 1e-9; for (let i = 0; i < x.length; i++) mx = Math.max(mx, Math.abs(x[i])); for (let i = 0; i < x.length; i++) x[i] /= mx; return x; };
  const add = (sig, t0, gain = 1, pan = 0) => {
    const i0 = Math.round(t0 * sr); if (i0 >= N || i0 < 0) return;
    const a = (pan + 1) * Math.PI / 4, gl = gain * Math.cos(a) * Math.SQRT2, gr = gain * Math.sin(a) * Math.SQRT2;
    const n = Math.min(sig.length, N - i0);
    for (let i = 0; i < n; i++) { L[i0 + i] += sig[i] * gl; R[i0 + i] += sig[i] * gr; }
  };
  const cache = new Map();
  const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

  const kick = ({ f0 = 130, f1 = 45, sweep = 0.09, decay = 0.22, d = 0.6 } = {}) => once(`k${f0}${f1}${sweep}${decay}${d}`, () => {
    const n = len(d), out = new Float32Array(n);
    let nz = noise(n); for (let i = 0; i < n; i++) nz[i] *= Math.exp(-i / sr / 0.004);
    nz = norm(biquad(biquad(nz, 'hp', 1500), 'hp', 1500));
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (f1 + (f0 - f1) * Math.exp(-t / sweep)) / sr; out[i] = Math.sin(ph) * Math.exp(-t / decay) * Math.min(1, t / 0.002) + nz[i] * 0.15; }
    return out;
  });
  const hat = (d = 0.05) => once(`h${d}`, () => { const n = len(d); const x = norm(biquad(biquad(noise(n), 'hp', 7000), 'hp', 7000)); for (let i = 0; i < n; i++) x[i] *= Math.exp(-i / sr / 0.012); return x; });
  const snare = () => once('sn', () => {
    const n = len(0.3), x = norm(biquad(noise(n), 'bp', 1800, 0.8));
    for (let i = 0; i < n; i++) { const t = i / sr; x[i] = x[i] * Math.exp(-t / 0.07) + 0.5 * Math.sin(2 * Math.PI * 190 * t) * Math.exp(-t / 0.05); }
    return x;
  });
  const tick = (freq, d = 0.06) => once(`t${freq}`, () => { const n = len(d); const x = noise(n); for (let i = 0; i < n; i++) x[i] *= Math.exp(-i / sr / 0.006); return norm(biquad(x, 'bp', freq, 1.2)); });
  const blip = freq => { const n = len(0.07), x = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / sr; x[i] = Math.sin(2 * Math.PI * freq * t) * Math.min(1, t / 0.002) * Math.exp(-t / 0.025); } return x; };
  const beep = (freq, d = 0.2) => once(`b${freq}`, () => { const n = len(d), x = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / sr; x[i] = (Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(4 * Math.PI * freq * t)) * Math.min(1, t / 0.005) * Math.exp(-t / 0.09); } return x; });
  const boom = (d = 2.2, decay = 0.7) => once(`B${d}${decay}`, () => {
    const n = len(d), x = new Float32Array(n);
    const lowN = norm(biquad(biquad(noise(n), 'lp', 500), 'lp', 500)), crack = norm(biquad(biquad(noise(n), 'hp', 2000), 'hp', 2000));
    let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; ph += 2 * Math.PI * (30 + 110 * Math.exp(-t / 0.25)) / sr; x[i] = Math.sin(ph) * Math.exp(-t / decay) + lowN[i] * Math.exp(-t / 0.35) * 0.5 + crack[i] * Math.exp(-t / 0.05) * 0.25; }
    return x;
  });
  const riser = d => {
    const n = len(d), x = new Float32Array(n);
    const air = norm(biquad(biquad(noise(n), 'hp', 1500), 'lp', 9000)); let ph = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, u = t / d; ph += 2 * Math.PI * 250 * Math.pow(4, u) / sr; x[i] = (Math.sin(ph) * 0.5 + 0.6 * air[i]) * u * u; }
    return x;
  };
  const whoosh = (d = 0.6) => {
    const n = len(d), x = norm(biquad(noise(n), 'bp', 900, 0.6));
    for (let i = 0; i < n; i++) { const u = i / n; x[i] *= Math.sin(Math.PI * u) * Math.sin(Math.PI * u); }
    return x;
  };
  const chord = (freqs, d = 2.0, decay = 0.7) => {
    const n = len(d), x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / sr; let v = 0;
      for (const fr of freqs) for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * fr * h * t + h) / Math.pow(h, 1.3);
      x[i] = Math.tanh(0.5 * v) * Math.min(1, t / 0.012) * Math.exp(-t / decay);
    }
    return x;
  };
  const ding = (freq, d = 1.4) => once(`d${freq}${d}`, () => {
    const n = len(d), x = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / sr;
      x[i] = (Math.sin(2 * Math.PI * freq * t) + 0.4 * Math.sin(2 * Math.PI * 2.01 * freq * t) * Math.exp(-t / 0.3) + 0.2 * Math.sin(2 * Math.PI * 3.02 * freq * t) * Math.exp(-t / 0.15))
        * Math.exp(-t / 0.55) * Math.min(1, t / 0.003);
    }
    return x;
  });
  const pad = (d, fs = [55, 82.41, 110.0, 164.81]) => {
    const n = len(d), x = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = i / sr; let v = 0; fs.forEach((f, j) => { v += Math.sin(2 * Math.PI * f * t + j); }); x[i] = v * (0.7 + 0.3 * Math.sin(2 * Math.PI * 0.25 * t)) * Math.min(1, t / 1.0) * Math.min(1, (d - t) / 0.6); }
    return x;
  };
  const bass = (freq, d = 0.45) => { const n = len(d), x = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / sr; x[i] = Math.tanh(1.6 * Math.sin(2 * Math.PI * freq * t)) * Math.min(1, t / 0.01) * Math.exp(-t / 0.22); } return x; };

  // fade into the loop point, soft clip, normalise
  const master = loopAt => {
    const i0 = Math.round(loopAt * sr);
    let peak = 1e-9; const k = Math.tanh(1.2);
    for (let i = 0; i < N; i++) {
      const fade = i < i0 ? 1 : Math.pow(1 - (i - i0) / (N - i0), 1.5);
      L[i] = Math.tanh(1.2 * L[i] * fade) / k; R[i] = Math.tanh(1.2 * R[i] * fade) / k;
      peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    }
    const g = 0.89 / peak;
    for (let i = 0; i < N; i++) { L[i] *= g; R[i] *= g; }
    return { L, R, sampleRate: sr };
  };
  return { add, kick, hat, snare, tick, blip, beep, boom, riser, whoosh, chord, ding, pad, bass, master, sr };
}

const MAJ = [110.0, 138.59, 164.81, 220.0], MIN = [110.0, 130.81, 164.81, 220.0];

// Market Race: a driving beat for the race, a hit on every lead change, a boom for the winner.
export function raceScore(m, sr) {
  const T = m.T, x = makeMixer(T.total, sr);
  x.add(x.pad(T.end + 0.5), 0, 0.03);
  x.add(x.whoosh(0.7), 0.05, 0.25);
  const beat = 60 / 128;
  const roots = [55, 55, 65.41, 49];
  for (let t0 = T.go, j = 0; t0 < T.end - 0.05; t0 += beat, j++) {
    const p = (t0 - T.go) / (T.end - T.go);
    x.add(x.kick(), t0, 0.32 + 0.18 * p);
    x.add(x.hat(), t0 + beat / 2, 0.05 + 0.05 * p, 0.3);
    if (j % 2 === 1) x.add(x.snare(), t0, 0.12 + 0.08 * p, -0.1);
    x.add(x.bass(roots[Math.floor(j / 8) % 4]), t0, 0.11);
  }
  x.add(x.riser(2.2), T.end - 2.2, 0.2);
  for (const t of m.leadTimes) { x.add(x.ding(1318.5, 0.9), t, 0.13); x.add(x.kick({ f0: 160, decay: 0.25 }), t, 0.3); }
  x.add(x.boom(), T.end, 0.85);
  x.add(x.chord(MAJ, 2.4, 0.9), T.end + 0.05, 0.28);
  x.add(x.ding(1568), T.lesson, 0.24);
  x.add(x.ding(1046.5, 1.0), T.cta, 0.2); x.add(x.ding(1568, 1.2), T.cta + 0.12, 0.2);
  return x.master(T.loop);
}

// $1,000 If: ticks that rise with the money, a boom at the result.
export function thousandScore(m, sr) {
  const T = m.T, x = makeMixer(T.total, sr);
  x.add(x.pad(T.final + 0.5, m.up ? [55, 82.41, 110, 164.81] : [49, 73.42, 98, 146.83]), 0, 0.035);
  x.add(x.whoosh(0.7), 0.05, 0.25);
  x.add(x.ding(1046.5, 0.9), 0.7, 0.14);
  const beat = 60 / 120;
  for (let t0 = T.go, j = 0; t0 < T.end - 0.05; t0 += beat, j++) {
    const p = (t0 - T.go) / (T.end - T.go);
    x.add(x.kick(), t0, 0.3 + 0.15 * p);
    x.add(x.hat(), t0 + beat / 2, 0.05 + 0.04 * p, 0.3);
  }
  // money ticks: pitch follows the value (log), 8 a second
  for (let t0 = T.go; t0 < T.end; t0 += 0.125) {
    const v = m.valueAt(m.uAt(t0));
    const f = 700 * Math.pow(2, Math.max(-1.2, Math.min(2.2, Math.log10(v / 1000) * 0.9)));
    x.add(x.blip(f), t0, 0.07, Math.sin(t0 * 3) * 0.3);
  }
  x.add(x.riser(2.0), T.end - 2.0, 0.18);
  x.add(x.boom(), T.final, 0.85);
  x.add(x.chord(m.up ? MAJ : MIN, 2.4, 0.9), T.final + 0.05, 0.28);
  x.add(x.ding(1568), T.lesson, 0.24);
  x.add(x.ding(1046.5, 1.0), T.cta, 0.2); x.add(x.ding(1568, 1.2), T.cta + 0.12, 0.2);
  return x.master(T.loop);
}

// Guess the Market: beat while the chart draws, clock + 3-2-1, boom at the answer.
export function guessScore(m, sr) {
  const T = m.T, x = makeMixer(T.total, sr);
  x.add(x.pad(T.reveal + 0.3), 0, 0.035);
  x.add(x.whoosh(0.7), 0.05, 0.25);
  const beat = 0.5;
  for (let t0 = T.draw0; t0 < T.count - 0.05; t0 += beat) {
    const p = (t0 - T.draw0) / (T.count - T.draw0);
    x.add(x.kick(), t0, 0.32 + 0.2 * p);
    x.add(x.hat(), t0 + beat / 2, 0.05 + 0.04 * p, 0.3);
  }
  m.optTimes.forEach((t, i) => x.add(x.ding(880 * Math.pow(2, i / 12 * 2), 0.5), t, 0.1, i % 2 ? 0.3 : -0.3));
  for (let t0 = T.count + 0.1, j = 0; t0 < T.reveal - 0.2; t0 += 0.5, j++) x.add(x.tick(j % 2 === 0 ? 3200 : 2400), t0, 0.16, j % 2 === 0 ? -0.45 : 0.45);
  [880, 880, 1320].forEach((f, i) => x.add(x.beep(f), T.count + i, 0.32));
  x.add(x.boom(), T.reveal, 0.9);
  x.add(x.chord(MAJ, 2.4, 0.9), T.reveal + 0.05, 0.3);
  x.add(x.ding(1568), T.fact, 0.24);
  x.add(x.ding(1046.5, 1.0), T.cta, 0.2); x.add(x.ding(1568, 1.2), T.cta + 0.12, 0.2);
  return x.master(T.loop);
}

// Recovery Clock: a ticking clock while it's below the high, a boom when it's back (or a low hit if it never is).
export function recoveryScore(m, sr) {
  const T = m.T, x = makeMixer(T.total, sr), tHit = m.tBack ?? T.end;
  x.add(x.pad(T.final + 0.5, m.back ? [55, 82.41, 110, 164.81] : [49, 73.42, 98, 146.83]), 0, 0.035);
  x.add(x.whoosh(0.7), 0.05, 0.25);
  x.add(x.ding(1046.5, 0.9), 0.7, 0.14);
  const beat = 0.5;
  for (let t0 = T.go, j = 0; t0 < T.end - 0.05; t0 += beat, j++) {
    const p = (t0 - T.go) / (T.end - T.go), under = t0 > m.tPeak && t0 < tHit;
    x.add(x.kick(), t0, (under ? 0.3 : 0.24) + 0.12 * p);
    x.add(x.hat(), t0 + beat / 2, 0.04 + 0.04 * p, 0.3);
    if (under) x.add(x.tick(j % 2 === 0 ? 3200 : 2400), t0 + 0.02, 0.15, j % 2 === 0 ? -0.45 : 0.45);
  }
  x.add(x.beep(660), m.tPeak, 0.22);
  x.add(x.riser(2.0), tHit - 2.0, 0.18);
  x.add(x.boom(), tHit, 0.85);
  x.add(x.chord(m.back ? MAJ : MIN, 2.4, 0.9), tHit + 0.05, 0.28);
  if (m.back) x.add(x.ding(1568, 1.0), tHit + 0.1, 0.16);
  x.add(x.ding(1568), T.lesson, 0.24);
  x.add(x.ding(1046.5, 1.0), T.cta, 0.2); x.add(x.ding(1568, 1.2), T.cta + 0.12, 0.2);
  return x.master(T.loop);
}

// Story: a calm, steady beat; a ding on every caption; a soft boom on the last one.
export function storyScore(m, sr) {
  const T = m.T, x = makeMixer(T.total, sr);
  x.add(x.pad(T.lesson + 0.5), 0, 0.04);
  x.add(x.whoosh(0.7), 0.05, 0.25);
  x.add(x.ding(1046.5, 0.9), 0.7, 0.14);
  const beat = 60 / 100, roots = [55, 49, 43.65, 49];
  for (let t0 = T.go, j = 0; t0 < T.lesson - 0.1; t0 += beat, j++) {
    const p = (t0 - T.go) / (T.lesson - T.go);
    x.add(x.kick(), t0, 0.22 + 0.12 * p);
    x.add(x.hat(), t0 + beat / 2, 0.04 + 0.03 * p, 0.3);
    if (j % 2 === 0) x.add(x.bass(roots[Math.floor(j / 8) % 4]), t0, 0.08);
  }
  m.bt.forEach((t, j) => {
    const last = j === m.bt.length - 1;
    x.add(x.whoosh(0.4), t - 0.3, 0.1, j % 2 ? 0.3 : -0.3);
    if (last) { x.add(x.boom(), t, 0.6); x.add(x.chord([110, 130.81, 164.81, 220], 2.2, 0.8), t + 0.05, 0.2); }
    else x.add(x.ding(880 * Math.pow(2, (j % 4) / 6), 0.8), t, 0.14);
  });
  x.add(x.ding(1568), T.lesson, 0.24);
  x.add(x.ding(1046.5, 1.0), T.cta, 0.2); x.add(x.ding(1568, 1.2), T.cta + 0.12, 0.2);
  return x.master(T.loop);
}
