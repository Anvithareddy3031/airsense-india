// Browser inference. Mirrors pipeline/features.py and the heads in pipeline/train.py.
export const CH = ['pm25', 'pm10', 'no2', 'o3', 'so2', 'co', 'temp', 'rh', 'u', 'v', 'pres', 'rain'];
export const HORIZON = 72;
const WEB_SCALE = [10, 10, 10, 10, 10, 1, 10, 1, 100, 100, 10, 10];   // same as pipeline/features.py
export const MIN_T = 167; // first replay hour with a full week of history

const C = Object.fromEntries(CH.map((n, i) => [n, i]));
const HOUR = 3600e3;

function floats(b64) {
  const s = atob(b64);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return new Float32Array(bytes.buffer);
}

export function loadModel(json) {
  const layers = (list) => list.map((l) => ({ in: l.in, out: l.out, w: floats(l.w), b: floats(l.b) }));
  return { ...json, forecast: layers(json.forecast), alert: layers(json.alert) };
}

function run(layers, x) {
  let a = x;
  layers.forEach((l, li) => {
    const out = new Float32Array(l.out);
    for (let i = 0; i < l.out; i++) {
      let s = l.b[i];
      const off = i * l.in;
      for (let j = 0; j < l.in; j++) s += l.w[off + j] * a[j];
      out[i] = li < layers.length - 1 && s < 0 ? 0 : s;
    }
    a = out;
  });
  return a;
}

// Timestamps are naive IST; parse as UTC so the clock fields are never shifted.
export const parseTime = (iso) => Date.parse(iso.length === 19 ? iso + 'Z' : iso);

