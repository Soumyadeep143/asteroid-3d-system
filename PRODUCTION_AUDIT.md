# Production audit — Asteroid Orbit Lab

Audited 13 December 2026 against the live deployments and the repository at commit `8e44ed2`.
Status tags: **PASS** verified, **FAIL** broken, **MISSING** absent, **BLOCKED** needs a
credential or a decision, **N/A** genuinely unnecessary.

## Stack

| Area | Finding | Status |
| --- | --- | --- |
| Frontend framework | React 18.2, Create React App 5 (`react-scripts`), no router — four views switch on state in `src/App.jsx` | PASS |
| Styling | Plain CSS with a token layer (`src/styles/tokens.css`) imported by `App.jsx`; no CSS framework, no runtime CSS-in-JS | PASS |
| 3D | `three@0.164`, `@react-three/fiber@8.16`, `@react-three/drei@9.106`; scene lazy-loaded in its own 218 kB gzip chunk | PASS |
| Backend | FastAPI + uvicorn, `backend/app/main.py`, routers in `backend/app/routes/{orbit,predict}.py` | PASS |
| Data store | No database. The catalogue is `backend/train_dataset.csv` (79,089 rows) loaded once into pandas at start-up. Prediction history is SQLite at `PREDICTION_DB_PATH`, ephemeral on Render | PASS (by design) |
| Migrations | None needed — no schema. `PREDICTION_DB_PATH` creates its table on first write | N/A |
| Model | scikit-learn `RandomForestClassifier`, 120 trees, depth 16, features a/e/i, 7.5 MB pickle, pinned scikit-learn 1.7.2 | PASS |
| External integrations | None at runtime. No auth provider, no third-party API, no queue | N/A |
| Auth / authorisation | Public read + public predict. No user data, no write endpoints, no accounts | N/A |
| Background jobs | None | N/A |
| Env config | Frontend `REACT_APP_API_BASE_URL` (baked at build). Backend `ALLOWED_ORIGINS`, `ALLOWED_ORIGIN_REGEX`, `MAX_PAGE_SIZE`, `DEFAULT_PAGE_SIZE`, `NEIGHBOUR_K`, `PREDICTION_DB_PATH`, `PYTHON_VERSION` | PASS |
| Deployment | Frontend Vercel (project `prj_IRPrmAGuSDSpdGLVWyPode3ITAGS`, root `frontend`), backend Render (`srv-dcf864k0916s73a7cfhg`, root `backend`, `render.yaml`). Both auto-deploy from `main` via the Render GitHub app | PASS |
| Tests | 3 Jest suites / 19 tests (Kepler solver, orbit geometry, API query builder); 10 pytest tests in `backend/tests/test_api.py` | PASS |
| Test coverage of UI | No component or end-to-end test in the repo. Browser checks are run by `frontend/scripts/qa.js` (puppeteer-core) against a built bundle, not committed as CI | FAIL |

## Feature trace: UI → API → response

Every row was exercised against the live API on 13 Dec 2026, not inferred from a button.

| Feature | UI entry point | Endpoint | Verified response | Status |
| --- | --- | --- | --- | --- |
| Catalogue listing | Orrery rail, Catalogue view | `GET /api/asteroids` | `{total: 79089, items: [...26 fields]}` | PASS |
| Filter by class | Class chips, scene legend | `orbit_class=` repeated | Apollo filter returns `total: 8709` | PASS |
| Filter by elements | Dual-thumb range sliders | `a_min/a_max/e_min/e_max/i_min/i_max` | ranges honoured, 422 on invalid | PASS |
| Text search | Search field | `q=` | `apollo` narrows 76,745 → 8,709 in the browser run | PASS |
| NEO / PHA flags | Toggles | `neo=true`, `pha=true` | summary reports 17,013 NEO / 1,515 PHA | PASS |
| Sort + pagination | Sort select, table headers, pager | `sort`, `order`, `limit`, `offset` | 50 per page, `aria-sort` reflects state | PASS |
| Record detail | Marker click, row click | `GET /api/asteroids/{id}` | full element set for record #37513 | PASS |
| Classify | Classifier view, rail form | `POST /api/predict` | `{prediction:{orbit_class:"Amor", confidence:0.934}, probabilities[11], evidence{…}, out_of_distribution}` | PASS |
| Model card | Classifier view footer | `GET /api/model` | accuracy 0.9898, macro F1 0.8994, per-class table, importances | PASS |
| Dataset summary | HUD, Method page | `GET /api/dataset/summary` | rows, class counts, ranges, flags, provenance | PASS |
| Health | Nav status pill, status bar | `GET /health` | `status ok`, model version, uptime | PASS |
| Prediction history | not exposed in the UI | `GET /api/predictions/history` | endpoint exists and answers; no UI surface | MISSING (UI only) |

## Responsive findings (this pass)

Measured with `frontend/scripts/qa.js` and `scripts/qa-small.js`, which drive real Chrome at
`--enable-unsafe-swiftshader` (headless Chrome has no GPU, so the 3D scene needs software WebGL
to render at all).

| Finding | Evidence | Status |
| --- | --- | --- |
| Horizontal overflow at 320, 360, 600, 768, 1024, 1280, 1366, 1440, 1920 | `scrollWidth > innerWidth` never true across four views | PASS |
| 375 × 812 | not run in this pass | NOT MEASURED |
| Desktop three-column layout below 1280 | at 1024–1279 the right rail becomes a slide-over drawer (`Inspector` button), measured at 1024 and 1280 | PASS |
| Phone layout | stage above a three-tab sheet (Filters / Catalogue / Inspect); catalogue renders record cards instead of a table | PASS |
| HUD covering the scene on phones | reduced to three stats at ≤400 px; still overlaps the top third of the stage at 320 | FAIL (cosmetic) |
| WebGL unavailable at 320 | renderer error boundary shows its message, tabs and catalogue stay usable, no overflow | PASS |
| Touch targets | segmented controls are 34 px tall on phones, below the 44 px guideline | FAIL (cosmetic) |
| Reduced motion | `prefers-reduced-motion` disables animation, auto-rotate, camera easing and the count-up; stated on the page | PASS |

## Other known limitations

- The dataset carries no names or designations; records are addressed by row index. Not fixable
  from this export.
- Orbits are two-body osculating elements at the epoch — a visualisation, not an ephemeris.
- The scene draws the current catalogue page (≤60 orbits, ≤400 markers), not all 79,089 records.
- Render's free instance sleeps after 15 minutes; the first request afterwards takes ~30–60 s.
- Prediction history resets when the Render instance restarts.
- Lighthouse has not been run in this pass; performance numbers below come from browser
  navigation timing and transfer sizes, which are not a Lighthouse score.
