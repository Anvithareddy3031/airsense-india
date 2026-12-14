// Small canvas charts with hover read-outs.
const INK = '#12233d', MUTED = '#5b6b80', GRID = 'rgba(18,35,61,.09)';

function setup(canvas, height) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.parentElement.clientWidth || 600;
  canvas.width = w * dpr;
  canvas.height = height * dpr;
  canvas.style.height = height + 'px';
  canvas.style.width = '100%';
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, height);
  g.font = '11px Inter, "Segoe UI", sans-serif';
  return { g, w, h: height };
}

function niceMax(v) {
  const step = (v || 1) / 4;
  const p = 10 ** Math.floor(Math.log10(step));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((m) => m >= step) * 4;
}

export function tooltip(html, ev) {
  const t = document.getElementById('tip');
  if (!html) { t.style.opacity = 0; return; }
  t.innerHTML = html;
  t.style.opacity = 1;
  t.style.left = Math.min(ev.clientX + 14, innerWidth - t.offsetWidth - 8) + 'px';
  t.style.top = ev.clientY + 14 + 'px';
}

// series: [{name, color, values (null allowed), dash}], band: {lo, hi, color}
export function lineChart(canvas, { series, band, height = 300, xLabel, marker, refLine, yTitle }) {
  const { g, w, h } = setup(canvas, height);
  const m = { l: 44, r: 12, t: 18, b: 26 };
  const n = Math.max(...series.map((s) => s.values.length));
  const all = series.flatMap((s) => s.values).concat(band ? band.hi : []).filter((v) => v != null);
  const max = niceMax(Math.max(...all, refLine ? refLine.value : 0) * 1.05);
  const X = (i) => m.l + (i / (n - 1)) * (w - m.l - m.r);
  const Y = (v) => h - m.b - (v / max) * (h - m.t - m.b);

  function draw(hover) {
    g.clearRect(0, 0, w, h);
    g.lineWidth = 1;
    g.strokeStyle = GRID;
    g.fillStyle = MUTED;
    g.textAlign = 'right';
    for (let k = 0; k <= 4; k++) {
      const v = (max * k) / 4;
      g.beginPath(); g.moveTo(m.l, Y(v)); g.lineTo(w - m.r, Y(v)); g.stroke();
      g.fillText(+v.toFixed(1), m.l - 6, Y(v) + 3);
    }
    if (yTitle) { g.textAlign = 'left'; g.fillText(yTitle, 4, 10); }
    g.textAlign = 'center';
    const ticks = Math.max(2, Math.min(6, Math.floor((w - m.l) / 110)));
    for (let k = 0; k <= ticks; k++) {
      const i = Math.round(((n - 1) * k) / ticks);
      g.fillText(xLabel(i), Math.min(Math.max(X(i), m.l + 16), w - 26), h - 8);
    }
    if (band) {
      g.fillStyle = band.color;
      g.beginPath();
      let started = false;
      band.hi.forEach((v, i) => {
        if (v == null) return;
        if (started) g.lineTo(X(i), Y(v)); else { g.moveTo(X(i), Y(v)); started = true; }
      });
      for (let i = band.lo.length - 1; i >= 0; i--) {
        if (band.lo[i] != null) g.lineTo(X(i), Y(band.lo[i]));
      }
      g.fill();
    }
    if (refLine) {
      g.strokeStyle = 'rgba(18,35,61,.45)';
      g.setLineDash([2, 4]);
      g.beginPath(); g.moveTo(m.l, Y(refLine.value)); g.lineTo(w - m.r, Y(refLine.value)); g.stroke();
      g.setLineDash([]);
      g.fillStyle = MUTED; g.textAlign = 'right';
      g.fillText(refLine.label, w - m.r, Y(refLine.value) - 5);
    }
    if (marker != null) {
      g.strokeStyle = 'rgba(18,35,61,.4)';
      g.beginPath(); g.moveTo(X(marker), m.t); g.lineTo(X(marker), h - m.b); g.stroke();
      g.fillStyle = INK; g.textAlign = 'left';
      g.fillText('forecast starts', X(marker) + 5, m.t + 8);
    }
    for (const s of series) {
      g.strokeStyle = s.color;
      g.lineWidth = 2;
      g.setLineDash(s.dash || []);
      g.beginPath();
      let pen = false;
      s.values.forEach((v, i) => {
        if (v == null) { pen = false; return; }
        if (pen) g.lineTo(X(i), Y(v)); else g.moveTo(X(i), Y(v));
        pen = true;
      });
      g.stroke();
    }
    g.setLineDash([]);
    if (hover != null) {
      g.strokeStyle = 'rgba(18,35,61,.3)'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(X(hover), m.t); g.lineTo(X(hover), h - m.b); g.stroke();
      for (const s of series) {
        const v = s.values[hover];
        if (v == null) continue;
        g.fillStyle = s.color;
        g.beginPath(); g.arc(X(hover), Y(v), 4, 0, 7); g.fill();
      }
    }
  }
  draw();
  canvas.onmousemove = (e) => {
    const r = canvas.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - m.l) / (w - m.l - m.r)) * (n - 1));
    if (i < 0 || i >= n) return;
    draw(i);
    const rows = series.filter((s) => s.values[i] != null)
      .map((s) => `<div><i style="background:${s.color}"></i>${s.name}<b>${s.values[i].toFixed(1)}</b></div>`);
    if (band && band.lo[i] != null) {
      rows.push(`<div><i></i>80% range<b>${band.lo[i].toFixed(0)}–${band.hi[i].toFixed(0)}</b></div>`);
    }
    tooltip(`<strong>${xLabel(i, true)}</strong>${rows.join('')}`, e);
  };
  canvas.onmouseleave = () => { draw(); tooltip(); };
}

