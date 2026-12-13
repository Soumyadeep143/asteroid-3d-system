# Test report — Asteroid Orbit Lab

## Unit tests

```
$ cd frontend && CI=true npx react-scripts test --watchAll=false
PASS src/scene/kepler.test.js
PASS src/scene/orbit.test.js
PASS src/api/client.test.js
Test Suites: 3 passed, 3 total
Tests:       19 passed, 19 total
Time:        1.283 s
```

- `kepler.test.js` (7 tests, pre-existing) — Kepler solver, circular orbit radius, perihelion
  equals a(1−e), out-of-plane inclination, closed loop, propagation inside the apsides,
  ecliptic-to-scene mapping.
- `orbit.test.js` (8 tests, added in this pass) — `orbitShape` derives b, c and both apsides;
  circular orbit has zero focus offset; non-physical input returns null; eccentricity is clamped
  below 1; `ellipsePoint` puts true anomaly 0 at perihelion and π at aphelion and satisfies the
  conic equation; `projectToBox` keeps the aphelion inside the box.
- `client.test.js` (4 tests, pre-existing) — query builder behaviour.

No test was removed, skipped or weakened.

## Backend tests

```
$ cd backend && python -m pytest -q
10 passed
```

Covers health, summary, pagination and filtering, 404 on an unknown record, prediction shape with
probabilities summing to 1, evidence counts, the extrapolation warning, 422 validation, the legacy
routes and the model card. Run on the last production change (`ddb89f5`); this pass did not touch
backend code.

## Browser checks (production bundle, real Chrome)

| Check | Result |
| --- | --- |
| Four views render at 320/360/600/768/1024/1280/1366/1440/1920 | pass, no page errors |
| Horizontal overflow across those viewports and views | none |
| Classifier run through the UI (a=1.69, e=0.318, i=23.0) | `Amor`, 93.4% vote share, 16 probability bars, neighbour table rendered |
| Catalogue search `apollo` | 76,745 → 8,709 matches |
| WebGL unavailable at 320 × 568 | fallback message, no overflow, tabs and catalogue usable |
| Console errors during the runs | none in the final twelve-viewport run |

## Known gaps in test coverage

- **One console 404** appeared in the first harness run at 360 × 800 with no URL captured. It did
  not reproduce in any later run, including two at 360 wide and the twelve-viewport pass, so it is
  recorded as a one-off rather than a known defect.
- **The HUD counters no longer animate on first paint.** An earlier phone capture showed 75,730 and
  94.78% because the count-up was photographed mid-flight; the first value rendered is now the
  API's value, which is what let the twelve-viewport check agree.
- No committed CI job runs the browser checks. `frontend/scripts/qa.js` is a manual harness.
- No component-level tests for the views added in this pass.
- Lighthouse was not run. The only performance numbers available are browser navigation timing
  and transfer sizes, which are not a Lighthouse score and are reported as such.

## Build output

```
$ REACT_APP_API_BASE_URL=https://asteroid-3d-api.onrender.com CI=true npx react-scripts build
Compiled with warnings.

File sizes after gzip:
  218.14 kB  build/static/js/567.ab217600.chunk.js   (three.js, lazy)
   65.91 kB  build/static/js/main.9f999ab5.js
    8.49 kB  build/static/css/main.8e0deec5.css
    3.58 kB  build/static/js/62.c2c24eb0.chunk.js
```

The one warning is pre-existing: a missing source map inside drei's `@mediapipe/tasks-vision`
dependency. Three.js stays out of the first load.
