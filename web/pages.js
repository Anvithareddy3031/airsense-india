// Router, national snapshot, officials' dashboard, CSV, printable bulletin and city comparison.
import { features, predict, band, HORIZON } from './model.js';
import { lineChart } from './charts.js';
import { toast } from './fx.js';
import { t as tr } from './i18n.js';
import { initLocate, initPlanner, initPoster, renderPlanner } from './tools.js';
import { initListen, renderNationalRecord, renderPeople, renderRecord, stopListening } from './extras.js';

const $ = (id) => document.getElementById(id);
const LIMIT = 60;
const CMP_COLORS = ['#3987e5', '#d95926', '#199e70'];
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function initPages(ctx) {
  const { meta, model, replay, cities, state, level, ADVICE, fmt, hourName, renders } = ctx;
  const last = replay.hours - 1;
  const value = (i, t, ch = 0) => replay.get(i, t, ch);
  const cache = new Map();

  // Forecast summary for one city at one moment (cached, since several pages share it).
  function outlook(i, t = state.t) {
    const key = i + ':' + t;
    if (cache.has(key)) return cache.get(key);
    const f = predict(model, features(replay, i, t, cities[i]));
    const days = [0, 1, 2].map((d) => avg(f.mid.slice(d * 24, d * 24 + 24)));
    let best = null;
    for (let h = 0; h + 1 < HORIZON; h++) {
      const hr = replay.time(t + 1 + h).getUTCHours();
      if (hr < 6 || hr > 17) continue;
      const v = (f.mid[h] + f.mid[h + 1]) / 2;
      if (!best || v < best.v) best = { h, v };
    }
    let past = 0;
    for (let k = 0; k < 24; k++) past += value(i, t - k);
    let actual = null;
    if (t + 24 <= last) { actual = 0; for (let h = 1; h <= 24; h++) actual += value(i, t + h); actual /= 24; }
    const o = {
      i, name: cities[i].name, f, days, best, now24: past / 24, actual, p: f.alert,
      trend: days[2] > days[0] * 1.15 ? 'worse' : days[2] < days[0] * 0.85 ? 'better' : 'steady',
    };
    if (cache.size > 400) cache.clear();
    cache.set(key, o);
    return o;
  }
  const all = () => cities.map((_, i) => outlook(i));
  const bestText = (o) => (o.best ? `${hourName(replay.time(state.t + 1 + o.best.h))}–${hourName(replay.time(state.t + 3 + o.best.h)).replace(/^\w+ /, '')}` : '–');
  const risk = (p) => (p >= 0.66 ? ['High', '#d32f2f'] : p >= 0.33 ? ['Watch', '#e0a800'] : ['Low', '#1e9e5a']);

  // ---------------- snapshot (home + dashboard) ----------------
  function kpis(el) {
    const rows = all();
    const nowOver = rows.filter((o) => o.now24 > LIMIT).length;
    const tomorrowOver = rows.filter((o) => o.days[0] > LIMIT).length;
    const top = rows.reduce((a, b) => (b.p > a.p ? b : a));
    const clean = rows.reduce((a, b) => (b.days[0] < a.days[0] ? b : a));
    el.innerHTML = [
      [`${nowOver}<small>/${rows.length}</small>`, 'cities above the safe limit (last 24 h)', '#f28c28', null],
      [`${tomorrowOver}<small>/${rows.length}</small>`, 'expected above the limit in the next 24 h', '#d32f2f', null],
      [esc(top.name), `highest risk: ${Math.round(top.p * 100)}% chance of unsafe air`, band(top.days[0])[2], top.i],
      [esc(clean.name), `cleanest next 24 h: about ${Math.round(clean.days[0])}`, band(clean.days[0])[2], clean.i],
    ].map(([v, l, c, i]) => `<${i == null ? 'div' : `a href="#/forecast" data-city="${i}"`} class="card kpi" style="--c:${c}"><b${i != null && v.length > 12 ? ' class="long"' : ''}>${v}</b><span>${l}</span></${i == null ? 'div' : 'a'}>`).join('');
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('[data-city]');
    if (a) ctx.setCity(+a.dataset.city);
  });

  // ---------------- officials' dashboard ----------------
  let sortKey = 'p', sortDir = -1, filter = 'all';
  const COLS = [
    ['name', 'City'], ['now24', 'Last 24 h'], ['d0', 'Next 24 h'], ['d1', 'Day 2'], ['d2', 'Day 3'],
    ['p', 'Chance unsafe'], ['trend', 'Trend'], ['best', 'Cleanest daylight hours'], ['actual', 'Actual next 24 h'],
  ];
  const sortVal = (o, k) => (k === 'name' || k === 'trend' ? o[k] : k[0] === 'd' && k.length === 2 ? o.days[+k[1]] : k === 'best' ? (o.best ? o.best.v : 1e9) : o[k] ?? -1);

  function dashRows() {
    let rows = all();
    if (filter === 'risk') rows = rows.filter((o) => o.p >= 0.66);
    if (filter === 'watch') rows = rows.filter((o) => o.p >= 0.33 && o.p < 0.66);
    return rows.sort((a, b) => {
      const x = sortVal(a, sortKey), y = sortVal(b, sortKey);
      return (x > y ? 1 : x < y ? -1 : 0) * sortDir;
    });
  }
  const cell = (v) => `<td><span class="pill" style="--c:${band(v)[2]};--t:${band(v)[3]}">${Math.round(v)}</span></td>`;
  function renderDash() {
    $('clock3').textContent = fmt(replay.time(state.t), true) + ' IST' + (state.t === last ? ' · latest' : '');
    kpis($('dashKpis'));
    const rows = dashRows();
    $('dashTable').innerHTML = `<thead><tr>${COLS.map(([k, l]) => `<th data-k="${k}" class="${k === sortKey ? (sortDir > 0 ? 'asc' : 'desc') : ''}">${l}</th>`).join('')}</tr></thead><tbody>${rows.map((o) => {
      const [r, c] = risk(o.p);
      const err = o.actual == null ? '' : ` <small class="${Math.abs(o.actual - o.days[0]) < 15 ? 'ok' : 'off'}">(${o.actual > o.days[0] ? '+' : ''}${Math.round(o.actual - o.days[0])})</small>`;
      return `<tr data-city="${o.i}"><td><b>${esc(o.name)}</b></td>${cell(o.now24)}${cell(o.days[0])}${cell(o.days[1])}${cell(o.days[2])}
        <td><div class="riskbar"><i style="width:${o.p * 100}%;background:${c}"></i></div><span class="risk">${Math.round(o.p * 100)}% · ${r}</span></td>
        <td class="trend ${o.trend}">${o.trend === 'worse' ? '↗ worse' : o.trend === 'better' ? '↘ better' : '→ steady'}</td>
        <td>${bestText(o)}</td><td>${o.actual == null ? '<small>not yet known</small>' : Math.round(o.actual) + err}</td></tr>`;
    }).join('') || `<tr><td colspan="${COLS.length}">No cities in this group right now.</td></tr>`}</tbody>`;
  }
  $('dashTable').addEventListener('click', (e) => {
    const th = e.target.closest('th');
    if (th) {
      sortDir = th.dataset.k === sortKey ? -sortDir : th.dataset.k === 'name' ? 1 : -1;
      sortKey = th.dataset.k;
      renderDash();
      return;
    }
    if (e.target.closest('tr[data-city]')) location.hash = '#/forecast';
  });
  $('dashFilter').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    filter = b.dataset.f;
    $('dashFilter').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    renderDash();
  });

  const stamp = () => replay.time(state.t).toISOString().slice(0, 13).replace('T', '_') + 'h';
  $('csv').onclick = () => {
    const head = ['city', 'issued_ist', 'last24h_pm25', 'next24h_pm25', 'day2_pm25', 'day3_pm25', 'next24h_low', 'next24h_high',
      'chance_above_60', 'risk', 'trend', 'band_next24h', 'cleanest_daylight_window', 'actual_next24h'];
    const lines = all().sort((a, b) => b.p - a.p).map((o) => [
      o.name, fmt(replay.time(state.t), true), o.now24.toFixed(1), ...o.days.map((v) => v.toFixed(1)),
      avg(o.f.lo.slice(0, 24)).toFixed(1), avg(o.f.hi.slice(0, 24)).toFixed(1), o.p.toFixed(3), risk(o.p)[0],
      o.trend, band(o.days[0])[1], bestText(o), o.actual == null ? '' : o.actual.toFixed(1),
    ].map((v) => (/[",]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(','));
    const blob = new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `airsense_outlook_${stamp()}.csv` });
    a.click();
    toast('Downloaded ' + a.download);
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  $('print').onclick = () => {
    const rows = all().sort((a, b) => b.p - a.p);
    const high = rows.filter((o) => o.p >= 0.66);
    const watch = rows.filter((o) => o.p >= 0.33 && o.p < 0.66);
    const when = fmt(replay.time(state.t), true);
    $('bulletin').className = '';
    $('bulletin').innerHTML = `
      <header><div><h1>AirSense India</h1><p>72-hour PM2.5 air-quality outlook · 30 cities</p></div><div class="issued">Issued ${when} IST<br>Bulletin ${stamp()}</div></header>
      <h2>Summary</h2>
      <p><b>${rows.filter((o) => o.days[0] > LIMIT).length} of ${rows.length}</b> cities are expected to average above India's 24-hour PM2.5 standard (60 µg/m³) in the next 24 hours.
      ${high.length ? `High risk: <b>${high.map((o) => esc(o.name)).join(', ')}</b>.` : 'No city is at high risk.'}
      ${watch.length ? ` Watch: ${watch.map((o) => esc(o.name)).join(', ')}.` : ''}</p>
      <h2>City outlook</h2>
      <table><thead><tr><th>City</th><th>Last 24 h</th><th>Next 24 h</th><th>Day 2</th><th>Day 3</th><th>Band (next 24 h)</th><th>Chance above 60</th><th>Trend</th></tr></thead>
      <tbody>${rows.map((o) => `<tr><td>${esc(o.name)}</td><td>${Math.round(o.now24)}</td><td><b>${Math.round(o.days[0])}</b></td><td>${Math.round(o.days[1])}</td><td>${Math.round(o.days[2])}</td><td><i style="background:${band(o.days[0])[2]}"></i>${band(o.days[0])[1]}</td><td>${Math.round(o.p * 100)}% (${risk(o.p)[0]})</td><td>${o.trend}</td></tr>`).join('')}</tbody></table>
      <h2>Suggested public advice</h2>
      <ul>${[...new Set(rows.map((o) => band(o.days[0])[1]))].map((b) => `<li><b>${b}</b> (${rows.filter((o) => band(o.days[0])[1] === b).map((o) => esc(o.name)).join(', ')}): ${ADVICE[b][1]}</li>`).join('')}</ul>
      <h2>About this bulletin</h2>
      <p class="small">Forecasts by the AirSense neural network from the previous 7 days of air-quality (CAMS model, via Open-Meteo) and ERA5 weather data. Values are 24-hour average PM2.5 in µg/m³; bands follow CPCB AQI breakpoints. Typical error one day ahead is about ±${Math.round(meta.leaderboard.find((r) => r.name === 'AirSense network').mae[24])} µg/m³. This is a research prototype: it supports, and does not replace, official CPCB and IMD advisories.</p>`;
    window.print();
  };

  // ---------------- compare ----------------
  const pick = ['Delhi', 'Mumbai', 'Bengaluru'].map((n) => cities.findIndex((c) => c.name === n)).map((i, k) => (i >= 0 ? i : k));
  const options = cities.map((c, i) => [c.name, i]).sort();
  $('cmpPick').innerHTML = pick.map((_, k) => `<label class="cmp-sel"><i style="background:${CMP_COLORS[k]}"></i><select data-k="${k}" aria-label="City ${k + 1}">
    ${k ? '<option value="-1">— none —</option>' : ''}${options.map(([n, i]) => `<option value="${i}">${esc(n)}</option>`).join('')}</select></label>`).join('');
  $('cmpPick').querySelectorAll('select').forEach((s, k) => { s.value = pick[k]; s.onchange = () => { pick[k] = +s.value; renderCompare(); }; });

  function renderCompare() {
    const chosen = pick.map((i, k) => [i, k]).filter(([i]) => i >= 0);
    const os = chosen.map(([i]) => outlook(i));
    const cleanest = os.reduce((a, b) => (b.days[0] < a.days[0] ? b : a));
    $('cmpCards').innerHTML = os.map((o, j) => {
      const k = chosen[j][1];
      return `<div class="card cmp" style="--c:${CMP_COLORS[k]}">
        <div class="cmp-top"><h3>${esc(o.name)}</h3>${o === cleanest && os.length > 1 ? '<em class="tag">Cleanest</em>' : ''}</div>
        <div class="cmp-main">${level(o.days[0], 56)}<div><b>${Math.round(o.days[0])}</b><small>next 24 h · ${band(o.days[0])[1]}</small></div></div>
        <dl><dt>Chance unsafe</dt><dd>${Math.round(o.p * 100)}%</dd>
        <dt>Day 2 / Day 3</dt><dd>${Math.round(o.days[1])} / ${Math.round(o.days[2])}</dd>
        <dt>Trend</dt><dd>${o.trend}</dd>
        <dt>Best time outside</dt><dd>${bestText(o)}</dd>
        <dt>Cigarette equivalent</dt><dd>${(o.days[0] / 22).toFixed(1)} a day</dd></dl></div>`;
    }).join('');
    const series = os.map((o, j) => {
      const vals = [];
      for (let h = -24; h <= 0; h++) vals.push(value(o.i, state.t + h));
      return { name: o.name, color: CMP_COLORS[chosen[j][1]], values: vals.concat(o.f.mid) };
    });
    $('cmpLegend').innerHTML = series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('');
    lineChart($('cmpChart'), {
      series, height: 320, marker: 24, yTitle: tr('Dust level (PM2.5)'), refLine: { value: LIMIT, label: tr('safe limit 60') },
      xLabel: (i, long) => fmt(replay.time(state.t - 24 + i), long),
    });
  }

  // ---------------- home rankings ----------------
  function rankings() {
    const rows = all();
    const li = (o, v, extra = '') => `<li data-city="${o.i}"><span class="badge" style="--c:${band(v)[2]};--t:${band(v)[3]}">${Math.round(v)}</span><b>${esc(o.name)}</b>${extra}</li>`;
    $('rankWorst').innerHTML = [...rows].sort((a, b) => b.now24 - a.now24).slice(0, 6).map((o) => li(o, o.now24)).join('');
    $('rankBest').innerHTML = [...rows].sort((a, b) => a.now24 - b.now24).slice(0, 6).map((o) => li(o, o.now24)).join('');
    $('rankMove').innerHTML = [...rows].sort((a, b) => Math.abs(b.days[0] - b.now24) - Math.abs(a.days[0] - a.now24)).slice(0, 6)
      .map((o) => { const d = o.days[0] - o.now24; return li(o, o.days[0], `<em class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(Math.round(d))}</em>`); }).join('');
  }

  // ---------------- city page extras: hourly strip, pollutants, weather ----------------
  const POLL = [[0, 'PM2.5', 'µg/m³', 'Fine dust and smoke'], [1, 'PM10', 'µg/m³', 'Coarse dust'], [2, 'NO₂', 'µg/m³', 'Traffic fumes'],
    [3, 'O₃', 'µg/m³', 'Ozone (sunlight + fumes)'], [4, 'SO₂', 'µg/m³', 'Industry and coal'], [5, 'CO', 'µg/m³', 'Burning fuel']];
  function bars(vals, color) {
    const max = Math.max(...vals, 1e-6), n = vals.length, w = 100 / n;
    return `<svg class="mini" viewBox="0 0 100 28" preserveAspectRatio="none">${vals.map((v, k) => {
      const h = Math.max((v / max) * 26, 0.8);
      return `<rect x="${k * w + 0.15}" y="${28 - h}" width="${w - 0.3}" height="${h}" rx="0.4" fill="${typeof color === 'function' ? color(v) : color}"/>`;
    }).join('')}</svg>`;
  }
  function series(i, ch, fn = (v) => v) {
    const out = [];
    for (let h = -47; h <= 0; h++) out.push(fn(value(i, state.t + h, ch), state.t + h));
    return out;
  }
  const row = (label, sub, now, unit, vals, color, extra = '') => `<div class="prow"><div class="pname"><b>${label}</b><small>${sub}</small></div>
    <div class="pnow">${now}<small>${unit}</small>${extra}</div>${bars(vals, color)}
    <div class="pmm"><small>min</small>${Math.round(Math.min(...vals))}<small>max</small>${Math.round(Math.max(...vals))}</div></div>`;
  function cityExtras() {
    const i = state.city, o = outlook(i);
    stopListening();
    renderPeople(o.days[0]);
    renderPlanner(o, state.t, replay, hourName);
    renderRecord(i, outlook, replay);
    $('hourly').innerHTML = o.f.mid.slice(0, 24).map((v, h) => {
      const d = replay.time(state.t + 1 + h), best = o.best && h >= o.best.h && h < o.best.h + 2;
      return `<div class="hr${best ? ' best' : ''}" title="${band(v)[1]}"><small>${d.toLocaleString('en-IN', { timeZone: 'UTC', hour: 'numeric', hour12: true })}</small>
        <span class="dot" style="--c:${band(v)[2]}"></span><b>${Math.round(v)}</b><small class="rng">${Math.round(o.f.lo[h])}–${Math.round(o.f.hi[h])}</small></div>`;
    }).join('');
    $('pollutants').innerHTML = POLL.map(([ch, name, unit, sub]) => {
      const vals = series(i, ch);
      return row(name, sub, Math.round(vals[47]), unit, vals, ch === 0 ? (v) => band(v)[2] : '#4a76c9');
    }).join('');
    const ws = series(i, 8, (u, t) => Math.hypot(u, value(i, t, 9)));
    const u = value(i, state.t, 8), v = value(i, state.t, 9);
    const toward = (Math.atan2(u, v) * 180) / Math.PI;
    $('weather').innerHTML = [
      row('Temperature', 'Air at 2 m', Math.round(value(i, state.t, 6)), '°C', series(i, 6), '#d9733a'),
      row('Humidity', 'Moisture in air', Math.round(value(i, state.t, 7)), '%', series(i, 7), '#2a8fbd'),
      row('Wind', 'Speed and direction', Math.round(ws[47]), 'km/h', ws, '#2a9d8f', `<i class="arrow" style="transform:rotate(${toward}deg)" title="blowing toward">↑</i>`),
      row('Rain', 'Each hour', value(i, state.t, 11).toFixed(1), 'mm', series(i, 11), '#3d5fc4'),
      row('Pressure', 'Surface', Math.round(value(i, state.t, 10)), 'hPa', series(i, 10, (p) => p - 900), '#7a5ea8'),
    ].join('');
  }

  // ---------------- search palette (Ctrl+K) ----------------
  const PAGES = [['Home', '#/'], ['City forecast', '#/forecast'], ["Officials' dashboard", '#/dashboard'], ['Compare cities', '#/compare'], ['Insights', '#/insights'], ['Method & data', '#/method']];
  let sel = 0, items = [];
  function openPalette() { $('palette').hidden = false; $('paletteInput').value = ''; fillPalette(); $('paletteInput').focus(); }
  function closePalette() { $('palette').hidden = true; }
  function fillPalette() {
    const q = $('paletteInput').value.trim().toLowerCase();
    const rows = all();
    items = [
      ...rows.filter((o) => o.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name))
        .map((o) => ({ label: o.name, hint: `${Math.round(o.days[0])} next 24 h · ${band(o.days[0])[1]}`, color: band(o.days[0])[2], go: () => { ctx.setCity(o.i); location.hash = '#/forecast'; } })),
      ...PAGES.filter(([n]) => n.toLowerCase().includes(q)).map(([n, h]) => ({ label: n, hint: 'Page', go: () => { location.hash = h; } })),
    ].slice(0, 9);
    sel = Math.min(sel, Math.max(items.length - 1, 0));
    $('paletteList').innerHTML = items.map((it, k) => `<li class="${k === sel ? 'on' : ''}" data-k="${k}">${it.color ? `<i style="background:${it.color}"></i>` : '<i class="pg"></i>'}${esc(it.label)}<small>${esc(it.hint)}</small></li>`).join('') || '<li class="empty">No match</li>';
  }
  $('searchBtn').onclick = openPalette;
  $('palette').addEventListener('click', (e) => {
    const li = e.target.closest('li[data-k]');
    if (li) { items[+li.dataset.k].go(); closePalette(); } else if (e.target.id === 'palette') closePalette();
  });
  $('paletteInput').addEventListener('input', () => { sel = 0; fillPalette(); });
  addEventListener('keydown', (e) => {
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !/input|select|textarea/i.test(document.activeElement.tagName))) { e.preventDefault(); openPalette(); return; }
    if ($('palette').hidden) return;
    if (e.key === 'Escape') closePalette();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(items.length, 1); fillPalette(); }
    if (e.key === 'Enter' && items[sel]) { items[sel].go(); closePalette(); }
  });

  // ---------------- router ----------------
  const ROUTES = {
    home: () => { kpis($('snapshot')); rankings(); $('snapWhen').textContent = 'Data for ' + fmt(replay.time(state.t), true) + ' IST. Move the time slider on the map to replay any moment.'; },
    forecast: () => { renders.studio(); cityExtras(); },
    dashboard: () => { renderDash(); renderNationalRecord(cities, outlook, replay); },
    compare: renderCompare,
    insights: () => { renders.dna(); renders.sparks(); },
    method: renders.lab,
  };
  let current = null;
  function route() {
    const name = (location.hash.replace(/^#\/?/, '').split('/')[0]) || 'home';
    const page = ROUTES[name] ? name : 'home';
    document.querySelectorAll('.page').forEach((p) => { p.hidden = p.dataset.page !== page; });
    document.querySelectorAll('nav [data-route]').forEach((a) => a.classList.toggle('active', a.dataset.route === page));
    if (current !== page) scrollTo(0, 0);
    document.body.classList.remove('menu-open');
    $('menuBtn').setAttribute('aria-expanded', 'false');
    current = page;
    document.title = `AirSense India — ${{ home: 'know your air 3 days ahead', forecast: 'city forecast', dashboard: "officials' dashboard", compare: 'compare cities', insights: 'insights', method: 'method & data' }[page]}`;
    ROUTES[page]();
  }
  initListen();
  initLocate(cities, ctx.setCity);
  initPlanner();
  initPoster({ state, outlook, replay, level, fmt, hourName });
  addEventListener('hashchange', route);
  addEventListener('langchange', () => { if (current) ROUTES[current](); });

  return {
    route,
    refresh() { if (current === 'forecast') cityExtras(); else if (current) ROUTES[current](); },
    resize() { if (current) ROUTES[current](); },
  };
}
