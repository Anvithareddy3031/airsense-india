// Nearest-city finder, outdoor-time planner and the printable notice-board poster.
import { band, HORIZON } from './model.js';
import { summaryHTML, t as tr } from './i18n.js';
import { PEOPLE, tierOf } from './extras.js';

const $ = (id) => document.getElementById(id);
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

// ---------------- use my location ----------------
// The distance is worked out here in the browser; the position is never sent or saved.
function km(aLat, aLon, b) {
  const r = Math.PI / 180, dLat = (b.lat - aLat) * r, dLon = (b.lon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export function initLocate(cities, setCity) {
  const note = $('nearNote'), btn = $('locateBtn');
  const say = (text) => { note.textContent = text; note.hidden = !text; };
  if (!navigator.geolocation) { btn.hidden = true; return; }
  $('city').addEventListener('change', () => say(''));
  btn.onclick = () => {
    btn.disabled = true;
    say('Finding your nearest city…');
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      btn.disabled = false;
      const near = cities.map((c, i) => ({ i, name: c.name, d: km(coords.latitude, coords.longitude, c) })).reduce((a, b) => (b.d < a.d ? b : a));
      const d = Math.round(near.d);
      if (d > 500) { say('You seem to be outside the area this site covers. Please choose a city.'); return; }
      setCity(near.i);
      say(d > 50 ? `Nearest city: ${near.name}, ${d} km away. Your local air may be different.` : `Nearest city: ${near.name}, ${d} km away.`);
    }, () => { btn.disabled = false; say('Could not get your location. Please choose a city.'); }, { timeout: 12000, maximumAge: 600000 });
  };
}

// ---------------- plan my time outside ----------------
const WHEN = { day: [6, 18], morning: [5, 10], evening: [16, 21] };   // start and end hour
export function windows(mid, timeAt, hours, when) {
  const [from, to] = WHEN[when], days = new Map();
  for (let h = 0; h + hours <= HORIZON; h++) {
    const d = timeAt(h), start = d.getUTCHours();
    if (start < from || start + hours > to) continue;
    const key = d.toISOString().slice(0, 10), v = mean(mid.slice(h, h + hours));
    if (!days.has(key) || v < days.get(key).v) days.set(key, { h, v });
  }
  return [...days.values()];
}
let planner = null;
export function renderPlanner(o, t, replay, hourName) {
  planner = () => {
    const hours = +$('planHours').value;
    const found = windows(o.f.mid, (h) => replay.time(t + 1 + h), hours, $('planWhen').value);
    const best = Math.min(...found.map((w) => w.v));
    $('planOut').innerHTML = found.map((w) => {
      const b = band(w.v);
      return `<li class="${w.v === best ? 'best' : ''}" style="--c:${b[2]}"><b>${hourName(replay.time(t + 1 + w.h))} to ${hourName(replay.time(t + 1 + w.h + hours))}</b><span>${Math.round(w.v)} · ${b[1]}</span>${w.v === best ? '<em>Cleanest</em>' : ''}</li>`;
    }).join('');
    $('planNote').textContent = best > 120 ? 'Even the cleanest time is unhealthy. Stay indoors if you can.'
      : best > 60 ? 'Even the cleanest time is above the safe limit. Keep it short.' : 'The cleanest time is within the safe limit.';
  };
  planner();
}
export function initPlanner() { $('planHours').onchange = $('planWhen').onchange = () => planner?.(); }

// ---------------- notice-board poster ----------------
// Always uses the latest forecast, even if the page has been moved back in time.
export function initPoster({ state, outlook, replay, level, fmt, hourName }) {
  $('posterBtn').onclick = async () => {
    const last = replay.hours - 1, o = outlook(state.city, last), b = band(o.days[0]), tier = tierOf(o.days[0]);
    const best = o.best && [hourName(replay.time(last + 1 + o.best.h)), hourName(replay.time(last + 3 + o.best.h))];
    $('bulletin').className = 'poster';
    $('bulletin').innerHTML = `
      <header><div><h1>${o.name}</h1><p>Air quality forecast for the next 3 days</p></div><div class="issued"><span>Forecast made at</span><br><b>${fmt(replay.time(last), true)}</b></div></header>
      <div class="main" style="--c:${b[2]}"><div class="lv">${level(o.days[0], 120)}<small>1 is best, 6 is worst</small></div><p>${summaryHTML({ city: o.name, chip: `<b>${b[1].toLowerCase()}</b>`, val: Math.round(o.days[0]), above: o.days[0] > 60, trend: { worse: 'worse', better: 'better', steady: 'same' }[o.trend] })}</p></div>
      <div class="pdays">${o.days.map((v, d) => `<div style="--c:${band(v)[2]}"><small>${['Next 24 hours', 'Day 2', 'Day 3'][d]}</small><b>${Math.round(v)}</b><span>${band(v)[1]}</span></div>`).join('')}</div>
      ${best ? `<h2>Best time to go outside</h2><p class="when"><b>${best[0]} to ${best[1]}</b></p>` : ''}
      <h2>What should I do?</h2>
      <div class="pp">${PEOPLE.map((p) => `<div><b>${p[0]}</b><p>${p[tier]}</p></div>`).join('')}</div>
      <p class="small">Numbers are PM2.5 (tiny dust) in µg/m³. India's safe limit for a day is 60.</p>
      <p class="small">Research prototype, not an official Government service. Made by AI from atmospheric-model data, not from local sensors.</p>
      <p class="small"><b>${location.host}</b></p>`;
    await new Promise((r) => setTimeout(r, 150));   // let the translation finish
    window.print();
  };
}
