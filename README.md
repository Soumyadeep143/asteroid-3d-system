# Asteroid Orbit Lab

A 3D explorer for the 79,089-asteroid JPL small-body element export that ships with this
repository, plus a Random Forest classifier that reports its confidence, its class
distribution and the neighbouring records that support each prediction.

| | |
|---|---|
| **App** | https://asteroid-orbit-lab.vercel.app |
| **API** | https://asteroid-3d-api.onrender.com ([docs](https://asteroid-3d-api.onrender.com/docs), [health](https://asteroid-3d-api.onrender.com/health)) |
| **Stack** | React 18 + Three.js (react-three-fiber) · FastAPI + scikit-learn · Vercel + Render |

### Readiness

| | |
|---|---|
| **Status** | IMPLEMENTING - backend deployed; frontend changes verified against a local production build and the live API, not against the live site |
| **Live frontend** | commit f08289a, bundle `main.b9dd2a7d.js` |
| **Why newer pushes are not deployed** | Account build rate limit. The GitHub commit status on every pushed SHA reads `context: Vercel, state: failure`, target `https://vercel.com/soumyadeep143s-projects?upgradeToPro=build-rate-limit`. A refused build creates no deployment record. |
| **Verified where** | twelve viewports, HUD agreement, interaction checks and the no-WebGL path on the current build (`npm run qa`); diagram labels (`npm run qa:labels`); frontend 32 tests, backend 20 tests |
| **Not claimed** | any absolute performance figure from this host, and any lower-end Android figure until it comes from a quiet host or a device |

Operational lesson, in one line: the deployment list is not a health check, the commit status on the pushed SHA is.

![Console](docs/console-desktop.png)

## What it does

**Explore.** Every orbit drawn in the scene is the two-body solution for that record's own
elements (`a`, `e`, `i`, ascending node, argument of perihelion, mean anomaly), solved
through Kepler's equation. Positions advance with a real mean-motion propagation, so the
time controls step the catalog forward in days per second rather than animating a loop.
Reference rings mark 1, 2, 5, 10 and 30 AU; planet markers sit at their true semi-major
axes (their angular position is not an ephemeris).

**Search and filter.** Query by record id or orbit class, filter by class, by semi-major
axis, eccentricity and inclination ranges, and by NEO / PHA flags. Results paginate at 50
per page and drive both the catalog table and the scene.

