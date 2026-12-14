# Product readiness

Master status for Asteroid Orbit Lab, against the master engineering directive.
Statuses are the directive's vocabulary: NOT STARTED, AUDITING, IMPLEMENTING, TESTING, BLOCKED, VERIFIED.
A project is VERIFIED only when the public deployment is verified. This one is not: the frontend has not
been rebuilt since commit f08289a because the account build rate limit refuses the build (see
DEPLOYMENT_REPORT.md), so the current work is IMPLEMENTING.

| Project | P0 | P1 | P2 | API | Security | Responsive | Tests | Deployment |
|---|---|---|---|---|---|---|---|---|
| Asteroid 3D | IMPLEMENTING | IMPLEMENTING | NOT STARTED | VERIFIED | AUDITING | TESTING | TESTING | BLOCKED |

## What each status rests on

**P0 - IMPLEMENTING.** Seven of the seven P0 items are implemented and verified against a local
production build and the live API; none is verified on the live site yet.

| P0 item | Where it lives | State |
|---|---|---|
| Source, timestamp and provenance of the orbital data | Method > "Data, provenance and freshness": path, SHA-256, byte size, file mtime, the moment this service loaded it, and the API health read time with its age | done |
| Epoch associated with the elements | Per record in the detail panel; dataset-wide in Method > "Element epochs": 50 distinct epochs between 2004-06-10 and 2021-07-05, 55.1% at JD 2459200.5, with the mixed-epoch warning | done |
| Limits of two-body propagation | Method > "Known limits"; the detail panel states the drawn orbit is the two-body solution at the element epoch and not an ephemeris | done |
| Predictions distinguished from authoritative determinations | The classifier result is headed "Model prediction - not an authoritative determination" and says an authoritative designation and element set comes from JPL SBDB; the designation block shows JPL's own elements and the deltas | done |
| Model limitations and uncertainty | Vote share explicitly not a calibrated probability, no reliability curve or conformal interval, per-class precision/recall/support, OOD warning, held-out scores | done |
| Invalid elements and missing records | `isReadableRecord` guard with its own message; API 404 path; malformed-record guard | done |
| Training scope and evaluation methodology inspectable | Method > "Training scope and methodology": 63,271 train / 15,818 held-out, 80/20, seed 42, algorithm, features, target label, dataset hash at training time, and where the per-class table lives | done |

**Epoch coherence.** The export's mixed epochs are not only stated: the Orrery carries a one-line
warning in the HUD ("each orbit is the osculating ellipse at its own epoch, 2004-06-10 to 2021-07-05,
positions are illustrative, not a simultaneous snapshot"), the filter panel has an "Element epoch"
selector built from the dataset's own epoch counts, and the API takes `epoch` as an exact-match
filter so a scene can be restricted to one coherent snapshot. The HUD line changes to say the scene
is coherent when an epoch is selected. Compare-objects, when built, must refuse or warn across epochs.

**P1 - IMPLEMENTING (all items built; not verified on the live site).** Done: search by designation and name (JPL SBDB, on demand, labelled as JPL
data), filters by class / NEO / PHA / element ranges, object detail (rail panel and page variant),
share links (URL hash carries view, filters, page, sort, selection), CSV and JSON export with an
honest row cap, time controls and playback rate, legend, accessible controls, data freshness
indicator in the status strip, compare two objects (refusing across epochs), saved collections
(browser-local, with the storage limit stated). P1 is now complete.

**P2 - NOT STARTED.** Scheduled refresh, historical comparisons, public developer API keys.

**API - VERIFIED.** Twelve endpoints documented in API_INVENTORY.md, each exercised by a test or by
the live checks; the two JPL SBDB endpoints were verified against the real API from the deployed
Render service.

**Security - AUDITING.** See SECURITY_REVIEW.md: no secrets in the bundle, CORS allowlist, input
validation on every query parameter, SBDB lookups bounded by tolerance and rate-limited by the
shared cache. No authentication is needed because nothing here is user-specific or writable.

**Responsive - TESTING.** Twelve viewports, no overflow, HUD agreement, interaction checks and the
no-WebGL path pass on the current build (`npm run qa`, report in `/downloads/qa/r13`). Not verified
on the live site.

**Tests - TESTING.** Frontend 37 tests in 6 suites, backend 22 tests, plus two browser checks
(`qa`, `qa:labels`). Green on the current build.

**Deployment - BLOCKED.** Render deploys on push. Vercel refuses every build with the account build
rate limit; the commit status on each pushed SHA says so. Live frontend is commit f08289a.
