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

## Lighthouse (measured 13 December 2026)

```
$ CHROME_PATH=/usr/bin/google-chrome npx lighthouse https://asteroid-orbit-lab.vercel.app/ \
    --only-categories=performance,accessibility,best-practices,seo \
    --chrome-flags="--headless=new --no-sandbox --enable-unsafe-swiftshader" \
    --output=json --output-path=/tmp/lh-mobile.json --quiet
```

Default Lighthouse mobile emulation, live production URL:

| Category | Score |
| --- | --- |
| Performance | 58 |
| Accessibility | 91 |
| Best practices | 96 |
| SEO | 92 |

Metrics as Lighthouse reported them: FCP 1.2 s, LCP 2.7 s, Speed Index 2.6 s, TBT ~155 ms,
CLS 0.185, total page weight 379 KiB, root document 10 ms.

Failed audits worth naming:

- `color-contrast` — fails. Muted text (`--muted` / `--faint`) on the dark panels does not reach
  4.5:1 everywhere.
- `button-name` — at least one button has no accessible name.
- `unused-javascript` — estimated 132 KiB, which is the lazy three.js chunk loading for the scene.
- `cumulative-layout-shift` 0.185 — the self-hosted fonts swap after first paint.

Not yet fixed. The levers named for the next run, in order: lower the device pixel ratio cap on
phones (currently `dpr={[1, 1.75]}`), hold a poster frame until the canvas is interactive, and pause
the animation loop when the tab is hidden. None has been applied or measured yet.

Desktop Lighthouse has not been run.

### Second run, after capping the canvas pixel ratio on phones (commit 55c50ed)

Same command, same live URL, default mobile emulation:

| Category | Before | After |
| --- | --- | --- |
| Performance | 58 | 69 |
| Accessibility | 91 | 91 |
| Best practices | 96 | 96 |
| SEO | 92 | 92 |
| LCP | 2.7 s | 1.6 s |
| CLS | 0.185 | 0 (run-to-run variance; fonts were warm) |
| TBT | ~155 ms | ~146 ms |

The only change between the two runs is `dpr={[1, 1.25]}` on viewports ≤1023 px in `Scene3D.jsx`
(1.75 elsewhere). Accessibility did not move, so contrast and button-name are still open.

### Third run, after the accessibility and legibility fixes (commits 41eec00, 3773375)

Not yet on the public URL: the Vercel Hobby account hit its 100-deployments-per-day cap at
19:13:48 IST, so pushes after that create no deployment record. Measured against the production
build served locally on port 3000, same API:

| Category | Live, 18:38 build (328d949) | Local, current build (3773375) |
| --- | --- | --- |
| Performance | 69 | 55 |
| Accessibility | 91 | 100 |
| Best practices | 96 | 93 |
| SEO | 92 | 100 |

The two numbers are not like for like: the live figure comes through Vercel's CDN, the local one
from `python3 -m http.server`. What the local run does establish is that the accessibility
failures named above are gone — `button-name`, `color-contrast` and `robots-txt` all score 1 now —
and SEO reached 100 with a real robots.txt and sitemap.

Still failing, with its cause: `font-size` reports ~32% of text under 12 px. The remainder is the
canvas overlay labels and the SVG annotation text inside the orbit schematic, both graphic
annotations rather than body copy. Every stylesheet declaration below 12 px was raised; what is
left is set in pixels on the drawing layers.

Best practices fell from 96 to 93 between the two environments, which I have not diagnosed and
will not attribute to the code until a deployment lands and the same URL can be compared.

## Deployment status of these commits

| Commit | Content | Deployed? |
| --- | --- | --- |
| 328d949 | Lighthouse delta note | yes, live 18:38 |
| 41eec00 | accessible names, contrast, legibility, robots, poster frame, hidden-tab pause, malformed record, calibration statement | pushed, no deployment (quota) |
| 3773375 | remaining sub-12 px labels raised | pushed, no deployment (quota) |

### Fourth run: label stacking, legibility, desktop Lighthouse

- **Overlap defect (found by review, not by the harness).** A floating marker label painted over the
  HUD caption at 1366 because `.stage__scene` had no stacking context and the label's own z-index
  beat the HUD's. Fixed by giving the scene `z-index: 1`; `scripts/qa-all.js` now fails if a scene
  label can paint above any overlay panel. Note for anyone extending that check: the labels are
  `pointer-events: none`, so an `elementsFromPoint` test always reports them as occluded and proves
  nothing. The committed assertion compares paint order instead.
