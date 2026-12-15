"""Train, evaluate and export every AirSense model. Run: python pipeline/train.py"""
import base64
import json
import time

import numpy as np
import pandas as pd
import torch
import torch.nn as nn
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score

from features import (save_web_replay, CHANNELS, GROUPS, HISTORY, HORIZON, build_features, build_targets,
                      load_all, rolling_mean)
from fetch import RAW, ROOT

WEB = ROOT / "web" / "data"
TRAIN_END = pd.Timestamp("2025-09-01")
VAL_END = pd.Timestamp("2025-12-01")
QS = torch.tensor([0.1, 0.5, 0.9])
ALERT = 60.0          # India's 24-hour PM2.5 standard, ug/m3
REPLAY_DAYS = 120
LB_H = [1, 6, 24, 48, 72]
torch.manual_seed(7)
rng = np.random.default_rng(7)


def log(*a):
    print(f"[{time.strftime('%H:%M:%S')}]", *a, flush=True)


# ---------- data ----------
def assemble(cities, city_means):
    parts = {k: {"X": [], "Y": [], "alert": [], "cur24": [], "seq": [], "diur": []}
             for k in ("train", "val", "test")}
    for (name, lat, lon, times, data), cm in zip(cities, city_means):
        idx_all = np.arange(HISTORY, len(times) - HORIZON)
        end_t = times[idx_all + HORIZON]
        masks = {
            "train": end_t < TRAIN_END,
            "val": (times[idx_all] >= TRAIN_END) & (end_t < VAL_END),
            "test": times[idx_all] >= VAL_END,
        }
        lp = np.log1p(np.clip(data[:, 0], 0, None))
        avg24 = rolling_mean(data[:, 0], 24)
        seqs = seq_channels(data)
        for split, m in masks.items():
            step = {"train": 3, "val": 5, "test": 5}[split]   # odd steps cover all hours
            idx = idx_all[m][::step]
            p = parts[split]
            p["X"].append(build_features(times, data, idx, lat, lon, cm))
            p["Y"].append(build_targets(data, idx))
            p["alert"].append((avg24[idx + 24] > ALERT).astype(np.float32))
            p["cur24"].append(avg24[idx].astype(np.float32))
            p["seq"].append(seqs[idx[:, None] + np.arange(-47, 1)])
            # same hour on the most recent available day
            back = np.stack([lp[idx + h - 24 * int(np.ceil(h / 24))] - lp[idx]
                             for h in range(1, HORIZON + 1)], axis=1)
            p["diur"].append(back.astype(np.float32))
    return {s: {k: np.concatenate(v) for k, v in p.items()} for s, p in parts.items()}


def seq_channels(data):
    s = data.copy()
    s[:, :6] = np.log1p(np.clip(s[:, :6], 0, None))
    s[:, 11] = np.log1p(np.clip(s[:, 11], 0, None))
    s[:, 10] -= 950
    return s.astype(np.float32)


# ---------- models ----------
def quantile_head(out):
    a, mid, b = out.view(-1, HORIZON, 3).unbind(-1)
    sp = nn.functional.softplus
    return torch.stack([mid - sp(a), mid, mid + sp(b)], -1)


class MLP(nn.Module):
    def __init__(self, n_in, n_out, width, depth):
        super().__init__()
        layers, d = [], n_in
        for _ in range(depth):
            layers += [nn.Linear(d, width), nn.ReLU(), nn.Dropout(0.15)]
            d = width
        layers.append(nn.Linear(d, n_out))
        self.net = nn.Sequential(*layers)

    def forward(self, x):
        return self.net(x)


class GRUForecaster(nn.Module):
    def __init__(self):
        super().__init__()
        self.gru = nn.GRU(len(CHANNELS), 64, batch_first=True)
        self.head = nn.Sequential(nn.Linear(64 + 9, 128), nn.ReLU(), nn.Linear(128, HORIZON * 3))

    def forward(self, seq, static):
        _, h = self.gru(seq)
        return self.head(torch.cat([h[-1], static], 1))


def pinball(pred, y):
    e = y.unsqueeze(-1) - pred
    return torch.maximum(QS * e, (QS - 1) * e).mean()


def fit(model, inputs, y, val_inputs, val_y, loss_fn, epochs, lr, batch, name):
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=0.02)
    steps = (len(y) + batch - 1) // batch
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, lr, total_steps=steps * epochs, pct_start=0.15)
    best, best_state, history = 1e9, None, []
    for ep in range(epochs):
        model.train()
        order = torch.randperm(len(y))
        total = 0.0
        for i in range(0, len(y), batch):
            j = order[i:i + batch]
            loss = loss_fn(model(*[t[j] for t in inputs]), y[j])
            opt.zero_grad()
            loss.backward()
            opt.step()
            sched.step()
            total += loss.item()
        model.eval()
        with torch.no_grad():
            v = loss_fn(predict(model, val_inputs), val_y).item()
        history.append([round(total / steps, 5), round(v, 5)])
        log(f"{name} epoch {ep + 1}/{epochs} train {total / steps:.4f} val {v:.4f}")
        if v < best:
            best, best_state = v, {k: t.clone() for k, t in model.state_dict().items()}
    model.load_state_dict(best_state)
    return history


