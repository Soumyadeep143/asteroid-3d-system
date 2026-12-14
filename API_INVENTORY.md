# API inventory — Asteroid Orbit Lab

One row per feature. "Verified" means the request was made against the deployed API
(`https://asteroid-3d-api.onrender.com`) and the response was inspected, not that a client
function exists.

Base URL: `https://asteroid-3d-api.onrender.com` (frontend reads `REACT_APP_API_BASE_URL`).

| Feature | Endpoint / provider | Backend implementation | Frontend integration | Status |
| --- | --- | --- | --- | --- |
| Liveness + model version | `GET /health` | `backend/app/main.py` | `getHealth()` → nav status pill, status bar, 45 s poll | Verified |
| Dataset summary | `GET /api/dataset/summary` | `routes/orbit.py::dataset_summary` | `getSummary()` → HUD counts, filter ranges, Method page | Verified |
| Catalogue page | `GET /api/asteroids` | `routes/orbit.py::list_asteroids` → `services/dataset_service.query` | `listAsteroids()` → Catalogue view, Orrery scene | Verified |
| Search by id or class | `GET /api/asteroids?q=` | same | Search field (debounced 300 ms) | Verified |
| Class filter | `GET /api/asteroids?orbit_class=` (repeatable) | same | Class chips, scene legend | Verified |
| Element range filter | `?a_min&a_max&e_min&e_max&i_min&i_max` | same, `Query(ge=…)` bounds | Dual-thumb sliders | Verified |
| NEO / PHA filter | `?neo=true&pha=true` | same | Toggles | Verified |
| Sort | `?sort&order` (`a,e,i,H,id`, `asc|desc`) | same, validated `order` pattern | Sort select + sortable headers | Verified |
| Pagination | `?limit&offset` (1–500, default 50) | same | Pager | Verified |
| Single record | `GET /api/asteroids/{id}` | `routes/orbit.py::get_asteroid` | `getAsteroid()` → detail panel | Verified (404 on unknown id) |
| Classification | `POST /api/predict` `{a,e,i}` | `routes/predict.py` → `services/ml_service` | Classifier view + orrery rail | Verified |
| Neighbour evidence | inside `POST /api/predict` response (`evidence`) | `ml_service.nearest` (k=200, standardised a/e/i) | Neighbour bars + closest-records table | Verified |
| Out-of-distribution warning | inside `POST /api/predict` (`out_of_distribution`) | `ml_service` range check | Warning callout | Verified |
| Model card | `GET /api/model` | `routes/predict.py::model_card` | Classifier model card | Verified |
| Prediction history | `GET /api/predictions/history` | `routes/predict.py`, SQLite | not surfaced in the UI | Endpoint verified, UI missing |
| Legacy paths | `GET /orbit/list`, `POST /predict/` | `routes/orbit.py::legacy_router` | none | Kept for compatibility |

## Contract handling

- **Validation**: backend uses pydantic models and `Query` constraints (`a > 0`, `0 ≤ e < 1`,
  `0 ≤ i ≤ 180`, `limit ≤ 500`). Invalid input returns 422; the UI shows the API message.
- **Response schema**: the client (`src/api/client.js`) treats every response as JSON, wraps
  non-2xx in `ApiError` with `status`, `url` and `kind` (`http`, `network`, `timeout`), and the
  views branch on those kinds.
- **Timeouts**: 20 s for reads, 25 s for predict, 10 s for health — set in `apiFetch`; the health
  poll tolerates a sleeping Render instance without blocking the UI.
- **Retries**: manual only. Every failed panel renders a "Try again" control; there is no
  automatic retry loop, which is deliberate on a free instance that bills cold starts in
  wake-up latency.
- **Loading / empty / error states**: all three exist for the catalogue, detail, summary, model
  card and classifier (`src/components/States.jsx`), plus a scene-level error boundary.
- **CORS**: `ALLOWED_ORIGINS` list plus `ALLOWED_ORIGIN_REGEX` for Vercel previews. Verified:
  `https://asteroid-orbit-lab.vercel.app` and `http://localhost:3000` are echoed; an unknown
  origin receives no `access-control-allow-origin` header.

## Designation lookup (JPL SBDB)

These exist because the bundled export has no name or designation column. They resolve one record at
a time; a record that cannot be matched to exactly one SBDB object returns unresolved rather than
borrowing a neighbour's name.

| Feature | API | Method | Auth | Request | Response | Persistence | Error handling | Tests | Status |
|---|---|---|---|---|---|---|---|---|---|
| Resolve a record's designation | `https://ssd-api.jpl.nasa.gov/sbdb_query.api` via `GET /api/sbdb/match` | GET | none (JPL public API) | `a`, `e`, `i`, optional `tolerance` (<= 0.02, default 0.001) | `status` matched / ambiguous / unresolved, the SBDB object with its elements and epoch, and the deltas to ours | none; 24 h in-process cache | 503 with the reason when JPL is unreachable; timeout 12 s | `tests/test_sbdb.py` (10 tests, stubbed, no network) + live check: record 37513 resolved to 594913 'Aylo'chaxnim (2020 AV2) | Verified |
| Search by designation or name | `https://ssd-api.jpl.nasa.gov/sbdb.api` via `GET /api/sbdb/search` | GET | none | `q` (2-60 chars) | `status` found / not_found, the object with full name, class, elements, epoch, last observation | 24 h in-process cache | 503 with the reason when JPL is unreachable; not_found is a 200 with the reason | `tests/test_sbdb.py` + live check: `q=Eros` returns 433 Eros (A898 PA) from the deployed API | Verified |

Note: the SBDB API sends no CORS headers, so the browser never calls it directly. Both calls go
through this backend, which also keeps the tolerance rule in one place.

## Epoch filtering

`GET /api/asteroids?epoch=<julian-date>` restricts the catalogue to records whose element epoch is
exactly that Julian date. Exact match, not a range: elements at a different epoch are a different
solution, so a tolerance would mix two incoherent snapshots. `GET /api/dataset/summary` returns
`epoch.distinct`, `epoch.min_jd`, `epoch.max_jd`, `epoch.dominant` and `epoch.top` (the twelve
largest epochs with their row counts), which is what the filter panel is built from. Covered by
`test_epoch_filter_is_an_exact_match`.