- **`font-size` audit, real cause.** Not the canvas or SVG annotations, as I first assumed: relative
  em sizes on small labels (0.92em of a 12px parent = 11.04px) and a hardcoded 10px selected-marker
  label. Pinned to 12px and the type-scale floor raised from 0.72rem to 0.76rem. Measured with a DOM
  sweep at 390x844 listing every text-bearing element under 12px: dozens before, **0 after**.
- **Desktop Lighthouse** on the deployed build (328d949): performance 66, accessibility 100, best
  practices 100, SEO 92. FCP 0.4 s, LCP 0.7 s, CLS 0.111.

All of the above is measured on the current build served locally; none of it is deployed yet.

### Fifth run: panel collisions, label fragments, and the 404 that kept escaping

- **HUD covering the orbit controls** at 1366 was a layout collision, not a stacking bug. The control
  strip now stacks against the right edge below 1600 px, where a 372 px panel and a ~340 px strip
  cannot share one row.
- **A scene label showing as a fragment past the panel edge** ("TURN" from SATURN) is fixed by
  screen-space collision avoidance: each scene label projects its own box every frame and hides when
  it would fall under the HUD, the controls, the legend or the hint, with 6 px of clearance. The
  selected-marker label does the same, since it moves every frame.
- **Breathing room under the stat cards**: panel padding 14 → 18 px, caption margin 10 → 14 px.
- **The intermittent console 404 is found**: it was `/favicon.ico`. There was no icon and no `<link
  rel="icon">`, so Chrome requested one and the SPA rewrite answered 404. A `favicon.svg` and a link
  tag are in; the twelve-viewport run now reports `errors: []`.

Harness additions, all measured rather than eyeballed:

| Assertion | What it fails on |
| --- | --- |
| paint order | a scene label able to paint above an overlay panel |
| panel collision | a control rect intersecting the HUD rect |
| panel padding | panel content sitting inside its own bottom padding |
| visible label under panel | a visible scene label intersecting any overlay panel |

Final twelve-viewport run on the current build: HUD values identical at all twelve, no overflow,
no console errors, classifier returns Amor at 93.4% with 16 probability bars and 5 evidence rows,
catalogue search narrows 76,745 → 8,709, WebGL-off fallback usable at 320.

### Sixth run: mobile control row and the flickering selected label

- The stacked control strip was scoped to `min-width: 1024px` after a screenshot showed it turning
  into two rows on a 390 px phone and eating a third of the stage. Phones keep their single row.
- The floating selected-marker label is gone. Because the marker moves every frame at 30 days per
  second, its label toggled in and out of the panels' reserved space, so it flickered — and it
  duplicated what the inspector already says. The selection is carried by the glow ring on the
  marker and by the inspector panel. Ring and planet labels keep the collision avoidance.
- Verified after both changes: label-under-panel check clean at 320, 360, 390 and 1366; 23 tests
  pass; screenshots at 390, 768, 1366 and 1920 taken with a fixed 5 s wait rather than a virtual
  time budget, so they show a settled scene.

### Final twelve-viewport run on commit f08289a (current build, local)

```
$ QA_URL=http://localhost:3000 node scripts/qa-all.js
{
  "viewports": 12,
  "hudAgreement": "all viewports identical",   // 79,089 / 11 / 98.98% / 17,013
  "overflow": [],                              // no overflow, no panel collision,
                                               // no label under a panel, no content in padding
  "errors": [],                                // no console error, no HTTP >= 400
  "checks": {
    "classifier": { "verdict": "Amor", "confidence": "93.4%", "bars": 16, "evidenceRows": 5 },
    "catalogSearch": { "before": "76,745", "after": "8,709" },
    "webglFallback": { "message": true, "overflow": false, "catalogUsable": true }
  }
}
```

The harness now survives a crashed or detached tab at one viewport: each viewport and the
interaction block are wrapped, and a failure is recorded in `errors` instead of aborting the run.

### Live verification, commit f08289a (deployed 19:45:36 IST)

