// Checks the browser code reproduces the Python features and predictions.
// Run: node tests/parity.mjs
import { readFileSync } from 'node:fs';
import { loadModel, Replay, features, quantiles, alertProbability } from '../web/model.js';

const read = (p) => readFileSync(new URL(p, import.meta.url));
const json = (p) => JSON.parse(read(p));
const meta = json('../web/data/meta.json');
const model = loadModel(json('../web/data/model.json'));
const bin = read('../web/data/recent.bin');
const replay = new Replay(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), meta);

let worst = { features: 0, quantiles: 0, alert: 0 };
for (const f of json('./fixtures.json')) {
  const x = features(replay, f.city, f.t, meta.cities[f.city]);
  f.features.forEach((v, i) => { worst.features = Math.max(worst.features, Math.abs(v - x[i])); });
  const z = x.map((v, i) => (v - model.mean[i]) / model.std[i]);
  quantiles(model, z).forEach((q, h) => q.forEach((v, k) => {
    worst.quantiles = Math.max(worst.quantiles, Math.abs(v - f.q[h][k]));
  }));
  worst.alert = Math.max(worst.alert, Math.abs(alertProbability(model, z) - f.alert));
}
console.log('largest difference', worst);
// wind is stored to two decimals, so an input may differ by up to 0.005 km/h; predictions stay strict
const ok = worst.features < 6e-3 && worst.quantiles < 2e-3 && worst.alert < 2e-3;
console.log(ok ? 'PASS' : 'FAIL');
process.exit(ok ? 0 : 1);
