# Roadmap — Asteroid Orbit Lab

Status vocabulary: NOT STARTED, AUDITING, IMPLEMENTING, TESTING, BLOCKED, VERIFIED.
**Project status: IMPLEMENTING.** P1 and P2 stay untouched until P0 is verified.

## P0 — make the claims checkable and the page honest

| # | Item | Status | Evidence / what remains |
| --- | --- | --- | --- |
| 1 | Data provenance and epoch visible in the interface | VERIFIED | Inspector shows "Element epoch (JD)" (2459200.5) and says the orbit is the two-body solution at that epoch. Method page carries the source and the export's sha256. |
| 2 | Two-body limits stated where the simulation is shown | VERIFIED | Inspector note, Method limits list, scene hint. |
| 3 | Distinguish a prediction from an authoritative determination | VERIFIED | Classifier says vote share is not a probability of being right; Method page separates the label's origin (the export's own column) from a physical determination. |
| 4 | Surface model limitations and uncertainty | IMPLEMENTING | Vote share, neighbour evidence, OOD warning, per-class metrics and the "no calibration fitted" statement are in the product. Calibration itself is not fitted and is not claimed. |
| 5 | Invalid elements and missing records without breaking the view | IMPLEMENTING | Form validation and the 404 path are tested; a record with an unusable a/e/i now renders a "could not be read" state. Not yet covered by an automated test. |
| 6 | Training scope and evaluation methodology inspectable in the product | VERIFIED | Classifier view: model card, 80/20 split, 15,818 held-out rows, per-class precision/recall/F1, feature importances. |
| 7 | Accessibility and legibility measured and fixed | VERIFIED | Live build f08289a: Lighthouse accessibility 100, best practices 100, SEO 100, legible text 100%, `button-name` / `color-contrast` / `font-size` / `robots-txt` all passing. |
| 8 | Mobile performance measured and improved | IMPLEMENTING | Live mobile Lighthouse 67 (58 before the dpr cap), desktop 65. Accessibility and SEO are at target; performance is not. Measured cause: TBT ~148 ms and CLS 0.085–0.118 from first paint of the scene and the font swap. |
| 9 | The five audit/report documents plus PRODUCT_REQUIREMENTS, ARCHITECTURE, SECURITY_REVIEW, ROADMAP | VERIFIED | Committed at the repository root. |

P0 cannot be called VERIFIED until the pushed commits are deployed (Vercel's daily deployment cap
frees its first slot at 16:08 IST on 14 December) and the accessibility and performance numbers are
re-measured on that deployment.

## P1 — production hardening

| Item | Why |
| --- | --- |
| Rate limit `POST /api/predict` with 429 + `Retry-After` | SECURITY_REVIEW finding 6 |
| 64 KiB body cap before parsing | SECURITY_REVIEW finding 7 |
| CSP in `vercel.json` | SECURITY_REVIEW finding 8 |
| Prediction history surface for the existing endpoint | endpoint exists, no UI |
| QA harness wired into CI on push | the twelve-viewport run is manual today |
| Automated test for the malformed-record path | P0 item 5 has no test yet |
| Desktop Lighthouse recorded | only mobile has been measured |

## P2 — product

| Item | Why |
| --- | --- |
| Migrate the build from `react-scripts` to Vite | the 89 audit advisories are CRA toolchain packages; the only real fix is leaving CRA |
| Filter state in the URL | views are not linkable today |
| Export the filtered view as CSV/JSON | the catalogue is read-only otherwise |
| A labelled eval set with a confusion matrix in the UI | turns the model card into a measured benchmark rather than a split score |

## BLOCKED

| Item | What it needs |
| --- | --- |
| Real asteroid designations and names | the shipped export has none; needs authorised access to a source that provides them (JPL SBDB query API or similar) rather than scraping |
| Per-record imagery | no licensed per-object imagery for 79k records; would need an authorised image source |

## Dates

- 14 December, from 16:08 IST: push, confirm the deployment, re-measure Lighthouse on the live
  build, re-run the twelve-viewport harness against it, then move P0 items 7 and 8 to VERIFIED if
  the numbers hold.
- 15 December: P1 — rate limiting, body cap, CSP, history surface, CI wiring.
- P2 dates are not set, because they depend on a decision about the CRA-to-Vite migration.

## Status against the master directive (14 December 2026)

P0 is implemented end to end and verified on a local production build against the live API; it is not
verified on the live site because the Vercel build is rate limited (see DEPLOYMENT_REPORT.md).

- Provenance, data freshness, element epochs (50 distinct, 2004-06-10 to 2021-07-05, mixed-epoch
  warning), training scope and methodology, and the prediction-versus-determination distinction are
  all on the Method page and the classifier result.
- P1 delivered: SBDB designation search, element/class/NEO/PHA filters, detail panel, share links,
  CSV/JSON export with an honest cap, time controls, legend, accessible controls, freshness indicator.
- P1 remaining: compare two objects, saved collections.
- P2 untouched: scheduled refresh, historical comparison, public API keys.
