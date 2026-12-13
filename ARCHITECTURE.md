# Architecture — Asteroid Orbit Lab

## Components

```
                    ┌──────────────────────────────────────────┐
  browser  ────────▶│ Vercel: React 18 SPA (CRA 5)             │
                    │  views/OrreryView  Catalogue  Classifier  │
                    │        Method                            │
                    │  components/ (scene, panels, figures)     │
                    │  styles/ (tokens, base, shell, orrery,    │
                    │           pages, classifier, method,      │
                    │           responsive)                     │
                    └───────────────┬──────────────────────────┘
                                    │ HTTPS, JSON, CORS allow-list
                                    ▼
                    ┌──────────────────────────────────────────┐
                    │ Render: FastAPI + uvicorn                 │
                    │  routes/orbit.py    catalogue + summary   │
                    │  routes/predict.py  predict + model card  │
                    │  services/dataset_service.py  pandas      │
                    │  services/ml_service.py       sklearn     │
                    │  db/sqlite.py                 log         │
                    └───────┬───────────────┬──────────────────┘
                            │               │
              train_dataset.csv (79,089)   model/model.pkl (7.5 MB)
                                           model/model_meta.json
```

## Frontend

- **No router.** Four views switch on state in `App.jsx`; the URL never changes. Deep links are not
  supported, which is a known trade-off (P2 item: URL state).
- **State lives in `App.jsx`**: filters, page, sort, selection, seed, scene options. Views are
  presentational and receive callbacks.
- **Data layer** is `src/api/client.js`: one `apiFetch` with a 20 s read timeout, a 25 s predict
  timeout, a 10 s health timeout, and `ApiError` carrying `kind` (`http`, `network`, `timeout`).
- **The 3D scene** is `components/Scene3D.jsx`, lazy-loaded so three.js stays out of the first
  load (218 kB gzip chunk). `scene/kepler.js` solves Kepler's equation and maps ecliptic
  coordinates into the scene; `scene/orbit.js` derives the 2D schematic from a and e. Both are pure
  and unit-tested.
- **Design system** is `styles/tokens.css` (colour, type scale, spacing, radii) with self-hosted
  Inter and Space Grotesk. No CSS framework, no runtime CSS-in-JS.

## Backend

- FastAPI app in `backend/app/main.py`, lifespan loads the CSV into a pandas frame once and the
  pickle once. If either fails the service still starts and reports the failure on `/health`.
- Two routers: `/api/*` (catalogue, summary, predict, model) and legacy `/orbit`, `/predict`.
- No database beyond a SQLite log of predictions (three floats, a label, a timestamp), written with
  parameterised statements and best-effort: a read-only filesystem degrades logging, not serving.

## Build and deploy

- `frontend`: `npm run build` → static `build/`, Vercel, SPA rewrite, immutable caching on
  `/static/*`.
- `backend`: Render, `render.yaml`, `uvicorn app.main:app`.
- Both deploy from `main` on push. The Vercel project is currently rate-limited by the Hobby plan's
  100 deployments per day, which delays pushes; Render is not affected.

## Performance shape

| Item | Size |
| --- | --- |
| First-load JS | 66 kB gzip |
| First-load CSS | 8.6 kB gzip |
| three.js chunk (lazy) | 218 kB gzip |
| Fonts (two families, latin subset) | 70 kB |
| API payload for a catalogue page | ~30 kB JSON for 50 records |

The scene caps its device pixel ratio at 1.25 below 1024 px, stops drawing when the tab is hidden,
and draws at most 60 orbits and 400 markers per page.

## Failure modes and how each is handled

| Failure | Handling |
| --- | --- |
| API asleep or unreachable | health poll marks the nav pill, an offline banner appears with Retry; panels show their error state |
| API returns 4xx/5xx | `ApiError` with the API's `detail` shown in the panel's error state |
| WebGL unavailable | scene error boundary message, catalogue and classifier remain usable |
| Malformed record (missing a/e/i) | inspector says the record could not be read instead of drawing nothing |
| Model or dataset missing at boot | `/health` reports it; catalogue endpoints return 503 |