def predict(model, inputs, batch=8192):
    model.eval()
    with torch.no_grad():
        return torch.cat([model(*[t[i:i + batch] for t in inputs])
                          for i in range(0, len(inputs[0]), batch)])


def mae_by_h(cur_lp, y, delta):
    """MAE in ug/m3 for each horizon."""
    true = np.expm1(cur_lp[:, None] + y)
    pred = np.expm1(cur_lp[:, None] + delta)
    return np.abs(true - pred).mean(0)


def b64(a):
    return base64.b64encode(np.ascontiguousarray(a, dtype="<f4").tobytes()).decode()


def export_layers(mlp):
    return [{"w": b64(m.weight.detach().numpy()), "b": b64(m.bias.detach().numpy()),
             "in": m.in_features, "out": m.out_features}
            for m in mlp.net if isinstance(m, nn.Linear)]


def rounded(a, n=4):
    return np.round(np.asarray(a, np.float64), n).tolist()


def main():
    t0 = time.time()
    WEB.mkdir(parents=True, exist_ok=True)
    cities = load_all()
    city_means = [float(np.log1p(d[t < TRAIN_END, 0]).mean()) for _, _, _, t, d in cities]
    hours = sum(len(c[3]) for c in cities)
    log(f"loaded {len(cities)} cities, {hours:,} city-hours")

    D = assemble(cities, city_means)
    log({s: len(D[s]["X"]) for s in D})
    mean = D["train"]["X"].mean(0)
    std = D["train"]["X"].std(0) + 1e-6
    Xs = {s: torch.from_numpy((D[s]["X"] - mean) / std) for s in D}
    Y = {s: torch.from_numpy(D[s]["Y"]) for s in D}
    cur = {s: D[s]["X"][:, 0] for s in D}
    Yte = D["test"]["Y"]
    board = {}

    # ---- baselines ----
    board["Persistence"] = mae_by_h(cur["test"], Yte, np.zeros_like(Yte))
    board["Same hour yesterday"] = mae_by_h(cur["test"], Yte, D["test"]["diur"])
    A = np.c_[Xs["train"].numpy(), np.ones(len(Xs["train"]))].astype(np.float64)
    reg = np.eye(A.shape[1]) * 10.0
    W = np.linalg.solve(A.T @ A + reg, A.T @ D["train"]["Y"].astype(np.float64))
    board["Ridge regression"] = mae_by_h(
        cur["test"], Yte, np.c_[Xs["test"].numpy(), np.ones(len(Xs["test"]))] @ W)
    log("ridge done")

    sub = rng.choice(len(D["train"]["X"]), min(120_000, len(D["train"]["X"])), replace=False)
    gb = np.full(HORIZON, np.nan)
    for h in LB_H:
        m = HistGradientBoostingRegressor(loss="absolute_error", max_iter=200, learning_rate=0.08,
                                          max_leaf_nodes=63, random_state=7)
        m.fit(D["train"]["X"][sub], D["train"]["Y"][sub, h - 1])
        d = m.predict(D["test"]["X"])
        gb[h - 1] = np.abs(np.expm1(cur["test"] + Yte[:, h - 1]) - np.expm1(cur["test"] + d)).mean()
        log(f"gradient boosting h={h} done")
    board["Gradient boosting"] = gb

    # ---- GRU ----
    static_cols = list(range(53, 62))
    seq = {s: D[s]["seq"] for s in D}
    smean = seq["train"][::10].reshape(-1, len(CHANNELS)).mean(0)
    sstd = seq["train"][::10].reshape(-1, len(CHANNELS)).std(0) + 1e-6
    S = {s: torch.from_numpy((seq[s] - smean) / sstd) for s in D}

    def q_loss(out, y):
        return pinball(quantile_head(out), y)

    gru = GRUForecaster()
    gru_hist = fit(gru, [S["train"], Xs["train"][:, static_cols]], Y["train"],
                   [S["val"], Xs["val"][:, static_cols]], Y["val"], q_loss, 6, 4e-3, 1024, "gru")
    gru_q = quantile_head(predict(gru, [S["test"], Xs["test"][:, static_cols]])).numpy()
    board["GRU sequence network"] = mae_by_h(cur["test"], Yte, gru_q[..., 1])

    # ---- deployed forecaster ----
    net = MLP(Xs["train"].shape[1], HORIZON * 3, 192, 3)
    mlp_hist = fit(net, [Xs["train"]], Y["train"], [Xs["val"]], Y["val"], q_loss, 8, 2e-3, 1024, "mlp")
    q_val = quantile_head(predict(net, [Xs["val"]])).numpy()
    q_test = quantile_head(predict(net, [Xs["test"]])).numpy()
    board["AirSense network"] = mae_by_h(cur["test"], Yte, q_test[..., 1])

    # Conformal correction: widen the band until 80% of validation truth falls inside it.
    yv = D["val"]["Y"]
    score = np.maximum(q_val[..., 0] - yv, yv - q_val[..., 2])
    conf = np.quantile(score, 0.8, axis=0)
    cov_raw = ((Yte >= q_test[..., 0]) & (Yte <= q_test[..., 2])).mean(0)
    cov = ((Yte >= q_test[..., 0] - conf) & (Yte <= q_test[..., 2] + conf)).mean(0)

    # ---- exceedance alert ----
    alert = MLP(Xs["train"].shape[1], 1, 64, 2)
    bce = nn.BCEWithLogitsLoss()

    def a_loss(out, y):
        return bce(out[:, 0], y)

    ya = {s: torch.from_numpy(D[s]["alert"]) for s in D}
    fit(alert, [Xs["train"]], ya["train"], [Xs["val"]], ya["val"], a_loss, 5, 3e-3, 1024, "alert")
    zv = predict(alert, [Xs["val"]])[:, 0]
    temp = torch.ones(1, requires_grad=True)
    opt = torch.optim.LBFGS([temp], lr=0.1, max_iter=60)

    def closure():
        opt.zero_grad()
        loss = bce(zv / temp, ya["val"])
        loss.backward()
        return loss

    opt.step(closure)
    T = float(temp.item())
    p = torch.sigmoid(predict(alert, [Xs["test"]])[:, 0] / T).numpy()
    yt = D["test"]["alert"].astype(int)
    c24 = D["test"]["cur24"]
    onset = c24 <= ALERT
    bins = np.minimum((p * 10).astype(int), 9)
    reliability = [[float(p[bins == b].mean()), float(yt[bins == b].mean()), int((bins == b).sum())]
                   for b in range(10) if (bins == b).any()]
    alert_metrics = {
        "base_rate": float(yt.mean()),
        "auc": float(roc_auc_score(yt, p)), "ap": float(average_precision_score(yt, p)),
        "brier": float(brier_score_loss(yt, p)),
        "baseline_auc": float(roc_auc_score(yt, c24)),
        "baseline_ap": float(average_precision_score(yt, c24)),
        "onset_auc": float(roc_auc_score(yt[onset], p[onset])),
        "onset_baseline_auc": float(roc_auc_score(yt[onset], c24[onset])),
        "reliability": reliability,
    }
    log("alert", {k: v for k, v in alert_metrics.items() if k != "reliability"})

    # ---- anomaly autoencoder on daily shapes ----
    days, labels = [], []
    for name, _, _, times, data in cities:
        frame = pd.DataFrame(np.log1p(np.clip(data[:, :6], 0, None)), index=times)
        for day, g in frame.groupby(frame.index.date):
            if len(g) == 24:
                days.append(g.to_numpy(np.float32).ravel())
                labels.append((name, pd.Timestamp(day)))
    days = np.stack(days)
    is_train = np.array([d < TRAIN_END for _, d in labels])
    is_test = np.array([d >= VAL_END for _, d in labels])
    dm, ds = days[is_train].mean(0), days[is_train].std(0) + 1e-6
    Z = torch.from_numpy((days - dm) / ds)
    ae = nn.Sequential(nn.Linear(144, 64), nn.ReLU(), nn.Linear(64, 8), nn.Linear(8, 64),
                       nn.ReLU(), nn.Linear(64, 144))
    opt = torch.optim.Adam(ae.parameters(), 2e-3)
    Ztr = Z[torch.from_numpy(is_train)]
    for ep in range(25):
        order = torch.randperm(len(Ztr))
        for i in range(0, len(Ztr), 256):
            x = Ztr[order[i:i + 256]]
            loss = ((ae(x) - x) ** 2).mean()
            opt.zero_grad()
            loss.backward()
            opt.step()
    with torch.no_grad():
        err = ((ae(Z) - Z) ** 2).mean(1).numpy()
    names = ["PM2.5", "PM10", "NO2", "Ozone", "SO2", "CO"]
    anomalies = []
    for i in np.argsort(-np.where(is_test, err, -1))[:40]:
        day = days[i].reshape(24, 6)
        dev = ((day - dm.reshape(24, 6)) / ds.reshape(24, 6)).mean(0)
        k = int(np.argmax(np.abs(dev)))
        anomalies.append({
            "city": labels[i][0], "date": str(labels[i][1].date()),
            "score": round(float(err[i]), 2), "what": names[k],
            "direction": "high" if dev[k] > 0 else "low",
            "pm25": rounded(np.expm1(day[:, 0]), 1),
        })
    log("anomaly detector done")

    # ---- city similarity, daily calendar ----
    prof, daily = [], {}
    for name, _, _, times, data in cities:
        s = pd.Series(data[:, 0], index=times)
        tr = s[s.index < TRAIN_END]
        month = tr.groupby(tr.index.month).mean()
        hour = tr.groupby(tr.index.hour).mean()
        other = np.log1p(data[times < TRAIN_END, 1:6]).mean(0)
        prof.append(np.r_[month / month.mean(), hour / hour.mean(), np.log(tr.mean()), other])
        d = s.resample("D").mean()
        daily[name] = rounded(d.to_numpy(), 1)
    P = np.stack(prof)
    P = (P - P.mean(0)) / (P.std(0) + 1e-6)
    pca = PCA(2, random_state=7)
    xy = pca.fit_transform(P)
    cluster = KMeans(4, n_init=20, random_state=7).fit_predict(P)

    # ---- export ----
    end = min(c[3][-1] for c in cities)
    n = REPLAY_DAYS * 24
    replay = []
    for _, _, _, times, data in cities:
        stop = times.get_loc(end) + 1
        replay.append(data[stop - n:stop])
    save_web_replay(np.stack(replay), WEB / "recent.bin")
    start = end - pd.Timedelta(hours=n - 1)

    model = {"mean": rounded(mean, 7), "std": rounded(std, 7), "forecast": export_layers(net),
             "alert": export_layers(alert), "temperature": T, "conformal": rounded(conf, 5),
             "groups": GROUPS}
    (WEB / "model.json").write_text(json.dumps(model))

    lb = [{"name": k, "mae": {str(h): round(float(v[h - 1]), 2) for h in LB_H},
           "curve": None if np.isnan(v).any() else rounded(v, 2)} for k, v in board.items()]
    meta = {
        "cities": [{"name": c[0], "lat": c[1], "lon": c[2], "mean_lp": m,
                    "annual": round(float(c[4][-8760:, 0].mean()), 1),
                    "xy": rounded(xy[i], 3), "cluster": int(cluster[i])}
                   for i, (c, m) in enumerate(zip(cities, city_means))],
        "replay": {"start": start.isoformat(), "hours": n, "channels": CHANNELS},
        "daily_start": str(cities[0][3][0].date()),
        "stats": {"city_hours": hours, "train": len(D["train"]["X"]), "val": len(D["val"]["X"]),
                  "test": len(D["test"]["X"]), "test_from": str(VAL_END.date()),
                  "test_to": str(end.date()), "train_to": str(TRAIN_END.date()),
                  "params": sum(q.numel() for q in net.parameters()),
                  "minutes": round((time.time() - t0) / 60, 1)},
        "leaderboard": lb, "horizons": LB_H,
        "coverage": {"raw": rounded(cov_raw, 3), "calibrated": rounded(cov, 3)},
        "alert": alert_metrics, "history": {"mlp": mlp_hist, "gru": gru_hist},
        "anomalies": anomalies, "pca_variance": rounded(pca.explained_variance_ratio_, 3),
    }
    (WEB / "meta.json").write_text(json.dumps(meta))
    (WEB / "daily.json").write_text(json.dumps(daily))
    if (RAW / "terrain.json").exists():
        terrain = json.loads((RAW / "terrain.json").read_text())
    else:
        terrain = {"lats": [], "lons": [], "elev": []}
    (WEB / "terrain.json").write_text(json.dumps(terrain, separators=(",", ":")))

    # parity fixtures for the browser implementation
    fixtures = []
    for ci, at in ((3, 500), (0, 1500), (len(cities) - 1, n - 1)):
        name, lat, lon, times, data = cities[ci]
        stop = times.get_loc(end) + 1
        i = stop - n + at
        x = build_features(times, data, np.array([i]), lat, lon, city_means[ci])
        z = torch.from_numpy((x - mean) / std)
        with torch.no_grad():
            q = quantile_head(net(z)).numpy()[0]
            pa = float(torch.sigmoid(alert(z)[0, 0] / T))
        fixtures.append({"city": ci, "t": at, "features": rounded(x[0], 6),
                         "q": rounded(q, 6), "alert": pa})
    (ROOT / "tests").mkdir(exist_ok=True)
    (ROOT / "tests" / "fixtures.json").write_text(json.dumps(fixtures))

    for r in lb:
        log(r["name"], r["mae"])
    log(f"coverage raw {cov_raw.mean():.3f} calibrated {cov.mean():.3f}")
    log("DONE in", round((time.time() - t0) / 60, 1), "min")


if __name__ == "__main__":
    main()