`QA_URL=https://asteroid-orbit-lab.vercel.app node scripts/qa-all.js` — twelve viewports:
HUD identical everywhere (79,089 / 11 / 98.98% / 17,013), no overflow, no panel collisions, no
label under a panel, no console errors, no HTTP >= 400, classifier returns Amor at 93.4% with 16
bars and 5 evidence rows, catalogue search narrows 76,745 → 8,709, WebGL-off fallback usable at 320.

Lighthouse on the live URL:

| Category | Mobile | Desktop |
| --- | --- | --- |
| Performance | 67 | 65 |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 |
| SEO | 100 | 100 |
| LCP | 1.7 s | 0.7 s |
| CLS | 0.085 | 0.118 |
| TBT | ~148 ms | — |
| Legible text | 100% | — |

Accessibility, best practices and SEO are at the target the user set (95+). Performance is not: 67
mobile against a 90 target. The cause is measured, not guessed: total blocking time around 148 ms
and a CLS of 0.085–0.118, both from first paint of the 3D scene and the font swap. The remaining
levers are the ones already named — mount the canvas after a poster frame, and start the scene at a
lower pixel ratio and raise it once the first frames are steady.

### Seventh run: container clipping and 24px targets

An independent sweep reported overflow at five desktop widths. Measured on the live build, the
document itself never overflowed: `documentElement.scrollWidth` equals `clientWidth` and
`innerWidth` at 1024, 1280, 1366, 1440 and 1920. The real faults were narrower, and my check was
blind to all three.

| Fault | Selector | Change |
| --- | --- | --- |
| Legend items clipped by their own container at 1024–1440 | `.stage__legend` | `flex-wrap: wrap` (was `nowrap` + horizontal scroll), `overflow-x: hidden`; the row wraps to two lines and every item is fully inside. Phones hide the legend entirely, unchanged. |
| Checkbox targets 18 × 18 | `.toggle input` | 24 × 24, `flex: none`. |
| Slider thumbs 16 px | `.range__track input[type="range"]::-webkit-slider-thumb`, `::-moz-range-thumb`, and the `.slider` equivalents | 24 px. Verified by hit test at the fill edges: `elementFromPoint` returns `INPUT` at both thumb positions. The middle of the track returns the fill span — a click there does not drag, which is the standard dual-thumb behaviour. |

The two stacked `<input type="range">` inside one `.range__track` are the dual-thumb pattern: both
inputs are `pointer-events: none` and only their thumbs are hit-testable, so the geometric overlap
is by design, not a collision. Both inputs are focusable and arrow-key operable.

Harness additions, so this cannot slip again:

| Assertion | Fails when |
| --- | --- |
| clipped-item | a child of `.stage__legend`, `.catalog`, `.table-wrap` or `.hud__stats` extends past its container's client box |
| target-under-24 | any visible, hit-testable control is under 24 × 24 CSS px |
| overlapping-controls | two hit-testable controls overlap by more than 4 px, excluding the dual-thumb pair inside one `.range__track` |

Result on the current build across twelve viewports: `overflow: []`, `errors: []`, no control
issues, HUD identical everywhere.

### Performance investigation: what the CLS and TBT actually are

Measured locally with Lighthouse mobile emulation on the current build:

- **CLS 0.085** — two layout shifts, one large (0.0847) that Lighthouse attributes to no node, and a
  negligible status-bar shift (0.0005). 0.085 is inside Lighthouse's green band (<0.1).
- **TBT ~148 ms, LCP 2.9 s local / 1.7 s live** — the cost of parsing the 218 kB three.js chunk and
  initialising the WebGL scene, not of fonts or images.
- Metric-matched fallback faces were added (`Inter Fallback` / `Grotesk Fallback` with `size-adjust`
  measured in the browser: Inter 1.0682× Arial, Space Grotesk 1.0799× Arial). CLS was 0.085 before
  and after in this container, so **no improvement is claimed**: `local("Arial")` does not resolve
  here — `document.fonts` lists only Inter and Space Grotesk as loaded — so the fallback face never
  applies in this environment. It stays because it is the standard defence on devices where Arial
  exists, not because it was measured to help.
- Next lever, and it needs a decision because it changes the phone experience: mount the canvas on
  phones only after the first interaction or an idle callback, with the poster frame in place. That
  should cut TBT materially, at the cost of the orrery not being live the instant the page paints.

