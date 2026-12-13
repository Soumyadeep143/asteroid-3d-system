# Security review — Asteroid Orbit Lab

Scope: the frontend bundle served by Vercel, the FastAPI service on Render, and the repository.
Reviewed by reading the code and making requests; **no penetration test was performed**, and none
is claimed.

## What the system holds

- No accounts, no sessions, no cookies, no personal data.
- The only stored data is the prediction log: three floats (a, e, i), a class label, a confidence and
  a timestamp.
- No secrets in the repository or the bundle. Deploy credentials live in the user's vault and are
  never written into the build.

## Findings

| # | Area | Finding | Severity | Status |
| --- | --- | --- | --- | --- |
| 1 | SQL | All SQLite access uses parameterised statements (`?` placeholders) in `backend/app/db/sqlite.py`; no user string is concatenated into SQL. The catalogue never touches SQL — it filters a pandas frame. | — | PASS |
| 2 | Input validation | `POST /api/predict` is a pydantic model with three floats; catalogue query parameters carry `Query(ge=…)` bounds and a `pattern` on `order`. Invalid input returns 422. | — | PASS |
| 3 | CORS | Explicit origin list plus a Vercel-preview regex; `allow_credentials` is forced off when the origin list is a wildcard. Verified: production and localhost origins echoed, unknown origin gets no allow-origin header. | — | PASS |
| 4 | Response headers | Vercel sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, immutable caching on `/static/*`. | — | PASS |
| 5 | Secrets | No credential in the repo, the bundle or the build logs. The frontend carries only the public API base URL. | — | PASS |
| 6 | Rate limiting | `POST /api/predict` is unmetered. A loop can run the forest as fast as the free instance allows; each call is ~2 ms of CPU but the endpoint also writes a log row. | Medium | **FAIL** |
| 7 | Request size | No body-size cap. The predict body is a fixed three-field model so the parse is bounded, but a large body is still read before validation. | Low | **FAIL** |
| 8 | CSP | No Content-Security-Policy. The app loads no third-party script, so a strict policy is feasible, but none is set. | Low | **FAIL** |
| 9 | Dependency surface | `npm audit --production` reports 89 advisories (4 critical, 30 high, 50 moderate, 5 low), all transitive through `react-scripts` (the unmaintained CRA toolchain) and `@react-three/drei`. None of the flagged packages is runtime code served to a visitor; they are build-time tooling. | Medium | **FAIL** (accepted, with a migration path) |
| 10 | PII in logs | The prediction log holds only numeric elements and a class label; no IP, no user agent, no identifier. | — | PASS |
| 11 | Auth / authorisation | There is nothing to authorise: every endpoint is a public read or a stateless computation. If a write surface is ever added it needs its own review. | — | N/A |
| 12 | Abuse of the free tier | The API is on a free Render instance; unmetered predict plus a 79k-row catalogue means a client could keep the instance busy. Related to finding 6. | Medium | **FAIL** |

## Remediation plan

1. **Rate limit predict** with an in-process token bucket per client key and route, returning 429
   with `Retry-After` and `X-RateLimit-*` headers. Cheap, no new infrastructure. *(P1)*
2. **Cap the request body** at 64 KiB, enforced before parsing. *(P1)*
3. **Add a CSP** in `vercel.json` restricting `script-src 'self'`, `style-src 'self' 'unsafe-inline'`
   (needed by inline styles), `img-src 'self' data:`, `connect-src` limited to the API origin. *(P1)*
4. **Move `react-scripts` to devDependencies** so the audit surface reflects what ships, then
   migrate the build to Vite, which is the only real fix for the CRA advisories. This is a
   framework migration and is deliberately not done in a hardening pass. *(P2, needs a decision)*

## What this review does not cover

- No dynamic analysis, fuzzing or penetration test.
- No review of Render's or Vercel's own configuration beyond what is visible from the API.
- No review of the model's robustness to adversarial inputs beyond the out-of-distribution warning
  the API already returns.
