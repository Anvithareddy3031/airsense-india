import { loadModel, Replay, unpack, features, predict, explain, BANDS, band, HORIZON, MIN_T, parseTime } from './model.js';
import { startEffects, countTo, toast } from './fx.js';
import { initPages } from './pages.js';
import { initI18n, t as tr, summaryHTML } from './i18n.js';
import { lineChart, reliabilityChart, sparkline, calendar, tooltip } from './charts.js';

const $ = (id) => document.getElementById(id);
const BLUE = '#2f6fb5', ORANGE = '#d95926', AQUA = '#199e70', VIOLET = '#7a5ea8', WHITE = '#12233d';
const CLUSTER = ['#2f6fb5', '#199e70', '#d95926', '#9085e9'];
const ADVICE = {
  Good: ['', 'Great day to be outside.'],
  Satisfactory: ['', 'Fine for most people. If you have asthma, take it a little easy.'],
  Moderate: ['', 'Children, older people and anyone with asthma or heart trouble should cut down long outdoor exercise.'],
  Poor: ['', 'Everyone should cut down long outdoor exercise. Consider a mask outside.'],
  'Very poor': ['', 'Avoid outdoor exercise, keep windows shut, wear an N95 mask outside.'],
  Severe: ['', 'Stay indoors if you can. Wear an N95 mask outside and use an air purifier.'],
};
const MODEL_NAME = {
  'AirSense network': 'Our AI (the one on this site)', 'GRU sequence network': 'Memory-based AI',
  'Gradient boosting': 'Decision-tree AI', 'Ridge regression': 'Simple formula',
  'Persistence': 'Guess: stays the same', 'Same hour yesterday': 'Guess: same as yesterday',
};
const WHY_NAME = {
  'Recent PM2.5 history': 'Dust in the past week', 'Other pollutants': 'Other gases and smoke',
  'Wind': 'Wind', 'Heat, humidity, rain, pressure': 'Heat, rain and humidity',
  'Time of day and season': 'Time of day and season', 'City location': "This city's usual pattern",
};
function level(v, size = 42) {
  const i = BANDS.findIndex((b) => v <= b[0]);
  const c = BANDS[i][2], m = size / 2, r = m - 4, C = 2 * Math.PI * r;
  return `<svg class="lvl" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Level ${i + 1} of 6, ${BANDS[i][1]}">
    <circle cx="${m}" cy="${m}" r="${r}" fill="none" stroke="rgba(18,35,61,.12)" stroke-width="3.5"/>
    <circle cx="${m}" cy="${m}" r="${r}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linecap="round"
      stroke-dasharray="${((i + 1) / 6) * C} ${C}" transform="rotate(-90 ${m} ${m})"/>
    <text x="${m}" y="${m}" dominant-baseline="central" text-anchor="middle" fill="#12233d" font-size="${size * 0.38}" font-weight="700">${i + 1}</text></svg>`;
}
const hourName = (d) => d.toLocaleString('en-IN', { timeZone: 'UTC', weekday: 'short', hour: 'numeric', hour12: true });
const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
const dayWord = (h) => ['Next 24 hours', 'Day 2', 'Day 3'][h];
const fmt = (d, long) => d.toLocaleString('en-IN', {
  timeZone: 'UTC', day: 'numeric', month: 'short', hour: '2-digit', hourCycle: 'h23',
  ...(long ? { year: 'numeric' } : {}),
}) + ':00';

// The daily GitHub Action commits fresh data to the repository, so the live site reads it
// from there; the copy shipped with the site is the fallback.
const LIVE_DATA = (ref) => `https://cdn.jsdelivr.net/gh/Anvithareddy3031/airsense-india@${ref}/web/data/`;
const useLive = !/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
async function get(path, type = 'json', base = 'data/', signal) {
  const r = await fetch(base + path, { signal });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r[type]();
}
// the files that change each day come from one place, so they always belong to the same update
async function loadDaily(base, signal) {
  return Promise.all([get('meta.json', 'json', base, signal), get('daily.json', 'json', base, signal), get('recent.bin', 'arrayBuffer', base, signal)]);
}

