"""Daily refresh: download the newest days and add them to the ~2 months the site replays.

The trained models are not changed; only web/data/recent.bin, daily.json, meta.json and
the parity fixtures are rewritten. If any city fails to download, nothing is written.
Needs only numpy and pandas. Run: python pipeline/update.py
"""
import base64
import json
import sys
import time

import numpy as np
import pandas as pd

import features
from features import CHANNELS, build_features, load_city, load_web_replay, save_web_replay
from fetch import AQ_VARS, CITIES, ROOT, WX_VARS, get_json

WEB = ROOT / "web" / "data"
RECENT = ROOT / "data" / "recent"
REPLAY_DAYS = 60
OVERLAP_DAYS = 7      # recent days fetched again each time, because late values get revised


def fetch_recent(now, days):
    """Download hourly air quality and weather up to `now` (IST) for every city."""
    start = (now - pd.Timedelta(days=days)).date()
    stamp = now.strftime("%Y-%m-%dT%H:%M")
    RECENT.mkdir(parents=True, exist_ok=True)
    for name, lat, lon in CITIES:
        for kind, base, variables in (
            ("aq", "https://air-quality-api.open-meteo.com/v1/air-quality", AQ_VARS),
            ("wx", "https://archive-api.open-meteo.com/v1/archive", WX_VARS),
        ):
            data = get_json(f"{base}?latitude={lat}&longitude={lon}&hourly={variables}"
                            f"&start_date={start}&end_date={now.date()}&timezone=Asia%2FKolkata")
            h = data["hourly"]
            # The air-quality API also returns forecast hours: keep only the past.
            keep = [i for i, t in enumerate(h["time"]) if t <= stamp]
            h = {k: [v[i] for i in keep] for k, v in h.items()}
            (RECENT / f"{kind}_{name}.json").write_text(json.dumps(h))
            time.sleep(1)
        print("fetched", name, flush=True)


def unpack(layer):
    w = np.frombuffer(base64.b64decode(layer["w"]), "<f4").reshape(layer["out"], layer["in"])
    b = np.frombuffer(base64.b64decode(layer["b"]), "<f4")
    return w.astype(np.float64), b.astype(np.float64)


def run(layers, z):
    x = z.astype(np.float64)
    for k, layer in enumerate(layers):
        w, b = unpack(layer)
        x = x @ w.T + b
        if k < len(layers) - 1:
            x = np.maximum(x, 0)
    return x


def softplus(x):
    return np.log1p(np.exp(-np.abs(x))) + np.maximum(x, 0)


def main():
    meta = json.loads((WEB / "meta.json").read_text())
    model = json.loads((WEB / "model.json").read_text())
    now = pd.Timestamp.now(tz="Asia/Kolkata").tz_localize(None).floor("h")
    n = REPLAY_DAYS * 24
    old_end = pd.Timestamp(meta["replay"]["start"]) + pd.Timedelta(hours=meta["replay"]["hours"] - 1)
    # Fetch only what is missing plus a short overlap: the free weather service limits downloads.
    old = None
    days = REPLAY_DAYS + 1
    if (WEB / "recent.bin").exists() and meta["replay"]["hours"] == n:
        old = load_web_replay(WEB / "recent.bin", len(meta["cities"]), n)
        days = min(days, (now.normalize() - old_end.normalize()).days + OVERLAP_DAYS)
    try:
        fetch_recent(now, days)
    except RuntimeError as e:
        # The free data service sometimes refuses GitHub's shared computers. That is not a
        # fault in this code: skip, keep the current data, and let the next scheduled try fetch it.
        print(f"::warning::data service unavailable, skipping this run: {e}")
        return

    features.RAW = RECENT              # load_city reads from features.RAW
    names = [c["name"] for c in meta["cities"]]
    loaded = {n: load_city(n) for n in names}
    end = min(t[-1] for t, _ in loaded.values())
    if end <= old_end and (WEB / "recent.bin").exists():
        print(f"no newer data (latest {end}, site has {old_end}); nothing written")
        return

    window = pd.date_range(end - pd.Timedelta(hours=n - 1), end, freq="h")
    old_times = pd.date_range(meta["replay"]["start"], periods=meta["replay"]["hours"], freq="h")
    replay = []
    for k, name in enumerate(names):
        times, data = loaded[name]
        merged = pd.DataFrame(data, index=times).loc[:end]
        if old is not None:
            merged = merged.combine_first(pd.DataFrame(old[k], index=old_times))
        merged = merged.reindex(window)
        if merged.isna().any().any():
            sys.exit(f"{name}: not enough clean recent data; nothing written")
        replay.append(merged.to_numpy())
    arr = np.stack(replay)
    if not np.isfinite(arr).all() or arr[..., 0].max() > 2000:
        sys.exit("values out of range; nothing written")

    # daily calendar: overwrite/extend from the recent window
    daily = json.loads((WEB / "daily.json").read_text())
    d0 = pd.Timestamp(meta["daily_start"])
    for name in names:
        times, data = loaded[name]
        s = pd.Series(data[:, 0], index=times)
        s = s[s.index <= end].resample("D").mean()
        lst = daily[name]
        for day, v in s.items():
            if not np.isfinite(v):
                continue
            i = (day - d0).days
            while len(lst) < i:
                lst.append(lst[-1])
            val = round(float(v), 1)
            if i == len(lst):
                lst.append(val)
            else:
                lst[i] = val

    start = end - pd.Timedelta(hours=n - 1)
    meta["replay"]["start"] = start.isoformat()
    meta["replay"]["hours"] = n
    meta["updated"] = now.isoformat()

    # parity fixtures for the new window (numpy forward pass of the exported networks)
    mean, std = np.array(model["mean"]), np.array(model["std"])
    fixtures = []
    for ci, at in ((3, 200), (0, 800), (len(names) - 1, n - 1)):
        c = meta["cities"][ci]
        x = build_features(window, arr[ci], np.array([at]), c["lat"], c["lon"], c["mean_lp"])
        z = (x - mean) / std
        out = run(model["forecast"], z)[0].reshape(-1, 3)
        q = np.stack([out[:, 1] - softplus(out[:, 0]), out[:, 1], out[:, 1] + softplus(out[:, 2])], 1)
        pa = 1 / (1 + np.exp(-run(model["alert"], z)[0, 0] / model["temperature"]))
        fixtures.append({"city": ci, "t": at, "features": np.round(x[0], 6).tolist(),
                         "q": np.round(q, 6).tolist(), "alert": float(pa)})

    save_web_replay(arr, WEB / "recent.bin")
    (WEB / "daily.json").write_text(json.dumps(daily))
    (WEB / "meta.json").write_text(json.dumps(meta))
    (ROOT / "tests" / "fixtures.json").write_text(json.dumps(fixtures))
    print(f"updated: replay now {start} to {end} IST", flush=True)


if __name__ == "__main__":
    main()