// the daily file is gzip-compressed, whatever the server does
export function unpack(buffer) {
  const b = new Uint8Array(buffer);
  if (b[0] !== 0x1f || b[1] !== 0x8b) return buffer;
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export class Replay {
  constructor(buffer, meta) {
    this.hours = meta.replay.hours;
    this.start = parseTime(meta.replay.start);
    this.stride = CH.length;
    // the file holds whole-number hourly changes, channel by channel (see pipeline/features.py)
    const d = new Int16Array(buffer), n = this.hours, cities = meta.cities.length;
    if (d.length !== n * cities * this.stride) throw new Error('data file has the wrong size');
    this.data = new Float32Array(d.length);
    let k = 0;
    for (let ch = 0; ch < this.stride; ch++) {
      for (let c = 0; c < cities; c++) {
        for (let t = 0, sum = 0; t < n; t++) this.data[(c * n + t) * this.stride + ch] = (sum += d[k++]) / WEB_SCALE[ch];
      }
    }
  }
  get(city, t, ch) { return this.data[(city * this.hours + t) * this.stride + ch]; }
  time(t) { return new Date(this.start + t * HOUR); }
}

// edit(channelIndex, hourIndex, value) lets the what-if panel alter the inputs.
export function features(replay, city, t, info, edit) {
  const raw = (ch, i) => {
    const v = replay.get(city, i, ch);
    return edit ? edit(ch, i, v) : v;
  };
  const lg = (ch, i) => Math.log1p(Math.max(raw(ch, i), 0));
  const mean = (fn, end, w) => {
    let s = 0;
    for (let i = end - w + 1; i <= end; i++) s += fn(i);
    return s / w;
  };
  const x = new Float32Array(62);
  const lp = (i) => lg(C.pm25, i);
  const now = lp(t);
  x[0] = now;
  for (let k = 1; k < 24; k++) x[k] = lp(t - k) - now;
  for (let j = 0; j < 4; j++) x[24 + j] = mean(lp, t - 24 - 6 * j, 6) - now;
  x[28] = mean(lp, t, 24) - now;
  x[29] = mean(lp, t, 72) - now;
  x[30] = mean(lp, t, 168) - now;
  ['pm10', 'no2', 'o3', 'so2', 'co'].forEach((n, j) => {
    const f = (i) => lg(C[n], i);
    x[31 + 2 * j] = f(t);
    x[32 + 2 * j] = mean(f, t, 24);
  });
  [[41, 'temp'], [43, 'rh'], [45, 'u'], [47, 'v']].forEach(([col, n]) => {
    const f = (i) => raw(C[n], i);
    x[col] = f(t);
    x[col + 1] = mean(f, t, 24);
  });
  const pres = (i) => raw(C.pres, i);
  const p168 = mean(pres, t, 168);
  x[49] = pres(t) - p168;
  x[50] = mean(pres, t, 24) - p168;
  x[51] = Math.log1p(Math.max(mean((i) => raw(C.rain, i), t, 24) * 24, 0));
  x[52] = mean((i) => Math.hypot(raw(C.u, i), raw(C.v, i)), t, 24);
  const d = replay.time(t);
  const doy = Math.floor((d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400e3) + 1;
  const dow = (d.getUTCDay() + 6) % 7;
  [[53, d.getUTCHours() / 24], [55, doy / 365.25], [57, dow / 7]].forEach(([col, frac]) => {
    x[col] = Math.sin(2 * Math.PI * frac);
    x[col + 1] = Math.cos(2 * Math.PI * frac);
  });
  x[59] = info.lat;
  x[60] = info.lon;
  x[61] = info.mean_lp;
  return x;
}

const standardise = (model, x) => x.map((v, i) => (v - model.mean[i]) / model.std[i]);
const softplus = (v) => (v > 20 ? v : Math.log1p(Math.exp(v)));

// Raw quantiles of the change in log PM2.5 for every horizon.
export function quantiles(model, z) {
  const out = run(model.forecast, z);
  const q = [];
  for (let h = 0; h < HORIZON; h++) {
    const a = out[h * 3], mid = out[h * 3 + 1], b = out[h * 3 + 2];
    q.push([mid - softplus(a), mid, mid + softplus(b)]);
  }
  return q;
}

export function alertProbability(model, z) {
  return 1 / (1 + Math.exp(-run(model.alert, z)[0] / model.temperature));
}

export function predict(model, x) {
  const z = standardise(model, x);
  const base = x[0];
  const toPm = (d) => Math.max(Math.expm1(base + d), 0);
  const q = quantiles(model, z);
  const lo = [], mid = [], hi = [];
  q.forEach(([a, m, b], h) => {
    const c = model.conformal[h];
    mid.push(toPm(m));
    lo.push(toPm(Math.min(a - c, m)));
    hi.push(toPm(Math.max(b + c, m)));
  });
  return { lo, mid, hi, alert: alertProbability(model, z) };
}

// Occlusion: replace one group of inputs with its training average and see how much
// the mean forecast over the next `span` hours moves.
export function explain(model, x, span = 24) {
  const avg = (z) => {
    const q = quantiles(model, z);
    let s = 0;
    for (let h = 0; h < span; h++) s += Math.max(Math.expm1(x[0] + q[h][1]), 0);
    return s / span;
  };
  const z = standardise(model, x);
  const full = avg(z);
  return Object.entries(model.groups).map(([name, cols]) => {
    const masked = Float32Array.from(z);
    cols.forEach((c) => { if (c !== 0) masked[c] = 0; });
    return { name, effect: full - avg(masked) };
  }).sort((a, b) => Math.abs(b.effect) - Math.abs(a.effect));
}

// India CPCB PM2.5 bands (24-hour values).
export const BANDS = [
  [30, 'Good', '#1e9e5a', '#12233d'], [60, 'Satisfactory', '#8dc63f', '#12233d'], [90, 'Moderate', '#f5c518', '#12233d'],
  [120, 'Poor', '#f28c28', '#12233d'], [250, 'Very poor', '#d32f2f', '#fff'], [Infinity, 'Severe', '#9b1b4f', '#fff'],
];
export const band = (v) => BANDS.find((b) => v <= b[0]) || BANDS[5];
