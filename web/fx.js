// Quiet interface effects: scroll progress, card edge highlight, counters and toasts.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;

export function startEffects() {
  const bar = document.createElement('div');
  bar.id = 'progress';
  document.body.appendChild(bar);
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    document.body.classList.toggle('scrolled', scrollY > 40);
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('hashchange', () => setTimeout(onScroll, 50));
  onScroll();

  // A soft highlight follows the pointer along card edges (no movement of the card itself).
  if (fine && !reduced) {
    document.addEventListener('pointermove', (e) => {
      const card = e.target.closest?.('.card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', ((e.clientX - r.left) / r.width) * 100 + '%');
      card.style.setProperty('--my', ((e.clientY - r.top) / r.height) * 100 + '%');
    }, { passive: true });
  }
}

// Count a number up from its last value.
export function countTo(el, target, digits = 0, suffix = '') {
  const from = parseFloat(el.dataset.v || '0');
  el.dataset.v = target;
  if (reduced || !Number.isFinite(target)) { el.textContent = Number.isFinite(target) ? target.toFixed(digits) + suffix : '–'; return; }
  const t0 = performance.now(), dur = 500;
  cancelAnimationFrame(el._raf);
  (function step(now) {
    const k = Math.min((now - t0) / dur, 1), e = 1 - Math.pow(1 - k, 3);
    el.textContent = (from + (target - from) * e).toFixed(digits) + suffix;
    if (k < 1) el._raf = requestAnimationFrame(step);
  })(t0);
}

// Small confirmation message at the bottom of the screen.
export function toast(text) {
  let el = document.getElementById('toast');
  if (!el) {
    el = Object.assign(document.createElement('div'), { id: 'toast', role: 'status' });
    document.body.appendChild(el);
  }
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2600);
}
