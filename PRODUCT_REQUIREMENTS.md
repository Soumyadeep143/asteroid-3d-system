# Product requirements — Asteroid Orbit Lab

## Target users

1. **A student or researcher reading a small-body element export.** They have a CSV of orbital
   elements and want to see the population, not the rows: where the classes sit in (a, e, i), how a
   given object compares with its neighbours, and what the labels in the export actually mean.
2. **An engineer or hiring reviewer judging the work.** They will ask whether the numbers are real,
   whether the 3D is real, and whether the page admits what it cannot do.
3. **The owner**, using it as a portfolio artefact he can point at in an interview without being
   caught out by a claim the page cannot back.

## Problems it solves

- An element table hides structure. 79,089 rows of numbers do not show that Apollo and Amor objects
  occupy different regions of element space.
- "AI classification" demos usually hide the evidence. A label with no neighbours, no distribution
  and no accuracy figure is not checkable.
- Orrery visualisations routinely fake scale or motion. A scene that draws each orbit from its own
  elements, and says which epoch it is drawn at, is checkable.

## Primary workflows

1. **Explore** — filter by class, element range or flag → the scene and catalogue update → click a
   marker or row → read that record's elements, epoch and orbit.
2. **Classify** — enter a, e and i (or load a record's elements) → read the predicted class, the vote
   share, the full class distribution and the 200 nearest training records.
3. **Audit the method** — read the dataset provenance, the model card, the evaluation split and the
   limits list, and check the API the page calls.

## Existing capabilities (measured, not assumed)

| Capability | Evidence |
| --- | --- |
| Catalogue of 79,089 records with 26 fields | `GET /api/asteroids` returns `total: 79089` |
| Filtering on class, a, e, i, NEO, PHA | Apollo filter returns 8,709; search `apollo` narrows 76,745 → 8,709 in the browser |
| Sorting and pagination | `sort`/`order`/`limit`/`offset`, 50 per page |
| 3D orrery from each record's elements | `scene/kepler.js`, unit-tested; markers propagate with mean motion |
| Classifier with evidence | `POST /api/predict` → class, 11 probabilities, neighbour distribution, closest records, OOD warning |
| Model card | `GET /api/model` → accuracy 0.9898, macro F1 0.8994, per-class table, importances |
| Provenance and limits in the product | Inspector epoch note, Method page limits list |
| WebGL fallback | verified with WebGL disabled at 320 × 568 |

## Missing capabilities (from PRODUCTION_AUDIT.md)

- Prediction history exists as an endpoint but has no UI surface.
- No rate limiting on `POST /api/predict`; no request-size cap.
- No calibrated uncertainty, and no statement of that gap until commit 41eec00 (now stated).
- No component or end-to-end tests in CI; the browser harness is manual.
- No per-record imagery (the export carries none).

## Proposed features

**P1** — history surface for the prediction log; rate limiting and body cap on predict; the QA
harness wired into CI; a poster/fallback path that keeps the catalogue usable on low-end phones.

**P2** — a small labelled eval set for the classifier with a measured confusion matrix in the UI; a
CSV/JSON export of the current filtered view; saved filter state in the URL.

## API and data requirements

Read-only over the shipped CSV; one SQLite table for the prediction log; no user accounts, no
personal data, no writes from the client. Any new provider (for example real designations or live
element updates) is **BLOCKED** on authorised API access rather than scraped.

## Security and privacy requirements

No personal data is collected, stored or logged. The prediction log stores three floats and a class
label. No secrets in the bundle; deployment credentials live in the user's vault. Public endpoints
are read-only and must stay idempotent.

## Deployment requirements

Frontend on Vercel, API on Render, both deployed from `main` by push. No manual deploys. The live
URL must serve the commit being reported.

## Acceptance criteria

A feature is accepted only when: the workflow runs against the live API, the twelve viewports
render it without overflow, a test covers the logic that can be tested in isolation, and the page
does not claim more than the API returns.
