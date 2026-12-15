"""Feature engineering. web/model.js mirrors this file; tests/parity.mjs checks they agree."""
import gzip
import json
from pathlib import Path

import numpy as np
import pandas as pd

from fetch import CITIES, RAW

CHANNELS = ["pm25", "pm10", "no2", "o3", "so2", "co", "temp", "rh", "u", "v", "pres", "rain"]
N_FEATURES = 62
HISTORY = 168
HORIZON = 72
GROUPS = {
    "Recent PM2.5 history": list(range(0, 31)),
    "Other pollutants": list(range(31, 41)),
    "Wind": [45, 46, 47, 48, 52],
    "Heat, humidity, rain, pressure": [41, 42, 43, 44, 49, 50, 51],
    "Time of day and season": list(range(53, 59)),
    "City location": [59, 60, 61],
}


def load_city(name):
    """Return (hourly DatetimeIndex, float32 array [T, 12])."""
    aq = json.loads((RAW / f"aq_{name}.json").read_text())
    wx = json.loads((RAW / f"wx_{name}.json").read_text())
    a = pd.DataFrame(aq).set_index("time")
    w = pd.DataFrame(wx).set_index("time")
    df = a.join(w, how="inner").apply(pd.to_numeric, errors="coerce")
    rad = np.deg2rad(df["wind_direction_10m"])
    out = pd.DataFrame({
        "pm25": df["pm2_5"], "pm10": df["pm10"], "no2": df["nitrogen_dioxide"],
        "o3": df["ozone"], "so2": df["sulphur_dioxide"], "co": df["carbon_monoxide"],
        "temp": df["temperature_2m"], "rh": df["relative_humidity_2m"],
        "u": -df["wind_speed_10m"] * np.sin(rad), "v": -df["wind_speed_10m"] * np.cos(rad),
        "pres": df["surface_pressure"], "rain": df["precipitation"],
    })
    out.index = pd.to_datetime(df.index)
    # Short gaps are carried forward; nothing is filled from the future.
    out = out.ffill(limit=6)
    out = out.loc[out.notna().all(axis=1).idxmax():].ffill()
    return out.index, out[CHANNELS].to_numpy(np.float32)


def rolling_mean(x, w):
    c = np.cumsum(np.insert(x.astype(np.float64), 0, 0.0, axis=0), axis=0)
    out = np.full(x.shape, np.nan)
    out[w - 1:] = (c[w:] - c[:-w]) / w
    return out


def build_features(times, data, idx, lat, lon, city_mean):
    """Features for the hours in idx (each needs HISTORY hours before it)."""
    ch = {n: data[:, i] for i, n in enumerate(CHANNELS)}
    lp = np.log1p(np.clip(ch["pm25"], 0, None)).astype(np.float64)
    X = np.zeros((len(idx), N_FEATURES), np.float32)
    now = lp[idx]
    X[:, 0] = now
    for k in range(1, 24):
        X[:, k] = lp[idx - k] - now
    m6 = rolling_mean(lp, 6)
    for j in range(4):
        X[:, 24 + j] = m6[idx - 24 - 6 * j] - now
    for col, w in ((28, 24), (29, 72), (30, 168)):
        X[:, col] = rolling_mean(lp, w)[idx] - now
    for j, n in enumerate(["pm10", "no2", "o3", "so2", "co"]):
        s = np.log1p(np.clip(ch[n], 0, None))
        X[:, 31 + 2 * j] = s[idx]
        X[:, 32 + 2 * j] = rolling_mean(s, 24)[idx]
    for col, n in ((41, "temp"), (43, "rh"), (45, "u"), (47, "v")):
        X[:, col] = ch[n][idx]
        X[:, col + 1] = rolling_mean(ch[n], 24)[idx]
    p168 = rolling_mean(ch["pres"], 168)[idx]
    X[:, 49] = ch["pres"][idx] - p168
    X[:, 50] = rolling_mean(ch["pres"], 24)[idx] - p168
    X[:, 51] = np.log1p(np.clip(rolling_mean(ch["rain"], 24)[idx] * 24, 0, None))
    X[:, 52] = rolling_mean(np.hypot(ch["u"], ch["v"]), 24)[idx]
    t = times[idx]
    for col, frac in ((53, t.hour / 24), (55, t.dayofyear / 365.25), (57, t.dayofweek / 7)):
        ang = 2 * np.pi * np.asarray(frac, np.float64)
        X[:, col] = np.sin(ang)
        X[:, col + 1] = np.cos(ang)
    X[:, 59], X[:, 60], X[:, 61] = lat, lon, city_mean
    return X


def build_targets(data, idx):
    lp = np.log1p(np.clip(data[:, 0], 0, None))
    return np.stack([lp[idx + h] - lp[idx] for h in range(1, HORIZON + 1)], axis=1).astype(np.float32)


def load_all():
    return [(name, lat, lon, *load_city(name)) for name, lat, lon in CITIES
            if (RAW / f"aq_{name}.json").exists() and (RAW / f"wx_{name}.json").exists()]


# ---- compact file for the website ----
# Each channel is stored as whole numbers (value x scale), as the change from the hour
# before, channel by channel. This is about a quarter of the download size of raw floats.
WEB_SCALE = [10, 10, 10, 10, 10, 1, 10, 1, 100, 100, 10, 10]


def save_web_replay(arr, path):
    """arr: cities x hours x channels."""
    q = np.round(arr * np.array(WEB_SCALE, dtype=np.float64))
    if np.abs(q).max() > 16000:
        raise ValueError("value too large for the compact format")
    raw = np.diff(q, axis=1, prepend=0).transpose(2, 0, 1).astype("<i2").tobytes()
    Path(path).write_bytes(gzip.compress(raw, 9, mtime=0))   # the browser unpacks it


def load_web_replay(path, cities, hours):
    raw = np.frombuffer(gzip.decompress(Path(path).read_bytes()), "<i2").astype(np.float64)
    q = raw.reshape(len(WEB_SCALE), cities, hours).cumsum(axis=2).transpose(1, 2, 0)
    return q / np.array(WEB_SCALE, dtype=np.float64)