export function reliabilityChart(canvas, bins, height = 260) {
  const { g, w, h } = setup(canvas, height);
  const size = Math.min(w - 60, h - 46);
  const x0 = 44, y0 = h - 34;
  const X = (v) => x0 + v * size, Y = (v) => y0 - v * size;
  g.strokeStyle = GRID; g.fillStyle = MUTED;
  for (let k = 0; k <= 4; k++) {
    const v = k / 4;
    g.beginPath(); g.moveTo(X(0), Y(v)); g.lineTo(X(1), Y(v)); g.stroke();
    g.textAlign = 'right'; g.fillText(v * 100 + '%', x0 - 6, Y(v) + 3);
    g.textAlign = 'center'; g.fillText(v * 100 + '%', X(v), y0 + 15);
  }
  g.fillText('predicted chance', X(0.5), h - 4);
  g.setLineDash([3, 4]); g.strokeStyle = MUTED;
  g.beginPath(); g.moveTo(X(0), Y(0)); g.lineTo(X(1), Y(1)); g.stroke();
  g.setLineDash([]);
  g.strokeStyle = '#3987e5'; g.lineWidth = 2; g.beginPath();
  bins.forEach(([p, o], i) => (i ? g.lineTo(X(p), Y(o)) : g.moveTo(X(p), Y(o))));
  g.stroke();
  g.fillStyle = '#3987e5';
  bins.forEach(([p, o]) => { g.beginPath(); g.arc(X(p), Y(o), 4.5, 0, 7); g.fill(); });
  canvas.onmousemove = (e) => {
    const r = canvas.getBoundingClientRect();
    const hit = bins.find(([p, o]) => Math.hypot(e.clientX - r.left - X(p), e.clientY - r.top - Y(o)) < 12);
    tooltip(hit && `<strong>${hit[2].toLocaleString()} forecasts</strong><div>predicted<b>${(hit[0] * 100).toFixed(0)}%</b></div><div>happened<b>${(hit[1] * 100).toFixed(0)}%</b></div>`, e);
  };
  canvas.onmouseleave = () => tooltip();
}

export function sparkline(canvas, values, color) {
  const { g, w, h } = setup(canvas, 46);
  const max = Math.max(...values);
  g.strokeStyle = color; g.lineWidth = 2; g.beginPath();
  values.forEach((v, i) => {
    const x = (i / (values.length - 1)) * (w - 4) + 2;
    const y = h - 4 - (v / max) * (h - 8);
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  });
  g.stroke();
}

// One cell per day, one row per year, coloured by the PM2.5 band.
export function calendar(canvas, values, startDate, bandOf) {
  const start = Date.parse(startDate + 'T00:00:00Z');
  const dates = values.map((_, i) => new Date(start + i * 864e5));
  const years = [...new Set(dates.map((d) => d.getUTCFullYear()))];
  const { g, w } = setup(canvas, years.length * 62 + 18);
  const cell = (w - 44) / 54;
  const cells = [];
  dates.forEach((d, i) => {
    const y = years.indexOf(d.getUTCFullYear());
    const jan = Date.UTC(d.getUTCFullYear(), 0, 1);
    const offset = (new Date(jan).getUTCDay() + 6) % 7;
    const doy = Math.floor((d.getTime() - jan) / 864e5) + offset;
    const x = 44 + Math.floor(doy / 7) * cell, yy = 18 + y * 62 + (doy % 7) * 8;
    g.fillStyle = bandOf(values[i])[2];
    g.fillRect(x, yy, Math.max(cell - 2, 1), 6.5);
    cells.push([x, yy, d, values[i]]);
  });
  g.fillStyle = MUTED;
  years.forEach((y, k) => g.fillText(y, 2, 18 + k * 62 + 30));
  ['Jan', 'Apr', 'Jul', 'Oct'].forEach((t, k) => g.fillText(t, 44 + k * 13 * cell, 11));
  canvas.onmousemove = (e) => {
    const r = canvas.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const c = cells.find(([x, y]) => mx >= x && mx < x + cell && my >= y && my < y + 8);
    tooltip(c && `<strong>${c[2].toISOString().slice(0, 10)}</strong><div>${bandOf(c[3])[1]}<b>${c[3]}</b></div>`, e);
  };
  canvas.onmouseleave = () => tooltip();
}
