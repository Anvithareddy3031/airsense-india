"""Download hourly air-quality and weather history (Open-Meteo, free, no key).

Air quality is CAMS model data, not ground-station readings. Weather is reanalysis.
Every response is cached in data/raw, so re-running only fetches what is missing.
"""
import json
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
START, END = "2023-01-01", "2026-12-13"

CITIES = [
    ("Delhi", 28.61, 77.21), ("Mumbai", 19.08, 72.88), ("Bengaluru", 12.97, 77.59),
    ("Hyderabad", 17.39, 78.49), ("Chennai", 13.08, 80.27), ("Kolkata", 22.57, 88.36),
    ("Pune", 18.52, 73.86), ("Ahmedabad", 23.02, 72.57), ("Jaipur", 26.91, 75.79),
    ("Lucknow", 26.85, 80.95), ("Kanpur", 26.45, 80.33), ("Patna", 25.59, 85.14),
    ("Varanasi", 25.32, 82.97), ("Chandigarh", 30.73, 76.78), ("Amritsar", 31.63, 74.87),
    ("Srinagar", 34.08, 74.80), ("Dehradun", 30.32, 78.03), ("Indore", 22.72, 75.86),
    ("Bhopal", 23.26, 77.41), ("Nagpur", 21.15, 79.09), ("Raipur", 21.25, 81.63),
    ("Ranchi", 23.34, 85.31), ("Bhubaneswar", 20.30, 85.82), ("Guwahati", 26.14, 91.74),
    ("Visakhapatnam", 17.69, 83.22), ("Vijayawada", 16.51, 80.65), ("Kochi", 9.93, 76.27),
    ("Thiruvananthapuram", 8.52, 76.94), ("Coimbatore", 11.02, 76.96), ("Surat", 21.17, 72.83),
]

AQ_VARS = "pm2_5,pm10,nitrogen_dioxide,ozone,sulphur_dioxide,carbon_monoxide"
WX_VARS = ("temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m,"
           "surface_pressure,precipitation")


def get_json(url, tries=12):
    for i in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=120) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            body = e.read().decode(errors="replace")[:200]
            if e.code != 429:
                raise RuntimeError(f"HTTP {e.code}: {body}")
            if "Daily" in body:
                raise RuntimeError("Open-Meteo daily limit reached; run again tomorrow. " + body)
            wait = 3600 if "Hourly" in body else 65
            print(f"  rate limited, waiting {wait}s", flush=True)
            time.sleep(wait)
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            print(f"  network error {e}, retrying", flush=True)
            time.sleep(10 * (i + 1))
    raise RuntimeError("gave up: " + url)


def main():
    RAW.mkdir(parents=True, exist_ok=True)
    for name, lat, lon in CITIES:
        for kind, base, variables in (
            ("aq", "https://air-quality-api.open-meteo.com/v1/air-quality", AQ_VARS),
            ("wx", "https://archive-api.open-meteo.com/v1/archive", WX_VARS),
        ):
            path = RAW / f"{kind}_{name}.json"
            if path.exists():
                continue
            data = get_json(f"{base}?latitude={lat}&longitude={lon}&hourly={variables}"
                            f"&start_date={START}&end_date={END}&timezone=Asia%2FKolkata")
            path.write_text(json.dumps(data["hourly"]))
            print(kind, name, len(data["hourly"]["time"]), flush=True)
            time.sleep(9)

    # Terrain grid for the 3D map (elevation only, so no political borders are drawn).
    grid_path = RAW / "terrain.json"
    if not grid_path.exists():
        step = 0.55
        lats = [round(6.5 + i * step, 2) for i in range(int((37.0 - 6.5) / step) + 1)]
        lons = [round(68.0 + i * step, 2) for i in range(int((97.5 - 68.0) / step) + 1)]
        points = [(a, o) for a in lats for o in lons]
        elev = []
        for i in range(0, len(points), 100):
            chunk = points[i:i + 100]
            d = get_json("https://api.open-meteo.com/v1/elevation?latitude="
                         + ",".join(str(p[0]) for p in chunk)
                         + "&longitude=" + ",".join(str(p[1]) for p in chunk))
            elev += d["elevation"]
            if i % 2000 == 0:
                print("terrain", i, "/", len(points), flush=True)
            time.sleep(1.2)
        grid_path.write_text(json.dumps({"lats": lats, "lons": lons, "elev": elev}))
    print("DONE", flush=True)


if __name__ == "__main__":
    main()
