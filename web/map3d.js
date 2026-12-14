// 3D particle terrain, city pillars and wind streaks.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const LON0 = 82.75, LAT0 = 21.75;
const toXZ = (lat, lon) => [(lon - LON0) * 0.93, -(lat - LAT0)];

// Continuous PM2.5 colour scale through the CPCB band colours.
const STOPS = [[0, '#1e9e5a'], [30, '#1e9e5a'], [60, '#8dc63f'], [90, '#f5c518'], [120, '#f28c28'], [250, '#d32f2f'], [380, '#9b1b4f']]
  .map(([v, h]) => [v, new THREE.Color(h)]);
export function scaleColor(v, out) {
  for (let k = 1; k < STOPS.length; k++) {
    if (v <= STOPS[k][0] || k === STOPS.length - 1) {
      const [a, ca] = STOPS[k - 1], [b, cb] = STOPS[k];
      return out.copy(ca).lerp(cb, Math.min(Math.max((v - a) / (b - a), 0), 1));
    }
  }
  return out;
}

export function createMap(canvas, labelRoot, terrain, cities, onPick) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0a1a33');
  scene.fog = new THREE.FogExp2('#0a1a33', 0.012);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const END = new THREE.Vector3(0, 33, 33), START = new THREE.Vector3(-40, 95, -6);
  camera.position.copy(reduced ? END : START);
  let intro = reduced ? 1 : 0;

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 1.1, 0.55, 0.12);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.enableZoom = false;       // the page must stay scrollable
  controls.enablePan = false;
  controls.maxPolarAngle = 1.35;
  controls.autoRotate = !reduced;
  controls.autoRotateSpeed = 0.35;
  canvas.addEventListener('pointerdown', () => { controls.autoRotate = false; });

  // soft round sprite for every point cloud
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const dg = dot.getContext('2d');
  const grad = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,.6)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  dg.fillStyle = grad;
  dg.fillRect(0, 0, 64, 64);
  const sprite = new THREE.CanvasTexture(dot);

  // terrain points
  const { lats, lons, elev } = terrain;
  const pos = [], col = [], pxz = [];
  const low = new THREE.Color('#1b3a6b'), high = new THREE.Color('#7fe3ff'), c = new THREE.Color();
  const R = 3;
  const at = (i, j) => elev[Math.min(i, lats.length - 1) * lons.length + Math.min(j, lons.length - 1)];
  for (let a = 0; a < (lats.length - 1) * R; a++) for (let b = 0; b < (lons.length - 1) * R; b++) {
    const i = Math.floor(a / R), j = Math.floor(b / R), fi = a / R - i, fj = b / R - j;
    const e = at(i, j) * (1 - fi) * (1 - fj) + at(i + 1, j) * fi * (1 - fj)
      + at(i, j + 1) * (1 - fi) * fj + at(i + 1, j + 1) * fi * fj;
    if (e <= 0.5) continue;
    const [x, z] = toXZ(lats[i] + fi * (lats[1] - lats[0]), lons[j] + fj * (lons[1] - lons[0]));
    const y = Math.pow(Math.min(e, 6500) / 6500, 0.6) * 3.2;
    pos.push(x, y, z);
    pxz.push(x, z);
    c.copy(low).lerp(high, Math.pow(Math.min(e / 5000, 1), 0.45));
    col.push(c.r, c.g, c.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const baseCol = Float32Array.from(col);
  scene.add(new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.2, map: sprite, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false,
  })));
  let layer = 'pollution';

  // floating dust
  const DUST = 1400, dust = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) dust.set([(Math.random() - 0.5) * 60, Math.random() * 14, (Math.random() - 0.5) * 50], i * 3);
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  scene.add(new THREE.Points(dustGeo, new THREE.PointsMaterial({
    size: 0.16, map: sprite, color: '#b9a8ff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false,
  })));

  // city pillars
  const pillarGeo = new THREE.CylinderGeometry(0.17, 0.17, 1, 18, 1, true).translate(0, 0.5, 0);
  const capGeo = new THREE.SphereGeometry(0.24, 18, 12);
  const ringGeo = new THREE.RingGeometry(0.42, 0.52, 36).rotateX(-Math.PI / 2);
  const pillars = cities.map((city, i) => {
    const [x, z] = toXZ(city.lat, city.lon);
    const mat = new THREE.MeshBasicMaterial({
      transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const bar = new THREE.Mesh(pillarGeo, mat);
    const cap = new THREE.Mesh(capGeo, mat.clone());
    const ring = new THREE.Mesh(ringGeo, mat.clone());
    bar.position.set(x, 0.1, z);
    ring.position.set(x, 0.15, z);
    cap.position.set(x, 1, z);
    cap.userData.city = i;
    bar.userData.city = i;
    scene.add(bar, cap, ring);
    const label = document.createElement('button');
    label.className = 'label';
    label.onclick = () => onPick(i);
    labelRoot.appendChild(label);
    return { bar, cap, ring, label, x, z, target: 1, height: 0.1, name: city.name, u: 0, v: 0, value: 0 };
  });

  // For each terrain point, its 4 nearest cities and inverse-distance weights (for the colour field).
  const NP = pxz.length / 2, K = 4;
  const nIdx = new Uint8Array(NP * K), nW = new Float32Array(NP * K), reach = new Float32Array(NP);
  for (let p = 0; p < NP; p++) {
    const x = pxz[p * 2], z = pxz[p * 2 + 1];
    const d = pillars.map((q, i) => [(q.x - x) ** 2 + (q.z - z) ** 2, i]).sort((a, b) => a[0] - b[0]).slice(0, K);
    let tot = 0;
    reach[p] = Math.min(Math.max(1 - (Math.sqrt(d[0][0]) - 2.2) / 3.5, 0), 1);
    d.forEach(([dd], k) => { tot += 1 / (dd + 0.3); });
    d.forEach(([dd, i], k) => { nIdx[p * K + k] = i; nW[p * K + k] = 1 / (dd + 0.3) / tot; });
  }
  const colAttr = geo.attributes.color, tmp = new THREE.Color();
  function paint() {
    const arr = colAttr.array;
    if (layer === 'terrain') arr.set(baseCol);
    else {
      for (let p = 0; p < NP; p++) {
        let v = 0;
        for (let k = 0; k < K; k++) v += pillars[nIdx[p * K + k]].value * nW[p * K + k];
        scaleColor(v, tmp).multiplyScalar(0.55 + 0.25 * baseCol[p * 3 + 2]);
        // fade to dim terrain away from the cities we actually forecast
        const r = reach[p], dim = 0.35;
        arr[p * 3] = tmp.r * r + baseCol[p * 3] * dim * (1 - r);
        arr[p * 3 + 1] = tmp.g * r + baseCol[p * 3 + 1] * dim * (1 - r);
        arr[p * 3 + 2] = tmp.b * r + baseCol[p * 3 + 2] * dim * (1 - r);
      }
    }
    colAttr.needsUpdate = true;
  }

  // wind streaks, carried by inverse-distance weighted city winds
  const N = 1100;
  const wind = new Float32Array(N * 6), life = new Float32Array(N), P = new Float32Array(N * 2);
  const windGeo = new THREE.BufferGeometry();
  windGeo.setAttribute('position', new THREE.BufferAttribute(wind, 3));
  const windLines = new THREE.LineSegments(windGeo, new THREE.LineBasicMaterial({
    color: '#e6f4ff', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  scene.add(windLines);
  const spawn = (i) => {
    const p = pillars[Math.floor(Math.random() * pillars.length)];
    P[i * 2] = p.x + (Math.random() - 0.5) * 8;
    P[i * 2 + 1] = p.z + (Math.random() - 0.5) * 8;
    life[i] = 40 + Math.random() * 120;
  };
  for (let i = 0; i < N; i++) spawn(i);

  let selected = 0;
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(pillars.flatMap((p) => [p.cap, p.bar]))[0];
    if (hit) onPick(hit.object.userData.city);
  });

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.setSize(w / 2, h / 2);
    camera.aspect = w / h;
    camera.fov = w < 700 ? 62 : 42;
    controls.target.set(w < 860 ? 0 : 2.5, 0, w < 860 ? 3 : 2.5);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();

  const v3 = new THREE.Vector3();
  let visible = true;
  new IntersectionObserver((es) => { visible = es[0].isIntersecting; }).observe(canvas);
  renderer.setAnimationLoop((t) => {
    if (!visible) return;
    if (intro < 1) {
      intro = Math.min(intro + 0.006, 1);
      const e = 1 - Math.pow(1 - intro, 3);
      camera.position.lerpVectors(START, END, e);
      camera.lookAt(controls.target);
      if (intro === 1) controls.update();
    } else controls.update();
    for (let i = 0; i < DUST; i++) {
      dust[i * 3 + 1] += 0.004;
      if (dust[i * 3 + 1] > 14) dust[i * 3 + 1] = 0;
    }
    dustGeo.attributes.position.needsUpdate = true;
    pillars.forEach((p, i) => {
      p.height += (p.target - p.height) * 0.12;
      p.bar.scale.y = p.height;
      p.cap.position.y = 0.1 + p.height;
      const s = i === selected ? 1.4 + Math.sin(t / 220) * 0.3 : 1;
      p.ring.scale.setScalar(s * (1 + Math.min(p.value / 200, 1)));
    });
    for (let i = 0; i < N; i++) {
      const x = P[i * 2], z = P[i * 2 + 1];
      let u = 0, v = 0, total = 0;
      for (const p of pillars) {
        const w = 1 / ((p.x - x) ** 2 + (p.z - z) ** 2 + 0.5) ** 2;
        u += p.u * w; v += p.v * w; total += w;
      }
      const dx = (u / total) * 0.006, dz = -(v / total) * 0.006;
      P[i * 2] += dx; P[i * 2 + 1] += dz;
      wind.set([x, 1.6, z, x - dx * 7, 1.6, z - dz * 7], i * 6);
      if (--life[i] < 0) spawn(i);
    }
    windGeo.attributes.position.needsUpdate = true;
    composer.render();

    const w = canvas.clientWidth, h = canvas.clientHeight;
    const taken = [];
    const order = pillars.map((_, i) => i)
      .sort((a, b) => (b === selected) - (a === selected) || pillars[b].value - pillars[a].value);
    for (const i of order) {
      const p = pillars[i];
      v3.set(p.x, 0.5 + p.height, p.z).project(camera);
      const x = (v3.x * 0.5 + 0.5) * w, y = (-v3.y * 0.5 + 0.5) * h;
      const clash = taken.some(([a, b]) => Math.abs(a - x) < 82 && Math.abs(b - y) < 22);
      const show = v3.z < 1 && !clash;
      p.label.style.display = show ? '' : 'none';
      if (show) {
        taken.push([x, y]);
        p.label.style.transform = `translate(-50%,-100%) translate(${x}px,${y}px)`;
      }
    }
  });

  return {
    update(rows, bandOf) {
      rows.forEach((r, i) => {
        const p = pillars[i];
        const color = bandOf(r.pm)[2];
        p.value = r.pm; p.u = r.u; p.v = r.v;
        p.target = 0.3 + Math.min(r.pm, 300) / 28;
        [p.bar, p.cap, p.ring].forEach((m) => m.material.color.set(color));
        p.label.innerHTML = `<i style="background:${color}"></i>${p.name} <b>${Math.round(r.pm)}</b>`;
      });
      paint();
    },
    select(i) { selected = i; },
    setLayer(name) { layer = name; paint(); },
    setWind(on) { windLines.visible = on; },
  };
}
