# AirSense India

**PM2.5 air-quality forecasting and early warning for 30 Indian cities, 72 hours ahead.**

**Live demo: [airsense-india-two.vercel.app](https://airsense-india-two.vercel.app)**

![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white) ![PyTorch](https://img.shields.io/badge/PyTorch-EE4C2C?logo=pytorch&logoColor=white) ![scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?logo=scikitlearn&logoColor=white) ![three.js](https://img.shields.io/badge/three.js-000000?logo=threedotjs&logoColor=white) ![Vercel](https://img.shields.io/badge/deployed%20on-Vercel-000000?logo=vercel)

A neural network trained on 1,038,960 city-hours of air-quality and weather data predicts hourly PM2.5 with an 80% likely range, a second model estimates the chance of unhealthy air, and everything runs inside the browser with no server. Citizens get plain-language health advice; officials get a risk-ranked dashboard, CSV export and a printable daily bulletin.

![Home page](docs/home.jpg)

| 3D live map | City forecast | Officials' dashboard |
|---|---|---|
| ![Map](docs/map.jpg) | ![Forecast](docs/forecast.jpg) | ![Dashboard](docs/dashboard.jpg) |

### Highlights

- **Best at 1–3 days ahead** of six methods tested on a full unseen year (average error 10.9 µg/m³ at 24 h, against 11.9 for "stays the same").
- **Honest uncertainty:** conformal calibration of the forecast range, and a calibrated spike alert (AUC 0.975).
- **Explainable:** "why this forecast" bars and a what-if simulator for wind, rain, pollution and temperature.
- **Browser-native ML:** the PyTorch models are exported and re-implemented in JavaScript; a parity test confirms matching forecasts.
- **Built for real use:** CPCB health bands, best time to go outside, city comparison, anomaly detection and city clustering.
- **Updates itself:** a GitHub Actions job refreshes the data daily (four scheduled tries: 06:47, 10:13, 16:43 and 21:07 IST, because GitHub can skip a run); the live site reads it through the jsDelivr CDN.
- **Shows its own track record:** each city page compares the last 30 daily forecasts with what followed, next to a "same as today" guess; the dashboard counts warnings, misses and false alarms across all cities.
- **Advice by person:** separate guidance for children, older people, people with asthma or heart trouble, and outdoor workers, plus a Listen button that reads the forecast aloud.
- **Practical tools:** nearest-city finder (worked out on the device), a planner that finds the cleanest 1 to 4 hour slot on each day, and a one-page notice-board poster in three languages.
- **For everyone:** English, Hindi and Telugu; text-size buttons, screen-reader labels and checked contrast (GIGW); installable on phones, works offline after the first visit, share links per city.

> Research prototype. Air-quality values come from the CAMS atmospheric model (via Open-Meteo), not CPCB ground stations. It supports, and does not replace, official advisories.

## Pages

| Page | For | What it does |
|---|---|---|
| Home | Everyone | 3D map of India with live pollution pillars, a national snapshot, a plain-language explainer and health advice for each level |
| City forecast | Citizens | 72-hour forecast, chance of unsafe air, best time to go outside, cigarette equivalent, why the AI thinks so, scenario simulator |
| Officials' dashboard | Government | All 30 cities ranked by risk, sortable and filterable, checked against what actually happened, CSV download and a printable A4 daily bulletin |
| Compare | Everyone | Up to three cities side by side |
| Insights | Everyone | Cities with similar pollution patterns, a daily calendar since 2023, and the most unusual days |
| Method & data | Reviewers | Pipeline, fair testing, scoreboard, limits and data sources |

## Models

| Part | Model | What it does |
|---|---|---|
| Forecaster | Neural network (PyTorch, 3 layers), quantile loss | Hourly PM2.5 for the next 72 h with an 80% range |
| Range calibration | Conformal prediction on a held-out set | Widens the range so it is honest about uncertainty |
| Spike alert | Neural classifier + temperature scaling | Chance the next 24 h average goes over India's 60 µg/m³ standard |
| Explanations | Occlusion of input groups | "Why this forecast?" bars |
| What-if simulator | Re-runs the forecaster on edited inputs | Shows what the model links to wind, rain and temperature |
| Anomaly detector | Autoencoder on 24-hour pollutant shapes | Finds the strangest days in the test period |
| City DNA | PCA + k-means | Groups cities with similar seasonal and daily patterns |
| Comparison | Persistence, same hour yesterday, ridge, gradient boosting, GRU | Leaderboard the deployed network is scored against |

## Honest evaluation

- Time-based split: train before 1 Sep 2025, tune Sep–Nov 2025, test from 1 Dec 2025 onward. Nothing is shuffled across time.
- Errors are in real µg/m³, not log units.
- The leaderboard in the app shows every model. The deployed network is not always the best at every horizon. It was picked because it runs in the browser and gives ranges and explanations.
- A parity test checks that the browser's JavaScript gives the same numbers as Python (forecasts agree to within 0.0001: PASS).

### Results on the test year (30 cities, 1,038,960 city-hours, 54,000 test samples)

Average error in µg/m³ (lower is better):

| Model | 1 h | 6 h | 24 h | 48 h | 72 h |
|---|---|---|---|---|---|
| Persistence (stays the same) | 3.32 | 13.40 | 11.95 | 15.21 | 16.95 |
| Same hour yesterday | 11.92 | 11.93 | 11.95 | 15.21 | 16.95 |
| Ridge regression | 2.47 | 8.82 | 11.30 | 13.75 | 14.79 |
| Gradient boosting | **2.28** | **8.02** | 10.97 | 13.25 | 14.21 |
| GRU sequence network | 2.62 | 8.30 | 11.05 | 13.39 | 14.20 |
| **AirSense network (deployed)** | 2.38 | 8.13 | **10.92** | **13.18** | **14.11** |

- The deployed network is best at 24, 48 and 72 hours; gradient boosting is best for the first 6 hours.
- Spike alert: AUC 0.975 (using today's level alone: 0.965). Predicting new spikes while the air is still clean: AUC 0.942 (baseline 0.908). Brier score 0.051.
- The "80% likely range" contains the real value 77% of the time.

## Limits

- The air-quality data is the CAMS atmospheric model from Open-Meteo, not ground sensors. Street-level readings differ.
- No weather forecast is fed in, so sudden storms or dust events are missed.
- The data refreshes once a day (last 60 days). It is not a minute-by-minute feed, and the models are not retrained daily.
- Hindi and Telugu translations are machine-assisted and need review by native speakers.
- Not for health or policy decisions.

## Run it

```powershell
pip install numpy pandas scikit-learn torch
python pipeline/fetch.py      # downloads about 110 MB, cached in data/raw
python pipeline/train.py      # about 16 minutes on a laptop CPU
node tests/parity.mjs         # browser vs Python check
python pipeline/update.py     # refresh the latest 2 months without retraining (what the daily job runs)
python -m http.server 5197 --directory web
```

Then open http://localhost:5197. The `web` folder is a static site, so it can be deployed to Vercel or GitHub Pages as it is. The 3D library (three.js) loads from a CDN.

## Files

- `pipeline/fetch.py`: downloads air quality, weather and terrain
- `pipeline/features.py`: 62 features from the past week
- `pipeline/train.py`: trains, scores and exports every model
- `web/model.js`: the same features and networks in JavaScript
- `web/map3d.js`: 3D terrain, city pillars and wind particles
- `pipeline/update.py`: daily refresh of the site data (no retraining)
- `.github/workflows/daily-update.yml`: runs the refresh daily and commits the new data
- `web/i18n.js`: English, Hindi and Telugu
- `web/sw.js`, `web/manifest.webmanifest`: install as an app, offline support
- `web/app.js`, `web/charts.js`: the interface

Data: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0), CAMS and ERA5.

## Licence

Code: [MIT](LICENSE). Data: air quality and weather from [Open-Meteo](https://open-meteo.com/) (CC BY 4.0), based on Copernicus CAMS and ECMWF ERA5.
