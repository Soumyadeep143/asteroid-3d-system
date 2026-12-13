# Responsive test report — Asteroid Orbit Lab

Run on 13 December 2026 against the production build (`REACT_APP_API_BASE_URL=https://asteroid-3d-api.onrender.com`,
`react-scripts build`) served on `http://localhost:3000`, driven by real Chrome through
`frontend/scripts/qa.js` and `frontend/scripts/qa-small.js` (puppeteer-core, `/usr/bin/google-chrome`,
`--enable-unsafe-swiftshader` because headless Chrome has no GPU).

Each run navigates all four views — Orrery, Catalogue, Classifier, Method — and records
`document.documentElement.scrollWidth > window.innerWidth`, console errors, page errors and a
screenshot.

## Matrix

| Viewport | Device class | Overflow (4 views) | Page errors | Screenshots |
| --- | --- | --- | --- | --- |
| 320 × 568 | small phone | none | none | `320x568-*.png` |
| 360 × 800 | standard phone | none | none | `360x800-*.png` |
| 375 × 812 | iPhone | none | none | `375x812-*.png` |
| 390 × 844 | phone | none | none | `390x844-*.png` |
| 430 × 932 | large phone | none | none | `430x932-*.png` |
| 600 × 960 | small tablet | none | none | — |
| 768 × 1024 | tablet | none | none | `768x1024-*.png` |
| 1024 × 768 | large tablet | none | none | `1024x768-*.png` |
| 1280 × 800 | laptop | none | none | — |
| 1366 × 768 | laptop | none | none | `1366x768-*.png` |
| 1440 × 900 | desktop | none | none | `1440x900-*.png` |
| 1920 × 1080 | desktop | none | none | `1920x1080-*.png` |

A single run at all twelve viewports read the HUD on the production URL and asserted the values are
identical everywhere: 79,089 records, 11 classes, 98.98% test accuracy, 17,013 NEO. They match
`/api/dataset/summary` and `/api/model`. An earlier phone capture showed 75,730 / 94.78%; that was
the HUD's count-up animation photographed mid-flight, and the counters no longer animate on first
paint.

Screenshots live in `/downloads/qa/` on the build machine and are attached to the report to the
main agent; they are not committed to the repository.

## What changes at each breakpoint

- **≥ 1280 px** — three columns: filter rail (288–320 px), stage, inspector rail (352–400 px).
- **1024–1279 px** — the inspector rail is replaced by a slide-over drawer behind an `Inspector`
  button in the stage controls; filters stay in the left rail. Verified at 1024 and 1280.
- **≤ 1023 px** — navigation collapses into a menu drawer; the orrery becomes a full-width stage
  with a three-tab sheet below it (Filters / Catalogue / Inspect); the catalogue swaps its table
  for record cards; the classifier stacks form above result.
- **≤ 640 px** — single-column form grids, two-up metric cards, smaller gauge.
- **≤ 400 px** — three-across HUD stats with tighter type.

## Interaction checks in the same run (1366 × 768)

| Check | Result |
| --- | --- |
| Canvas present and sized | 650 × 628 CSS px at 1366 (stage area), 1034 × 936 at 1920 |
| Classifier: a=1.69, e=0.318, i=23.0 → predict | verdict `Amor`, vote share `93.4%`, 16 probability bars, neighbour table present |
| Catalogue: search `apollo` | match count 76,745 → 8,709 |
| WebGL unavailable at 320 × 568 | error boundary message shown, no overflow, tabs present, catalogue usable |

## Defects found and fixed during the pass

1. Scene labels (planet names, AU ring labels) painted over the HUD and the segmented controls.
   Fixed by giving the overlays explicit stacking and lowering the label layer.
2. The class legend wrapped to three rows at 1366 and ate the stage. Fixed to a single
   horizontally scrollable row.
3. The HUD was 430 px wide with four full-width stat cards and a long hint on each; it covered
   half the scene at 1366. Reduced to 372 px, shorter hints, and three stats on phones.

## Open responsive defects

- At 320 px the HUD still covers roughly the top third of the stage. The scene remains usable
  (drag, zoom, marker click) but the composition is cramped.
- Segmented controls, icon buttons and tab items are now 44–48 px on phones (they were 34 px),
  re-measured at 320–600 with no overflow introduced.
- At 320 the HUD is a single row of three stats and still overlays the top ~35% of the stage.

## Re-running

```bash
cd frontend
REACT_APP_API_BASE_URL=https://asteroid-3d-api.onrender.com npm run build
cd build && python3 -m http.server 3000 &
cd .. && node scripts/qa-small.js   # 320 / 360 / 600 / 1280 + WebGL-off fallback
node scripts/qa.js                  # 8 viewports x 4 views, interactions, first-paint metrics
```

Both scripts write JSON to `/downloads/qa/` and exit non-zero on a page error.
