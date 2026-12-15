// Recent track record, advice by type of person, and reading the forecast aloud.
import { lineChart } from './charts.js';
import { band } from './model.js';
import { toast } from './fx.js';
import { getLang, t as tr } from './i18n.js';

const $ = (id) => document.getElementById(id);
const LIMIT = 60, DAYS = 30;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

// ---------------- track record ----------------
// Re-runs the forecast as it stood on each of the last 30 days (the model only sees hours
// up to that moment) and compares the next-24-hour average with what followed.
const records = new Map();
function record(i, outlook, replay) {
  if (records.has(i)) return records.get(i);
  const last = replay.hours - 1, rows = [];
  for (let k = DAYS; k >= 1; k--) {
    const t = last - 24 * k, o = outlook(i, t);
    rows.push({ t, forecast: o.days[0], actual: o.actual, guess: o.now24, warned: o.p >= 0.5 });
  }
  const unsafe = rows.filter((r) => r.actual > LIMIT);
  const out = {
    rows, unsafe: unsafe.length,
    miss: mean(rows.map((r) => Math.abs(r.forecast - r.actual))),
    guessMiss: mean(rows.map((r) => Math.abs(r.guess - r.actual))),
    level: rows.filter((r) => band(r.forecast)[1] === band(r.actual)[1]).length,
    caught: unsafe.filter((r) => r.warned).length,
    falseAlarms: rows.filter((r) => r.warned && r.actual <= LIMIT).length,
  };
  records.set(i, out);
  return out;
}
const stat = (v, label) => `<div><b>${v}</b><small>${label}</small></div>`;

export function renderRecord(i, outlook, replay) {
  const r = record(i, outlook, replay);
  $('recordStats').innerHTML = [
    stat(`±${r.miss.toFixed(1)}`, 'average mistake'),
    stat(`±${r.guessMiss.toFixed(1)}`, 'mistake if you guess “same as today”'),
    stat(`${r.level}/${DAYS}`, 'days with the right health level'),
    r.unsafe ? stat(`${r.caught}/${r.unsafe}`, 'unsafe days warned in advance') : stat('0', 'unsafe days in this period'),
    stat(r.falseAlarms, 'false alarms'),
  ].join('');
  lineChart($('recordChart'), {
    height: 240, yTitle: tr('Dust level (PM2.5)'), refLine: { value: LIMIT, label: tr('safe limit 60') },
    series: [
      { name: tr('AI forecast'), color: '#2f6fb5', values: r.rows.map((x) => x.forecast) },
      { name: tr('What really happened'), color: '#12233d', values: r.rows.map((x) => x.actual), dash: [3, 4] },
    ],
    xLabel: (k) => tr(replay.time(r.rows[k].t + 1).toLocaleDateString('en-IN', { timeZone: 'UTC', day: 'numeric', month: 'short' })),
  });
}

let national = null;
export async function renderNationalRecord(cities, outlook, replay) {
  if (!national) {
    const sum = { unsafe: 0, caught: 0, falseAlarms: 0, miss: 0, guessMiss: 0, level: 0 };
    for (let i = 0; i < cities.length; i++) {
      const r = record(i, outlook, replay);
      for (const k in sum) sum[k] += r[k];
      if (i % 3 === 2) await new Promise((ok) => setTimeout(ok));   // keep the page responsive
    }
    national = sum;
  }
  const n = cities.length, s = national;
  $('nationalRecord').innerHTML = [
    stat(`${s.caught}/${s.unsafe}`, 'unsafe city-days warned in advance'),
    stat(s.falseAlarms, 'false alarms'),
    stat(`${Math.round((100 * s.level) / (n * DAYS))}%`, 'of days had the right health level'),
    stat(`±${(s.miss / n).toFixed(1)}`, 'average mistake'),
    stat(`±${(s.guessMiss / n).toFixed(1)}`, 'mistake if you guess “same as today”'),
  ].join('');
}

// ---------------- advice by type of person ----------------
// Three tiers on the next-24-hour average: up to 60, 61 to 120, above 120.
export const PEOPLE = [
  ['Children', 'Outdoor play and sports are fine.', 'Keep outdoor play short. Choose the cleanest hours.', 'Keep play and sports indoors.'],
  ['Older people', 'A normal walk outside is fine.', 'Take shorter, slower walks in the cleanest hours.', 'Stay indoors and keep windows shut.'],
  ['Asthma or heart trouble', 'Usually fine. Keep your medicine with you.', 'Avoid hard effort outside. Keep your medicine with you.', 'Stay indoors. See a doctor if breathing gets harder.'],
  ['Outdoor workers', 'Normal work is fine.', 'Take more breaks, and wear an N95 mask near traffic or dust.', 'Wear an N95 mask. Move heavy work to the cleanest hours.'],
];
export const tierOf = (next24) => (next24 <= 60 ? 1 : next24 <= 120 ? 2 : 3);
export function renderPeople(next24) {
  const tier = tierOf(next24);
  $('people').innerHTML = PEOPLE.map((p) => `<div class="person" style="--c:${band(next24)[2]}"><b>${p[0]}</b><p>${p[tier]}</p></div>`).join('');
}

// ---------------- listen ----------------
const VOICE = { en: 'en-IN', hi: 'hi-IN', te: 'te-IN' };
const synth = window.speechSynthesis;
const label = (on) => { $('listenBtn').textContent = on ? 'Stop' : 'Listen'; };
export function stopListening() { if (synth && (synth.speaking || synth.pending)) synth.cancel(); label(false); }
export function initListen() {
  if (!synth) { $('listenBtn').hidden = true; return; }
  synth.getVoices();      // some browsers only start loading voices when asked
  $('listenBtn').onclick = () => {
    if (synth.speaking || synth.pending) { stopListening(); return; }
    const code = getLang(), voices = synth.getVoices();
    const own = voices.filter((v) => v.lang.replace('_', '-').toLowerCase().startsWith(code));
    if (voices.length && !own.length) { toast(tr('This device has no voice for this language')); return; }
    const text = [...$('summary').querySelectorAll('.big p, .plan-head h3, .plan-head p')]
      .map((p) => p.textContent.replace(/\s+/g, ' ').trim().replace(/[^.।]$/, '$&.')).join(' ');
    const u = new SpeechSynthesisUtterance(text);
    u.lang = VOICE[code];
    u.voice = own.find((v) => v.lang.replace('_', '-') === VOICE[code]) || own[0] || null;
    u.rate = 0.95;
    u.onend = u.onerror = () => label(false);
    label(true);
    synth.speak(u);
  };
  for (const ev of ['hashchange', 'langchange', 'pagehide']) addEventListener(ev, stopListening);
}