**Classify.** Enter `a`, `e`, `i` (or send a selected record's elements) and get:

- the predicted orbit class and the forest's confidence in it,
- the full 11-class probability distribution,
- neighbour evidence: the class mix of the 200 nearest records in standardised
  `(a, e, i)` space, plus the five closest records with their distances,
- a warning when the input falls outside the training range, so extrapolation is visible
  rather than silent.

The dataset label of the selected record is always shown next to any prediction, so the
model's answer can be compared with the catalog instead of replacing it.

![Mobile](docs/console-mobile.png)

## Data and model

- **Dataset**: `backend/train_dataset.csv`, 79,089 rows of orbital elements. The export has
  **no name or designation column**, so a record is addressed by its row index in the file
  and the interface says so. No designations were invented or sourced elsewhere.
- **Model**: `RandomForestClassifier(n_estimators=120, max_depth=16, min_samples_leaf=5)`
  over `a`, `e`, `i`, trained on an 80/20 stratified split of the dataset.
- **Measured on the held-out 20% (15,818 rows)**: accuracy **0.9898**, macro F1 **0.8994**,
  weighted F1 **0.9896**. Per-class precision/recall, the confusion matrix, feature
  importances and the dataset SHA-256 are written to `model/model_meta.json` and served at
  `/api/model`.
- **Artifacts**: `model/model.pkl` is 7.5 MB (joblib, compressed). Retrain with
  `python backend/ml/train.py`.

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | model/dataset load state, row count, uptime |
| GET | `/api/dataset/summary` | class distribution, element ranges, flag counts, provenance |
| GET | `/api/asteroids` | paginated filter/search: `limit`, `offset`, `q`, `orbit_class`, `a_min`, `a_max`, `e_min`, `e_max`, `i_min`, `i_max`, `neo`, `pha`, `sort`, `order` |
| GET | `/api/asteroids/{id}` | one record (404 when the id is unknown) |
| POST | `/api/predict` | `{a, e, i}` -> class, confidence, probabilities, evidence, OOD warnings |
| GET | `/api/predict` | same, as query parameters |
| GET | `/api/model` | model card: metrics, importances, provenance |
| GET | `/api/predictions/history` | recent predictions logged by this instance |

Legacy paths from the original build still answer: `/orbit/list`, `/orbit/asteroid/{index}`,
`/predict/?a=&e=&i=`, `/predict/history`.

```bash
curl -s -X POST https://asteroid-3d-api.onrender.com/api/predict \
  -H 'Content-Type: application/json' \
  -d '{"a":1.6948,"e":0.3182,"i":22.9964}'
```

## Local development

```bash
# API
cd backend
python -m venv venv && source venv/bin/activate      # Windows: .\venv\Scripts\activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload                        # http://localhost:8000

# App
cd frontend
npm ci
cp .env.example .env.local                           # REACT_APP_API_BASE_URL=http://localhost:8000
npm start                                            # http://localhost:3000
```

## Deployment

**Frontend (Vercel).** Project root directory `frontend`, build `npm run build`, output
`build` (also pinned in `frontend/vercel.json`). Set `REACT_APP_API_BASE_URL` to the Render
service URL; it is read at build time.

**API (Render).** `render.yaml` describes the service: root directory `backend`, build
`pip install -r requirements.txt`, start
`uvicorn app.main:app --host 0.0.0.0 --port $PORT`, health check `/health`.

### Environment variables

| Where | Name | Purpose |
|---|---|---|
| Vercel | `REACT_APP_API_BASE_URL` | base URL of the API (required in production) |
| Render | `ALLOWED_ORIGINS` | comma-separated browser origins allowed to call the API |
| Render | `ALLOWED_ORIGIN_REGEX` | regex for per-deployment origins; defaults to Vercel preview hosts so previews work |
| Render | `PREDICTION_DB_PATH` | SQLite prediction log (default `backend/data/predictions.db`, `/tmp/predictions.db` on Render) |
| Render | `PYTHON_VERSION` | `3.11.9` |
| Both | `MAX_PAGE_SIZE`, `DEFAULT_PAGE_SIZE`, `NEIGHBOUR_K` | catalog and evidence limits |

No secret is committed. Nothing in the repository reads a token.

## Tests

```bash
cd backend && python -m pytest -q        # 10 tests
cd frontend && npm run test:ci           # 12 tests
```

Backend tests exercise health, the summary, pagination/filtering/search, 404s, prediction
shape (probabilities summing to 1, evidence counts), extrapolation warnings, 422 validation
and the legacy routes. Frontend tests cover the Kepler solver, orbit geometry, propagation
bounds, the ecliptic-to-scene mapping and the query builder.

## Build size

First load is the app shell only: **55 kB gzip JS + 3.9 kB gzip CSS**. Three.js and the
scene arrive in a separate **218 kB gzip** chunk that is requested after first paint, so
the 3D renderer no longer blocks first load. (Before this rebuild: one 312 kB gzip bundle.)

## Known limitations

- **No asteroid names.** The source export has no designation column; records are shown by
  row index. Search therefore matches record ids and class names, not object names.
- **Render free instance sleeps** after 15 minutes idle; the first request afterwards takes
  roughly 30-60 s while the service wakes and reloads the catalog.
- **Prediction history is ephemeral on Render**: SQLite lives on the instance's temporary
  disk and resets on restart. Point `PREDICTION_DB_PATH` at a persistent disk to keep it.
- **Orbits are two-body, osculating at the element epoch.** No perturbations, so long-term
  positions drift from reality; the time control is a visualisation, not an ephemeris.
- **The scene draws the current catalog page** (up to 60 orbit lines and 400 markers), not
  all 79,089 records, to keep the frame rate honest.
- **Planet markers show distance only**; their angle around the Sun is illustrative.
- Class labels are reproduced exactly as the dataset stores them, including the JPL
  catch-all `Object with perihelion distance < 1.665 AU`.

## Credits

Orbital elements: JPL Small-Body Database export shipped in `backend/train_dataset.csv`.
MIT licensed.