async function main() {
  initI18n();
  let files;
  const fixed = Promise.all([get('model.json'), get('terrain.json')]);   // these only change when the site is published
  fixed.catch(() => {});
  if (useLive) {
    try {
      // pin to the newest commit so every file comes from the same daily update
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), 4000);    // GitHub slow or blocked: use the bundled copy
      const sha = await fetch('https://api.github.com/repos/Anvithareddy3031/airsense-india/commits/main', { headers: { Accept: 'application/vnd.github.sha' }, signal: stop.signal })
        .then((r) => (r.ok ? r.text() : '')).catch(() => '');
      clearTimeout(timer);
      // offline: use the commit this device loaded last time (kept by the service worker)
      const ref = /^[0-9a-f]{40}$/.test(sha) ? sha : localStorage.getItem('as-commit');
      if (!ref) throw new Error('no commit');
      const slow = new AbortController();
      const limit = setTimeout(() => slow.abort(), 30000);   // too slow: use the copy published with the site
      files = await loadDaily(LIVE_DATA(ref), slow.signal);
      clearTimeout(limit);
      localStorage.setItem('as-commit', ref);
    } catch { files = null; }
  }
  const [meta, daily, bin] = files || await loadDaily('data/');
  const [modelJson, terrain] = await fixed;
  performance.mark('as-data');
  const model = loadModel(modelJson);
  const replay = new Replay(await unpack(bin), meta);
  const cities = meta.cities;
  const last = replay.hours - 1;
  const state = { city: cities.findIndex((c) => c.name === 'Delhi'), t: last, playing: null, hz: 24 };

  $('statHours').textContent = meta.stats.city_hours.toLocaleString('en-IN');
  $('issued').textContent = 'Latest data: ' + fmt(replay.time(last), true) + ' IST';
  // text size control (remembered on this device)
  const sizes = ['93.75%', '100%', '112.5%'];
  const applySize = (k) => { document.documentElement.style.fontSize = sizes[k + 1]; localStorage.setItem('as-size', k); };
  applySize(+(localStorage.getItem('as-size') || 0));
  document.querySelectorAll('[data-size]').forEach((b) => { b.onclick = () => applySize(+b.dataset.size); });
  const range = (i) => (BANDS[i][0] === Infinity ? '250+' : (i ? BANDS[i - 1][0] + 1 : 0) + '–' + BANDS[i][0]);
  $('legend').innerHTML = BANDS.map(([, name, color], i) =>
    `<span><i style="background:${color}"></i>${name} ${range(i)}</span>`).join('');
  $('bandGuide').innerHTML = BANDS.map(([, name, color], i) =>
    `<div class="bandrow">${level((i ? BANDS[i - 1][0] : 0) + 1)}<div><b>${name}</b> <small>${range(i)}</small><p>${ADVICE[name][1]}</p></div></div>`).join('');
  for (const id of ['time', 'time2', 'time3']) {
    Object.assign($(id), { min: MIN_T, max: last, value: state.t });
    $(id).oninput = (e) => setTime(+e.target.value);
  }
  $('city').innerHTML = cities.map((c, i) => [c.name, i]).sort()
    .map(([n, i]) => `<option value="${i}">${n}</option>`).join('');
  $('city').onchange = (e) => setCity(+e.target.value);

  // ---------- map (the rest of the page still works if WebGL or the CDN is unavailable) ----------
  // It is large, so it loads after the forecasts are on screen.
  let map = null;
  async function startMap() {
    try {
      const { createMap } = await import('./map3d.js');
      map = createMap($('scene'), $('labels'), terrain, cities, (i) => { setCity(i); location.hash = '#/forecast'; });
      map.setLayer(document.querySelector('.layers [data-layer].on').dataset.layer);
      map.setWind($('windToggle').checked);
      map.select(state.city);
      renderNow();
      performance.mark('as-map');
    } catch (e) {
      console.warn('3D map unavailable:', e.message);
    }
  }

  document.querySelectorAll('.layers [data-layer]').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('.layers [data-layer]').forEach((x) => x.classList.toggle('on', x === b));
      map?.setLayer(b.dataset.layer);
    };
  });
  document.querySelectorAll('[data-step]').forEach((b) => {
    b.onclick = () => setTime(b.dataset.step === 'latest' ? last : Math.min(Math.max(state.t + +b.dataset.step, MIN_T), last));
  });
  // keep the map-layer buttons just above the timeline, whatever its height
  const tl = document.querySelector('.timeline');
  new ResizeObserver(() => document.documentElement.style.setProperty('--tl-h', tl.offsetHeight + 'px')).observe(tl);
  $('menuBtn').onclick = () => {
    const open = document.body.classList.toggle('menu-open');
    $('menuBtn').setAttribute('aria-expanded', open);
  };
  document.addEventListener('click', (e) => {
    if (document.body.classList.contains('menu-open') && !e.target.closest('nav')) {
      document.body.classList.remove('menu-open');
      $('menuBtn').setAttribute('aria-expanded', 'false');
    }
  });
  $('windToggle').onchange = (e) => map?.setWind(e.target.checked);

  const value = (i, t, ch) => replay.get(i, t, ch);
  function renderNow() {
    const rows = cities.map((_, i) => ({ pm: value(i, state.t, 0), u: value(i, state.t, 8), v: value(i, state.t, 9) }));
    map?.update(rows, band);
    const sorted = rows.map((r, i) => [r.pm, i]).sort((a, b) => b[0] - a[0]);
    $('rank').innerHTML = sorted.map(([pm, i]) =>
      `<li data-i="${i}" class="${i === state.city ? 'on' : ''}"><i style="background:${band(pm)[2]}"></i>${cities[i].name}<b>${Math.round(pm)}</b></li>`).join('');
    const avg = rows.reduce((s, r) => s + r.pm, 0) / rows.length;
    const d = replay.time(state.t);
    $('clock').textContent = $('clock2').textContent = fmt(d, true) + (state.t === last ? ' · latest' : '');
    $('natAvg').textContent = `Average of all cities: ${avg.toFixed(0)} (${band(avg)[1].toLowerCase()})`;
  }
  $('rank').onclick = (e) => {
    const li = e.target.closest('li');
    if (li) { setCity(+li.dataset.i); location.hash = '#/forecast'; }
  };

  // ---------- forecast studio ----------
  const sliders = { sWind: 1, sRain: 0, sPm: 1, sTemp: 0 };
  const unit = { sWind: (v) => (v == 1 ? 'as it was' : v.toFixed(1) + '× ' + (v < 1 ? 'calmer' : 'windier')), sRain: (v) => (v == 0 ? 'none' : '+' + v + ' mm'), sPm: (v) => (v == 1 ? 'as it was' : v.toFixed(1) + '×'), sTemp: (v) => (v == 0 ? 'as it was' : (v > 0 ? '+' : '') + v + '°') };

  function edits() {
    if ($('sWind').value == 1 && $('sRain').value == 0 && $('sPm').value == 1 && $('sTemp').value == 0) return null;
    const from = state.t - 23;
    const [w, rain, pm, temp] = ['sWind', 'sRain', 'sPm', 'sTemp'].map((id) => +$(id).value);
    return (ch, i, v) => {
      if (i < from || i > state.t) return v;
      if (ch === 8 || ch === 9) return v * w;
      if (ch === 11) return v + rain;
      if (ch === 0 || ch === 1) return v * pm;
      if (ch === 6) return v + temp;
      return v;
    };
  }

  function renderStudio() {
    const { city, t } = state;
    const info = cities[city];
    const x = features(replay, city, t, info);
    const f = predict(model, x);
    const edit = edits();
    const alt = edit ? predict(model, features(replay, city, t, info, edit)) : null;
    const past = 72;
    const from = t - past;
    const len = past + HORIZON + 1;
    const blank = () => Array(len).fill(null);
    const seen = blank(), truth = blank(), pred = blank(), lo = blank(), hi = blank(), what = blank();
    for (let i = 0; i < len; i++) {
      const at = from + i;
      if (at < 0 || at > last) continue;
      (at <= t ? seen : truth)[i] = value(city, at, 0);
    }
    truth[past] = pred[past] = lo[past] = hi[past] = value(city, t, 0);
    f.mid.forEach((v, h) => { pred[past + 1 + h] = v; lo[past + 1 + h] = f.lo[h]; hi[past + 1 + h] = f.hi[h]; });
    if (alt) { what[past] = Math.expm1(features(replay, city, t, info, edit)[0]); alt.mid.forEach((v, h) => { what[past + 1 + h] = v; }); }
    const series = [
      { name: 'Past (what the AI saw)', color: AQUA, values: seen },
      { name: 'AI forecast', color: BLUE, values: pred },
      { name: 'What really happened', color: WHITE, values: truth, dash: [3, 4] },
      ...(alt ? [{ name: 'Your “what if”', color: ORANGE, values: what, dash: [8, 4] }] : []),
    ].filter((s) => s.values.some((v, i) => v != null && i !== past));
    $('fcLegend').innerHTML = series.map((s) => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')
      + '<span><i style="background:rgba(47,111,181,.3);height:9px"></i>Likely range</span>';
    lineChart($('forecast'), {
      series: series.map((s) => ({ ...s, name: tr(s.name) })), height: 320, marker: past, yTitle: tr('Dust level (PM2.5)'),
      band: { lo, hi, color: 'rgba(47,111,181,.16)' },
      refLine: { value: 60, label: tr('safe limit 60') },
      xLabel: (i, long) => fmt(replay.time(from + i), long),
    });

    const p = (alt || f).alert;
    const color = p > 0.66 ? '#d32f2f' : p > 0.33 ? '#f5c518' : '#1e9e5a';
    $('arc').style.strokeDashoffset = 264 * (1 - p);
    $('arc').style.stroke = $('arc').style.color = color;
    countTo($('pct'), Math.round(p * 100), 0, '%');
    $('verdict').textContent = p > 0.66 ? 'Yes, probably' : p > 0.33 ? 'Maybe. It could go either way' : 'Probably not';
    const next = (alt || f).mid.slice(0, 24).reduce((a, b) => a + b) / 24;
    countTo($('kNow'), Math.round(value(city, t, 0)));
    countTo($('kNext'), Math.round(next));
    let miss = 0, n = 0;
    for (let h = 0; h < HORIZON && t + 1 + h <= last; h++, n++) miss += Math.abs(f.mid[h] - value(city, t + 1 + h, 0));
    countTo($('kErr'), n ? miss / n : NaN, 1);
    $('kErr').nextElementSibling.textContent = n ? 'how far off it was' : 'known after 3 days';
    $('whatifText').textContent = alt
      ? `Next 24 hours: ${avg(f.mid.slice(0, 24)).toFixed(0)} → ${next.toFixed(0)} (${next < avg(f.mid.slice(0, 24)) ? 'cleaner ✓' : 'dirtier ✗'})`
      : 'Move a slider to see how the forecast changes.';

    // plain-language summary
    const days = [0, 1, 2].map((d) => avg((alt || f).mid.slice(d * 24, d * 24 + 24)));
    const nowPm = value(city, t, 0);
    const b = band(days[0]);
    const trend = days[2] > days[0] * 1.15 ? 'worse' : days[2] < days[0] * 0.85 ? 'better' : 'same';
    const series72 = (alt || f).mid;
    let best = null;
    for (let h = 0; h + 1 < HORIZON; h++) {
      const hr = replay.time(t + 1 + h).getUTCHours();
      if (hr < 6 || hr > 17) continue;
      const v = (series72[h] + series72[h + 1]) / 2;
      if (!best || v < best.v) best = { h, v };
    }
    const cigs = days[0] / 22;
    $('summary').innerHTML = `<div class="big">${level(days[0], 68)}
      <div><p>${summaryHTML({ city: info.name, chip: `<span class="chip" style="--c:${b[2]};--t:${b[3]}">${b[1].toLowerCase()}</span>`, val: Math.round(days[0]), above: days[0] > 60, trend })}</p>
      <p class="advice">${ADVICE[b[1]][1]}</p></div></div>
      <div class="days">${days.map((v, d) => `<div><small>${dayWord(d)}</small>${level(v, 34)}<b>${Math.round(v)}</b><small>${band(v)[1]}</small></div>`).join('')}</div>
      <div class="plan">
        <div class="plan-head"><h3>Best time to go outside</h3><p>${best ? `Cleanest 2 hours in daylight: <b>${hourName(replay.time(t + 1 + best.h))} to ${hourName(replay.time(t + 3 + best.h))}</b>, about ${Math.round(best.v)} (${band(best.v)[1].toLowerCase()}).` : ''}</p></div>
        <div class="strip">${(alt || f).mid.map((v, h) => {
          const d = replay.time(t + 1 + h), hr = d.getUTCHours();
          const on = best && h >= best.h && h < best.h + 2;
          return `<i class="${on ? 'on' : ''}${hr === 0 ? ' day' : ''}" style="background:${band(v)[2]};opacity:${hr >= 6 && hr <= 20 ? 1 : 0.35}" data-tip="${hourName(d)}: ${Math.round(v)} (${band(v)[1]})"></i>`;
        }).join('')}</div>
        <div class="strip-axis"><span>now</span><span>+24 h</span><span>+48 h</span><span>+72 h</span></div>
      </div>
      <div class="cig"><b>${cigs < 0.95 ? cigs.toFixed(1) : Math.round(cigs)}</b><div><h3>cigarette${Math.round(cigs) === 1 ? '' : 's'} a day</h3><p>Breathing the next 24 hours of air is roughly like smoking this many, by the Berkeley Earth rule of thumb (22 µg/m³ for a day ≈ 1 cigarette).</p></div></div>
      <p class="note">Right now: ${Math.round(nowPm)} (${band(nowPm)[1].toLowerCase()}) · ${fmt(replay.time(t), true)}</p>`;
    for (const id in sliders) $(id).parentElement.querySelector('output').textContent = unit[id](+$(id).value);

    const why = explain(model, x);
    const top = Math.max(...why.map((w) => Math.abs(w.effect)), 1);
    $('why').innerHTML = why.map((w) => {
      const pct = (Math.abs(w.effect) / top) * 50;
      return `<div class="bar diverge"><span>${WHY_NAME[w.name] || w.name}</span><div class="track"><div class="fill" style="width:${pct}%;left:${w.effect < 0 ? 50 - pct : 50}%;background:${w.effect < 0 ? '#2f6fb5' : '#d9534f'}"></div></div><b>${w.effect >= 0 ? '+' : ''}${w.effect.toFixed(1)}</b></div>`;
    }).join('') + `<p class="note" style="margin:10px 0 0">Biggest reason: <b>${(WHY_NAME[why[0].name] || why[0].name).toLowerCase()}</b> ${why[0].effect >= 0 ? 'is making the air dirtier' : 'is keeping the air cleaner'}.</p>`;
  }
  for (const id in sliders) $(id).oninput = renderStudio;
  $('summary').addEventListener('mousemove', (e) => tooltip(e.target.dataset.tip && `<strong>${e.target.dataset.tip}</strong>`, e));
  $('summary').addEventListener('mouseleave', () => tooltip());
  $('reset').onclick = () => {
    for (const id in sliders) $(id).value = sliders[id];
    renderStudio();
  };

  // ---------- city DNA ----------
  const xs = cities.map((c) => c.xy[0]), ys = cities.map((c) => c.xy[1]);
  const scale = (v, arr, a, b) => a + ((v - Math.min(...arr)) / (Math.max(...arr) - Math.min(...arr))) * (b - a);
  const groupName = [0, 1, 2, 3].map((k) => {
    const members = cities.filter((c) => c.cluster === k);
    const mean = members.reduce((s, c) => s + c.annual, 0) / members.length;
    return `${members.length} cities, usually ${band(mean)[1].toLowerCase()} (${mean.toFixed(0)})`;
  });
  $('clusters').innerHTML = groupName.map((n, k) => `<span><i style="background:${CLUSTER[k]};height:9px;width:9px"></i>${n}</span>`).join('');

  function renderDNA() {
    const pts = cities.map((c, i) => ({ i, c, x: scale(c.xy[0], xs, 24, 430), y: scale(c.xy[1], ys, 370, 24) }));
    // label the selected city first, then the rest only where there is room
    const placed = [];
    const order = [...pts].sort((a, b) => (b.i === state.city) - (a.i === state.city) || b.c.annual - a.c.annual);
    const show = new Set();
    for (const p of order) {
      const w = p.c.name.length * 6.2 + 4;
      const box = [p.x + 10, p.y - 8, p.x + 10 + w, p.y + 6];
      if (placed.every((q) => box[2] < q[0] || box[0] > q[2] || box[3] < q[1] || box[1] > q[3]) && box[2] < 520) {
        placed.push(box);
        show.add(p.i);
      }
    }
    // dots first, then labels on top so no dot covers a name
    $('scatter').innerHTML = pts.map(({ i, c, x, y }) =>
      `<circle data-i="${i}" cx="${x}" cy="${y}" r="${i === state.city ? 10 : 6.5}" fill="${CLUSTER[c.cluster]}"/>`).join('')
      + pts.filter(({ i }) => show.has(i)).map(({ i, c, x, y }) =>
        `<text class="${i === state.city ? 'on' : ''}" x="${x + 11}" y="${y + 4}" paint-order="stroke" stroke="#fff" stroke-width="3">${c.name}</text>`).join('');
    $('calTitle').textContent = `${cities[state.city].name}: every day since ${meta.daily_start.slice(0, 4)}`;
    calendar($('calendar'), daily[cities[state.city].name], meta.daily_start, band);
  }
  $('scatter').onclick = (e) => { if (e.target.dataset.i) setCity(+e.target.dataset.i); };
  $('scatter').onmousemove = (e) => {
    const c = cities[e.target.dataset.i];
    tooltip(c && `<strong>${c.name}</strong><div>average last year<b>${c.annual}</b></div><div>usually<b>${band(c.annual)[1]}</b></div>`, e);
  };
  $('scatter').onmouseleave = () => tooltip();

  // ---------- anomalies ----------
  $('cards').innerHTML = meta.anomalies.slice(0, 12).map((a, i) =>
    `<button class="card" data-i="${i}"><b>${a.city}</b><small>${new Date(a.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</small><small>Unusually ${a.direction === 'high' ? 'much' : 'little'} ${a.what === 'PM2.5' ? 'fine dust' : a.what === 'PM10' ? 'coarse dust' : a.what === 'NO2' ? 'traffic fumes (NO₂)' : a.what === 'Ozone' ? 'ozone' : a.what === 'SO2' ? 'industrial smoke (SO₂)' : 'carbon monoxide'}</small><canvas aria-hidden="true"></canvas><small>Worst hour: ${Math.round(Math.max(...a.pm25))} (${band(Math.max(...a.pm25))[1].toLowerCase()})</small></button>`).join('');
  function renderSparks() {
    $('cards').querySelectorAll('canvas').forEach((c, i) => {
      const a = meta.anomalies[i];
      sparkline(c, a.pm25, band(a.pm25.reduce((s, v) => s + v) / 24)[2]);
    });
  }
  $('cards').onclick = (e) => {
    const card = e.target.closest('.card');
    if (!card) return;
    const a = meta.anomalies[card.dataset.i];
    const t = Math.round((parseTime(a.date + 'T00:00:00') - replay.start) / 3600e3);
    setCity(cities.findIndex((c) => c.name === a.city));
    if (t >= MIN_T && t <= last) setTime(t);
    if (t >= MIN_T && t <= last) location.hash = '#/forecast';
    else { renderDNA(); $('dna').scrollIntoView(); }
  };

  // ---------- model lab ----------
  const s = meta.stats;
  $('split').textContent = `Like a school exam: the AI studied the years up to ${new Date(s.train_to).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}, and was then tested on a whole year it had never seen (${new Date(s.test_from).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })} to ${new Date(s.test_to).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}). No peeking at the answers.`;
  function renderBoard() {
    $('hz').innerHTML = meta.horizons.map((h) => `<button class="${h === state.hz ? 'on' : ''}" data-h="${h}">${h < 24 ? h + ' hour' + (h > 1 ? 's' : '') : h / 24 + ' day' + (h > 24 ? 's' : '')} ahead</button>`).join('');
    const rows = meta.leaderboard.map((r) => [r.name, r.mae[state.hz]]).sort((a, b) => a[1] - b[1]);
    const max = Math.max(...rows.map((r) => r[1]));
    $('board').innerHTML = rows.map(([name, v], i) =>
      `<div class="bar ${i ? '' : 'best'}${name === 'AirSense network' ? ' ours' : ''}"><span>${MODEL_NAME[name] || name}${i ? '' : ' <em class="tag">Best</em>'}</span><div class="track"><div class="fill" style="width:${(v / max) * 100}%"></div></div><b>±${v.toFixed(1)}</b></div>`).join('');
  }
  $('hz').onclick = (e) => { if (e.target.dataset.h) { state.hz = +e.target.dataset.h; renderBoard(); } };

  function renderLabCharts() {
    const pick = [['AirSense network', BLUE], ['GRU sequence network', VIOLET], ['Ridge regression', AQUA], ['Persistence', ORANGE]];
    const series = pick.map(([name, color]) => ({ name, color, values: meta.leaderboard.find((r) => r.name === name).curve }));
    pick.forEach((p) => { p.push(MODEL_NAME[p[0]]); });
    series.forEach((s, k) => { s.name = pick[k][2]; });
    $('curveLegend').innerHTML = pick.map(([, c, n]) => `<span><i style="background:${c}"></i>${n}</span>`).join('');
    lineChart($('curve'), { series, height: 260, xLabel: (i, long) => (long ? `${i + 1} hours ahead` : `${i + 1}h`), yTitle: tr('Average mistake') });
    reliabilityChart($('reliability'), meta.alert.reliability);
  }
  const a = meta.alert;
  const cover = meta.coverage.calibrated.reduce((x, y) => x + y) / HORIZON;
  const ours = meta.leaderboard.find((r) => r.name === 'AirSense network').mae;
  const naive = meta.leaderboard.find((r) => r.name === 'Persistence').mae;
  const gain = (1 - ours[24] / naive[24]) * 100;
  $('alertStats').innerHTML = [
    ['±' + ours[24].toFixed(0), 'its typical mistake one day ahead (on a scale where 60 is the safe limit)'],
    [(gain > 0 ? gain.toFixed(0) : 0) + '%', 'smaller mistakes than just guessing “tomorrow = today”'],
    [Math.round(a.auc * 100) + '/100', 'score at telling unhealthy days from healthy ones in advance'],
    [(cover * 100).toFixed(0) + '%', 'of the time the real value landed inside its “likely range”'],
  ].map(([v, l]) => `<div><b>${v}</b><small>${l}</small></div>`).join('');
  $('expertStats').innerHTML = `<ul class="limits">
    <li>Time split: train &lt; ${s.train_to}, validation to ${s.test_from}, test ${s.test_from} → ${s.test_to}; ${s.train.toLocaleString('en-IN')} training windows; ${s.params.toLocaleString('en-IN')}-parameter MLP with quantile (pinball) loss + split-conformal calibration (target 80%).</li>
    <li>Exceedance classifier (24 h mean &gt; 60 µg/m³): ROC AUC ${a.auc.toFixed(3)} vs ${a.baseline_auc.toFixed(3)} for current 24 h mean; onset AUC ${a.onset_auc.toFixed(3)} vs ${a.onset_baseline_auc.toFixed(3)}; Brier ${a.brier.toFixed(3)}; base rate ${(a.base_rate * 100).toFixed(0)}%; temperature-scaled.</li>
    <li>MAE (µg/m³) at 1/6/24/48/72 h: ${meta.leaderboard.map((r) => `${r.name} ${meta.horizons.map((h) => r.mae[h].toFixed(1)).join('/')}`).join('; ')}.</li></ul>`;

  // ---------- wiring ----------
  let pending = 0;
  let pages = null;
  function refresh() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => {
      renderNow();
      if (!$('studio').closest('.page').hidden) renderStudio();
      pages?.refresh();
    });
  }
  function setTime(t) {
    state.t = t;
    $('time').value = $('time2').value = $('time3').value = t;
    refresh();
  }
  function setCity(i) {
    state.city = i;
    $('city').value = i;
    map?.select(i);
    refresh();
    if (!$('dna').closest('.page').hidden) renderDNA();
  }
  $('play').onclick = () => {
    if (state.playing) {
      clearInterval(state.playing);
      state.playing = null;
      $('play').textContent = '▶';
      return;
    }
    if (state.t > last - 2) state.t = MIN_T;
    $('play').textContent = '❚❚';
    state.playing = setInterval(() => {
      if (state.t >= last) $('play').onclick();
      else setTime(Math.min(state.t + 2, last));
    }, 140);
  };

  const reveal = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('in')), { threshold: 0.08 });
  document.querySelectorAll('.card, .head').forEach((el) => { el.classList.add('reveal'); reveal.observe(el); });

  let resizeTimer;
  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === width) return;
    width = innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => pages?.resize(), 200);
  });

  renderBoard();
  document.querySelector('details.expert').addEventListener('toggle', renderLabCharts);
  const wanted = new URLSearchParams(location.search).get('city');
  if (wanted) { const i = cities.findIndex((c) => c.name.toLowerCase() === wanted.toLowerCase()); if (i >= 0) state.city = i; }
  state.city = state.city < 0 ? 0 : state.city;
  // share the selected city's forecast
  $('shareBtn').onclick = async () => {
    const c = cities[state.city].name;
    const url = `${location.origin}${location.pathname}?city=${encodeURIComponent(c)}#/forecast`;
    const text = $('summary').querySelector('p')?.textContent.trim() || `${c} air quality forecast`;
    if (navigator.share) { try { await navigator.share({ title: `AirSense India: ${c}`, text, url }); } catch { /* cancelled */ } return; }
    try { await navigator.clipboard.writeText(`${text}\n${url}`); toast(tr('Link copied')); }
    catch { open(`https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`, '_blank', 'noopener'); }
  };
  $('city').value = state.city;
  renderNow();
  pages = initPages({
    meta, model, replay, cities, state, level, ADVICE, fmt, hourName, setCity, setTime,
    renders: { studio: renderStudio, dna: renderDNA, sparks: renderSparks, lab: renderLabCharts },
  });
  pages.route();
  performance.mark('as-ready');
  $('loader').classList.add('done');
  startEffects();
  startMap();
}

main().catch((e) => {
  console.error(e);
  $('loadText').textContent = 'Could not load: ' + e.message + '. Run the pipeline, then serve the web folder over HTTP.';
});

// install as an app (phones and desktop Chrome/Edge) and work offline
let installEvent = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; document.getElementById('installBtn').hidden = false; });
document.getElementById('installBtn').onclick = async () => {
  if (!installEvent) return;
  installEvent.prompt();
  await installEvent.userChoice;
  installEvent = null;
  document.getElementById('installBtn').hidden = true;
};
if ('serviceWorker' in navigator && location.hostname !== 'localhost') {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(async () => {
    // Files loaded before the worker took over are requested once more so it can keep them.
    if (document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true }));
    await new Promise((r) => setTimeout(r, 8000));
    const urls = performance.getEntriesByType('resource').map((e) => e.name).filter((u) => !u.includes('api.github.com'));
    for (const u of new Set([location.origin + '/', ...urls])) await fetch(u).catch(() => {});
  }).catch(() => { /* the site works without it */ });
}