### Two performance levers tried, measured, and what happened

**1. Progressive pixel ratio (start at 1:1, raise to 1.5/1.75 after ~90 frames).** Rejected.
Lighthouse mobile on the same build: performance 51 (was 62), CLS 0.191 (was 0.085), TBT 149 ms
(unchanged), LCP 2.9 s (unchanged). Changing the drawing-buffer size after paint costs a re-render
and a visible shift and buys nothing measurable. Reverted; the canvas keeps a single pixel-ratio cap
chosen at mount.

**2. Trimming the three.js chunk.** Not measured, and I am not going to estimate it. The lazy chunk
is 218 kB gzip and contains three, plus drei's Html and OrbitControls. source-map-explorer fails on
this build because one map is missing inside drei's dependency tree
(@mediapipe/tasks-vision/vision_bundle_mjs.js.map, the same warning the build has always printed),
so there are no per-module numbers. Getting them needs either a webpack stats dump (not available
without ejecting) or replacing drei's Html and OrbitControls with first-party equivalents and
measuring the difference, which is a real change rather than a tweak.

### Lever 3: the unattributed shift, found

Recording every `layout-shift` entry in the browser with its source nodes, against the live build
with Lighthouse's conditions reproduced over CDP (150 ms latency, 1.6 Mbps, 4× CPU throttle),
produced this:

```
[{"value":0.0514,"time":1774,"sources":[
   {"tag":"FOOTER","cls":"statusbar","prevY":814,"nextY":0,"prevH":30,"nextH":0},
   {"tag":"DIV","cls":"catalog__count","prevY":503,"nextY":503,"prevH":15,"nextH":15},
   {"tag":"SPAN","cls":"hud-stat__unit","prevY":151,"nextY":150,"prevH":16,"nextH":16}]},
 {"value":0.0004,"time":2009,"sources":[...]}]
```

So the largest shift is the status bar: it sits at y=814 with height 30 on first paint and then has
no box at all, which moves everything above it. That is the mobile orrery's viewport-derived height
(`calc(100svh - nav - status)`) resolving after the first paint, not the fonts and not the canvas.
The smaller entry is a 1 px HUD unit shift in the same reflow.

Fix direction, not yet done: make the phone layout's height content-driven instead of
`100svh`-driven, so the footer's position does not depend on when the viewport unit resolves.

## Current suites (14 December 2026)

- Frontend: `CI=true npx react-scripts test --watchAll=false` -> 49 tests in 8 suites. New since the
  directive: `src/lib/urlState.test.js` (5), `src/lib/export.test.js` (4), `src/lib/provenance.test.js`
  (5), `src/lib/compare.test.js` (6) and `src/lib/collections.test.js` (6).
- Backend: `python3 -m pytest -q` -> 22 tests. New: `tests/test_sbdb.py` (10, stubbed JPL responses,
  no network) and two provenance tests in `tests/test_api.py`.
- Browser checks: `npm run qa` (twelve viewports, HUD agreement, overflow, interaction, no-WebGL
  fallback) and `npm run qa:labels` (every label against every other label, the Sun glow, the marker
  and the frame, on five orbit shapes at two viewports). The label check found a real defect on its
  first run: "Q 2091.43" was drawn outside the frame on the a=1058 AU record.

## Compare and collections (14 December 2026)

Browser check at 1366 against the local build and the local API: two records from the same epoch
(#0, #1 at JD 2459200.5) produce the eight-row comparison table with deltas; a record at JD
2459000.5 in the second slot replaces the table with a refusal naming both epochs and both record
ids, and stating what to do about it. A collection saved as "epoch pair" survives a page reload
("epoch pair · 2 records · 0, 1").

## Artifact scanner self-test (14 December 2026)

`python3 scripts/test_check_artifact.py` plants one realistic key of each provider shape into a
temporary file and asserts the scanner reports it by pattern name: Google, OpenAI (`sk-proj-` with
hyphens), Anthropic, GitHub, AWS, Slack, JWT, private-key block, Supabase service_role, Postgres URI
with a password, Vercel OIDC token. It also asserts that genuine placeholder lines are not reported
and that a real key beyond the 20-character placeholder window still is. Eleven of eleven detected.
